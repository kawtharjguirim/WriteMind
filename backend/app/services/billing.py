"""Petits helpers autour de Stripe: pas de logique metier ici, juste la
traduction entre nos identifiants internes (plan, cadence) et les Price ID
Stripe configures dans .env, dans les deux sens (utile pour le webhook, qui
recoit un price_id et doit retrouver a quel plan/cadence ca correspond)."""

import stripe

from app.core.config import get_settings

settings = get_settings()
stripe.api_key = settings.stripe_secret_key


def price_id_for(plan: str, interval: str) -> str | None:
    """plan in {pro, business, enterprise}, interval in {month, year}."""
    mapping = {
        ("pro", "month"): settings.stripe_price_pro_monthly,
        ("pro", "year"): settings.stripe_price_pro_yearly,
        ("business", "month"): settings.stripe_price_business_monthly,
        ("business", "year"): settings.stripe_price_business_yearly,
        ("enterprise", "month"): settings.stripe_price_enterprise_monthly,
        ("enterprise", "year"): settings.stripe_price_enterprise_yearly,
    }
    return mapping.get((plan, interval)) or None


def plan_and_interval_for_price_id(price_id: str) -> tuple[str, str] | None:
    """Sens inverse: utilise par le webhook, qui ne connait que le price_id
    de l'abonnement Stripe et doit en deduire notre plan interne."""
    reverse = {
        settings.stripe_price_pro_monthly: ("pro", "month"),
        settings.stripe_price_pro_yearly: ("pro", "year"),
        settings.stripe_price_business_monthly: ("business", "month"),
        settings.stripe_price_business_yearly: ("business", "year"),
        settings.stripe_price_enterprise_monthly: ("enterprise", "month"),
        settings.stripe_price_enterprise_yearly: ("enterprise", "year"),
    }
    # Les entrees avec une valeur d'env vide ne doivent jamais matcher.
    reverse.pop("", None)
    return reverse.get(price_id)
