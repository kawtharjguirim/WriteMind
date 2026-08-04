from datetime import datetime
from typing import Literal

from pydantic import BaseModel

PlanId = Literal["free", "pro", "business", "enterprise"]
BillingInterval = Literal["month", "year"]


class PlanFeature(BaseModel):
    label: str


class PlanOut(BaseModel):
    id: PlanId
    name: str
    tagline: str
    monthly_price_display: str  # ex: "€19", "Sur devis" — deja formate pour l'affichage
    yearly_price_display: str
    features: list[str]
    token_limit: int | None = None  # None = illimite (Enterprise)
    is_contact_sales: bool = False  # True seulement pour "enterprise"
    highlighted: bool = False


class CheckoutSessionRequest(BaseModel):
    plan: Literal["pro", "business", "enterprise"]
    interval: BillingInterval


class CheckoutSessionResponse(BaseModel):
    url: str


class PortalSessionResponse(BaseModel):
    url: str


class SubscriptionOut(BaseModel):
    plan: PlanId
    billing_interval: BillingInterval | None = None
    status: str | None = None  # trialing | active | past_due | canceled | None
    current_period_end: datetime | None = None
    cancel_at_period_end: bool = False
    stripe_enabled: bool  # utile pour le frontend: masque les boutons si Stripe n'est pas configure


class UsageOut(BaseModel):
    plan: PlanId
    tokens_used: int
    token_limit: int | None = None  # None = illimite (Enterprise)
    resets_at: datetime | None = None


class InvoiceOut(BaseModel):
    id: str
    number: str | None = None
    status: str  # paid | open | void | uncollectible | draft
    amount_due: int  # en centimes, devise ci-dessous
    currency: str
    created: datetime
    hosted_invoice_url: str | None = None
    invoice_pdf: str | None = None


class FeatureMatrixRow(BaseModel):
    feature: str
    free: str | bool
    pro: str | bool
    business: str | bool
    enterprise: str | bool
