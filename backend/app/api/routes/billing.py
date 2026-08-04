import logging

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.data.plans import FEATURE_MATRIX, PLANS, TOKEN_LIMITS
from app.db.database import get_db
from app.db.models import User
from app.schemas.billing import (
    CheckoutSessionRequest,
    CheckoutSessionResponse,
    FeatureMatrixRow,
    InvoiceOut,
    PlanOut,
    PortalSessionResponse,
    SubscriptionOut,
    UsageOut,
)
from app.services.billing import plan_and_interval_for_price_id, price_id_for
from app.services.usage import get_limit

router = APIRouter(prefix="/api/billing", tags=["billing"])
settings = get_settings()
logger = logging.getLogger("writemind.billing")


@router.get("/plans", response_model=list[PlanOut])
def list_plans():
    # Les prix affiches viennent de Stripe cote frontend (pas ici): ce
    # endpoint ne renvoie que le contenu statique (nom, features). Voir
    # app/data/plans.py pour le detail de ce choix.
    return [
        PlanOut(
            id=p["id"],
            name=p["name"],
            tagline=p["tagline"],
            monthly_price_display="",
            yearly_price_display="",
            features=p["features"],
            token_limit=TOKEN_LIMITS.get(p["id"]),
            is_contact_sales=p.get("is_contact_sales", False),
            highlighted=p.get("highlighted", False),
        )
        for p in PLANS
    ]


@router.get("/subscription", response_model=SubscriptionOut)
def get_subscription(current_user: User = Depends(get_current_user)):
    return SubscriptionOut(
        plan=current_user.plan,
        billing_interval=current_user.billing_interval,
        status=current_user.subscription_status,
        current_period_end=current_user.current_period_end,
        cancel_at_period_end=current_user.cancel_at_period_end,
        stripe_enabled=settings.stripe_enabled,
    )


@router.get("/feature-matrix", response_model=list[FeatureMatrixRow])
def get_feature_matrix():
    return [FeatureMatrixRow(**row) for row in FEATURE_MATRIX]


@router.get("/usage", response_model=UsageOut)
def get_usage(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from app.services.usage import _ensure_fresh_period  # reset paresseux, meme logique que les endpoints IA

    _ensure_fresh_period(current_user)
    db.commit()

    return UsageOut(
        plan=current_user.plan,
        tokens_used=current_user.ai_tokens_used,
        token_limit=get_limit(current_user.plan),
        resets_at=current_user.token_usage_reset_at,
    )


@router.get("/invoices", response_model=list[InvoiceOut])
def list_invoices(current_user: User = Depends(get_current_user)):
    if not settings.stripe_enabled or not current_user.stripe_customer_id:
        return []

    try:
        invoices = stripe.Invoice.list(customer=current_user.stripe_customer_id, limit=24)
    except stripe.StripeError as exc:
        logger.exception("Stripe invoice list failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    from datetime import datetime, timezone

    return [
        InvoiceOut(
            id=inv["id"],
            number=inv.get("number"),
            status=inv["status"],
            amount_due=inv["amount_due"],
            currency=inv["currency"],
            created=datetime.fromtimestamp(inv["created"], tz=timezone.utc),
            hosted_invoice_url=inv.get("hosted_invoice_url"),
            invoice_pdf=inv.get("invoice_pdf"),
        )
        for inv in invoices["data"]
    ]


@router.post("/checkout-session", response_model=CheckoutSessionResponse)
def create_checkout_session(
    payload: CheckoutSessionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not settings.stripe_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Billing isn't configured on this server yet.",
        )

    price_id = price_id_for(payload.plan, payload.interval)
    if not price_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No Stripe price configured for {payload.plan}/{payload.interval}. "
            "Set the matching STRIPE_PRICE_* env var.",
        )

    # Reutilise le Customer Stripe existant s'il y en a deja un, pour ne
    # pas dupliquer un client a chaque nouvel essai d'abonnement.
    customer_id = current_user.stripe_customer_id
    if not customer_id:
        customer = stripe.Customer.create(
            email=current_user.email,
            name=current_user.full_name,
            metadata={"user_id": str(current_user.id)},
        )
        customer_id = customer.id
        current_user.stripe_customer_id = customer_id
        db.commit()

    try:
        session = stripe.checkout.Session.create(
            customer=customer_id,
            mode="subscription",
            line_items=[{"price": price_id, "quantity": 1}],
            success_url=f"{settings.frontend_url}/billing?checkout=success",
            cancel_url=f"{settings.frontend_url}/billing?checkout=cancelled",
            client_reference_id=str(current_user.id),
        )
    except stripe.StripeError as exc:
        logger.exception("Stripe checkout session creation failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return CheckoutSessionResponse(url=session.url)


@router.post("/portal-session", response_model=PortalSessionResponse)
def create_portal_session(current_user: User = Depends(get_current_user)):
    if not settings.stripe_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Billing isn't configured on this server yet.",
        )
    if not current_user.stripe_customer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No billing account yet — subscribe to a plan first.",
        )

    try:
        session = stripe.billing_portal.Session.create(
            customer=current_user.stripe_customer_id,
            return_url=f"{settings.frontend_url}/billing",
        )
    except stripe.StripeError as exc:
        logger.exception("Stripe portal session creation failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return PortalSessionResponse(url=session.url)


def _apply_subscription_to_user(db: Session, user: User, subscription: stripe.Subscription) -> None:
    """Synchronise les champs d'abonnement de `user` depuis un objet
    Subscription Stripe. Utilise par plusieurs types d'evenements webhook,
    d'ou l'extraction en fonction a part."""
    item = subscription["items"]["data"][0] if subscription["items"]["data"] else None
    price_id = item["price"]["id"] if item else None
    resolved = plan_and_interval_for_price_id(price_id) if price_id else None

    if resolved:
        user.plan, user.billing_interval = resolved

    user.stripe_subscription_id = subscription["id"]
    user.subscription_status = subscription["status"]
    user.cancel_at_period_end = bool(subscription.get("cancel_at_period_end"))

    period_end = item["current_period_end"] if item else None
    if period_end:
        from datetime import datetime, timezone

        user.current_period_end = datetime.fromtimestamp(period_end, tz=timezone.utc)

    db.commit()


@router.post("/webhook", include_in_schema=False)
async def stripe_webhook(request: Request, db: Session = Depends(get_db)):
    if not settings.stripe_enabled:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Billing not configured")

    payload = await request.body()
    sig_header = request.headers.get("stripe-signature", "")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, settings.stripe_webhook_secret)
    except (ValueError, stripe.SignatureVerificationError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid webhook signature") from exc

    event_type = event["type"]
    data = event["data"]["object"]

    if event_type == "checkout.session.completed":
        user = None
        client_reference_id = data.get("client_reference_id")
        if client_reference_id:
            user = db.query(User).filter(User.id == int(client_reference_id)).first()
        if not user and data.get("customer"):
            user = db.query(User).filter(User.stripe_customer_id == data["customer"]).first()

        if user and data.get("subscription"):
            subscription = stripe.Subscription.retrieve(data["subscription"])
            user.stripe_customer_id = user.stripe_customer_id or data.get("customer")
            _apply_subscription_to_user(db, user, subscription)
        else:
            logger.warning("checkout.session.completed: no matching user for session %s", data.get("id"))

    elif event_type in ("customer.subscription.updated", "customer.subscription.created"):
        user = db.query(User).filter(User.stripe_customer_id == data["customer"]).first()
        if user:
            _apply_subscription_to_user(db, user, data)
        else:
            logger.warning("subscription event: no user for customer %s", data.get("customer"))

    elif event_type == "customer.subscription.deleted":
        user = db.query(User).filter(User.stripe_customer_id == data["customer"]).first()
        if user:
            user.plan = "free"
            user.subscription_status = "canceled"
            user.stripe_subscription_id = None
            user.cancel_at_period_end = False
            db.commit()

    elif event_type == "invoice.payment_failed":
        customer_id = data.get("customer")
        user = db.query(User).filter(User.stripe_customer_id == customer_id).first()
        if user:
            user.subscription_status = "past_due"
            db.commit()

    # Les autres types d'evenements (invoice.paid, etc.) ne changent rien
    # ici pour l'instant — on les laisse passer sans erreur.
    return {"received": True}
