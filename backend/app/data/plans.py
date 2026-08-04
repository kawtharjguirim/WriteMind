"""Catalogue statique des plans tarifaires.

Comme pour app/data/templates.py: le contenu (nom, features affichees) est
le meme pour tout le monde, donc un simple dict Python suffit. Les MONTANTS
reels, eux, ne sont volontairement PAS ici: ils vivent dans Stripe
(Dashboard > Products), et ce module ne reference que des libelles
d'affichage + les noms des variables d'environnement qui portent les
Price IDs (voir app/core/config.py). Ca evite d'avoir un prix affiche ici
qui se desynchronise de ce qui est reellement facture par Stripe.
"""

# Quota de tokens IA (Humanizer, Detector, Editor assist, generation de
# modeles, Q&A base de connaissances) alloue par cycle de 30 jours.
# None = illimite. Ce sont des tokens Groq (prompt + completion cumules),
# pas des caracteres ni des mots.
TOKEN_LIMITS: dict[str, int | None] = {
    "free": 20_000,
    "pro": 200_000,
    "business": 750_000,
    "enterprise": None,
}

# Grille de comparaison detaillee, affichee sur /billing sous forme de
# tableau (une ligne par fonctionnalite, une colonne par plan). Distincte
# des "features" courtes de chaque PLAN ci-dessous (qui restent la liste
# resumee affichee sur la carte de prix elle-meme) — celle-ci est la
# version exhaustive, feature par feature.
FEATURE_MATRIX = [
    {"feature": "Documents", "free": "3", "pro": "Unlimited", "business": "Unlimited", "enterprise": "Unlimited"},
    {
        "feature": "Knowledge Base (RAG)",
        "free": "2 collections",
        "pro": "Unlimited",
        "business": "Unlimited",
        "enterprise": "Unlimited",
    },
    {"feature": "AI Writer", "free": "Limited", "pro": "Unlimited", "business": "Unlimited", "enterprise": "Unlimited"},
    {
        "feature": "Humanizer",
        "free": "5 passes/month",
        "pro": "Unlimited",
        "business": "Unlimited",
        "enterprise": "Unlimited",
    },
    {
        "feature": "AI Detector",
        "free": "5 scans/month",
        "pro": "Unlimited",
        "business": "Unlimited",
        "enterprise": "Unlimited",
    },
    {
        "feature": "Summarize / Translate",
        "free": "Limited",
        "pro": "Unlimited",
        "business": "Unlimited",
        "enterprise": "Unlimited",
    },
    {"feature": "Templates", "free": "A few", "pro": "All", "business": "All", "enterprise": "All"},
    {"feature": "AI Studio", "free": False, "pro": True, "business": True, "enterprise": True},
    {"feature": "Multi-Agent AI", "free": False, "pro": True, "business": True, "enterprise": True},
    {"feature": "Custom writing style", "free": False, "pro": True, "business": True, "enterprise": True},
    {"feature": "Chat with documents (RAG)", "free": "Limited", "pro": True, "business": True, "enterprise": True},
    {
        "feature": "Version history",
        "free": "7 days",
        "pro": "Unlimited",
        "business": "Unlimited",
        "enterprise": "Unlimited",
    },
    {"feature": "Collaboration", "free": False, "pro": False, "business": True, "enterprise": True},
    {"feature": "Role management", "free": False, "pro": False, "business": True, "enterprise": True},
    {"feature": "Analytics", "free": "Basic", "pro": "Advanced", "business": "Team", "enterprise": "Enterprise"},
    {"feature": "API", "free": False, "pro": "Limited", "business": True, "enterprise": "Unlimited"},
    {
        "feature": "Support",
        "free": "Community",
        "pro": "Email",
        "business": "Priority",
        "enterprise": "Dedicated",
    },
]

PLANS = [
    {
        "id": "free",
        "name": "Free",
        "tagline": "Pour decouvrir WriteMind AI",
        "features": [
            "3 documents",
            "2 sources dans la base de connaissances",
            "Humanizer & Detector limites (5 passages/mois)",
            "1 utilisateur",
        ],
        "highlighted": False,
    },
    {
        "id": "pro",
        "name": "Pro",
        "tagline": "Pour un redacteur solo",
        "features": [
            "Documents illimites",
            "Humanizer & Detector illimites",
            "Base de connaissances (RAG) complete",
            "Moteur de style d'ecriture personnel",
            "Agents multi-IA",
            "1 utilisateur",
        ],
        "highlighted": True,
    },
    {
        "id": "business",
        "name": "Business",
        "tagline": "Pour une equipe ou organisation en croissance",
        "features": [
            "Tout Pro",
            "Jusqu'a 50 sieges",
            "Collaboration temps reel & commentaires",
            "Roles editeur / lecteur",
            "Analytique d'equipe",
            "Permissions avancees",
            "Support prioritaire",
        ],
        "highlighted": False,
    },
    {
        "id": "enterprise",
        "name": "Enterprise",
        "tagline": "Pour les grands comptes",
        "features": [
            "Tout Business",
            "Sieges illimites",
            "SSO / SAML",
            "Support dedie",
        ],
        "highlighted": False,
    },
]
