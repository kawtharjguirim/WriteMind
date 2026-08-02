"""Envoi reel d'emails via SMTP.

Meme philosophie que app/services/llm.py: reste entierement optionnel.
Si SMTP_HOST ou SMTP_FROM_EMAIL ne sont pas renseignes dans .env,
is_configured() renvoie False et l'appelant (voir routes/team.py) doit
refuser l'action avec un message honnete plutot que de pretendre avoir
envoye un email qui ne part pas.

Fonctionne avec n'importe quel fournisseur SMTP standard (Gmail avec un
"mot de passe d'application", Outlook, ou un service transactionnel
comme Resend/SendGrid/Mailgun en mode relais SMTP) — voir le README pour
la configuration exacte selon le fournisseur.
"""

import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.core.config import get_settings

settings = get_settings()


class EmailError(Exception):
    pass


def is_configured() -> bool:
    return settings.email_enabled


def send_team_invite_email(
    to_email: str,
    team_name: str,
    inviter_name: str,
    role: str,
    accept_url: str,
) -> None:
    """Envoie un vrai email d'invitation via SMTP. Leve EmailError si SMTP
    n'est pas configure ou si l'envoi echoue — l'appelant est responsable
    de retourner une erreur claire a l'utilisateur plutot que de faire
    comme si l'invitation avait ete envoyee."""
    if not is_configured():
        raise EmailError("SMTP is not configured (SMTP_HOST / SMTP_FROM_EMAIL missing in .env)")

    subject = f"{inviter_name} invited you to join \u201c{team_name}\u201d on WriteMind AI"
    text_body = (
        f"{inviter_name} invited you to join the \u201c{team_name}\u201d team on WriteMind AI as {role}.\n\n"
        f"Accept the invitation: {accept_url}\n\n"
        "If you don't have a WriteMind AI account yet, you'll be asked to create one first "
        "with this same email address, then the invitation will complete automatically.\n\n"
        "If you weren't expecting this, you can safely ignore this email."
    )
    html_body = f"""
    <div style="font-family: -apple-system, Segoe UI, sans-serif; max-width: 480px; margin: 0 auto;">
      <p><strong>{inviter_name}</strong> invited you to join
      <strong>&ldquo;{team_name}&rdquo;</strong> on WriteMind AI as <strong>{role}</strong>.</p>
      <p>
        <a href="{accept_url}"
           style="display:inline-block;background:#0E1512;color:#fff;padding:10px 20px;
                  border-radius:8px;text-decoration:none;font-weight:600;">
          Accept invitation
        </a>
      </p>
      <p style="color:#7C8D86;font-size:13px;">
        If you don't have a WriteMind AI account yet, you'll be asked to create one first with
        this same email address, then the invitation will complete automatically.
      </p>
      <p style="color:#7C8D86;font-size:12px;">
        If you weren't expecting this, you can safely ignore this email.
      </p>
    </div>
    """

    message = MIMEMultipart("alternative")
    message["Subject"] = subject
    message["From"] = f"{settings.smtp_from_name} <{settings.smtp_from_email}>"
    message["To"] = to_email
    message.attach(MIMEText(text_body, "plain"))
    message.attach(MIMEText(html_body, "html"))

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_username:
                server.login(settings.smtp_username, settings.smtp_password)
            server.sendmail(settings.smtp_from_email, [to_email], message.as_string())
    except (smtplib.SMTPException, OSError) as e:
        raise EmailError(f"Failed to send invitation email: {e}") from e
