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


class TeamOut(BaseModel):
    id: int
    name: str
    owner_id: int
    created_at: datetime
    members: list[TeamMemberOut]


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