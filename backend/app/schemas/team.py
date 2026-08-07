from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class TeamCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)


class TeamMemberOut(BaseModel):
    user_id: int
    full_name: str
    email: str
    role: str
    document_count: int
    joined_at: datetime
    last_seen_at: datetime | None = None


class PendingInvitationOut(BaseModel):
    id: int
    email: str
    role: str
    created_at: datetime


class TeamOut(BaseModel):
    id: int
    name: str
    owner_id: int
    created_at: datetime
    members: list[TeamMemberOut]
    # Invitations envoyees mais pas encore acceptees — visible seulement du
    # owner cote frontend, pour eviter la confusion "j'ai invite mais rien
    # ne s'affiche donc je re-invite" alors que l'invitation est bien
    # partie, juste pas encore acceptee par le destinataire.
    pending_invitations: list[PendingInvitationOut] = []


class TeamInviteRequest(BaseModel):
    email: EmailStr
    role: str = Field(default="editor", description="editor or viewer")


class TeamRoleUpdate(BaseModel):
    role: str = Field(description="editor or viewer")


class InviteSentOut(BaseModel):
    email: str
    role: str
    team_name: str


class InvitationPreviewOut(BaseModel):
    team_name: str
    inviter_name: str
    role: str
    email: str
    already_accepted: bool
