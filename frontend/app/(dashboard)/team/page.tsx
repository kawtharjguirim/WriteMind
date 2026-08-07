"use client";

import { LogOut, Mail, Trash2, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError, TeamMemberOut, TeamOut } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function timeAgo(iso: string | null): string {
  if (!iso) return "Never";
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function initials(name: string): string {
  return name.trim().slice(0, 1).toUpperCase() || "?";
}

const ROLE_STYLES: Record<string, string> = {
  owner: "bg-diamond-tint text-diamond-deep",
  editor: "bg-teal-tint text-teal-deep",
  viewer: "bg-paper-sunken text-ink-faint",
};

function CreateTeamCard({ onCreated }: { onCreated: (team: TeamOut) => void }) {
  const { token } = useAuth();
  const [name, setName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    if (!token || !name.trim()) return;
    setIsCreating(true);
    try {
      onCreated(await api.createTeam(token, name.trim()));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="mx-auto mt-16 max-w-[420px] rounded-l border border-line bg-paper p-7 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-diamond-tint">
        <Users size={22} className="text-diamond-deep" />
      </div>
      <h2 className="mb-1.5 text-[17px] font-semibold">Create your team</h2>
      <p className="mb-5 text-[13px] text-ink-soft">
        Start a shared workspace, then invite people who already have a WriteMind AI account.
      </p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleCreate()}
        placeholder="Team name, e.g. NeuroNova"
        className="mb-3 w-full rounded-m border border-line-strong px-3 py-2.5 text-[13.5px] outline-none focus:border-diamond-deep"
      />
      <button
        onClick={handleCreate}
        disabled={isCreating || !name.trim()}
        className="w-full rounded-m bg-ink py-2.5 text-[13.5px] font-semibold text-paper disabled:opacity-50"
      >
        {isCreating ? "Creating…" : "Create team"}
      </button>
    </div>
  );
}

function InviteMemberForm({
  onInvite,
}: {
  onInvite: (email: string, role: "editor" | "viewer") => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [isInviting, setIsInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleInvite = async () => {
    if (!email.trim()) return;
    setIsInviting(true);
    setError(null);
    try {
      await onInvite(email.trim(), role);
      setSentTo(email.trim());
      setEmail("");
      setTimeout(() => {
        setOpen(false);
        setSentTo(null);
      }, 2200);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError(err.message);
      } else if (err instanceof ApiError && err.status === 502) {
        setError("Couldn't send the email. Check the SMTP settings on the backend.");
      } else {
        setError("Something went wrong.");
      }
    } finally {
      setIsInviting(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-m bg-ink px-4 py-2 text-sm font-semibold text-paper"
      >
        <UserPlus size={15} /> Invite a member
      </button>
    );
  }

  if (sentTo) {
    return (
      <div className="flex items-center gap-1.5 rounded-m bg-teal-tint px-3.5 py-2 text-[13px] font-semibold text-teal-deep">
        <Mail size={14} /> Invitation sent to {sentTo}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="teammate@email.com"
        className="w-56 rounded-m border border-line-strong px-3 py-2 text-[13px] outline-none focus:border-diamond-deep"
      />
      <select
        value={role}
        onChange={(e) => setRole(e.target.value as "editor" | "viewer")}
        className="rounded-m border border-line-strong bg-paper px-2.5 py-2 text-[13px] outline-none focus:border-diamond-deep"
      >
        <option value="editor">Editor</option>
        <option value="viewer">Viewer</option>
      </select>
      <button
        onClick={handleInvite}
        disabled={isInviting || !email.trim()}
        className="rounded-m bg-ink px-3.5 py-2 text-[13px] font-semibold text-paper disabled:opacity-50"
      >
        {isInviting ? "Sending…" : "Send invite"}
      </button>
      <button
        onClick={() => {
          setOpen(false);
          setError(null);
        }}
        className="rounded-m border border-line-strong px-3.5 py-2 text-[13px] font-semibold text-ink-soft"
      >
        Cancel
      </button>
      {error && <p className="ml-1 text-[12px] text-flag">{error}</p>}
    </div>
  );
}

export default function TeamPage() {
  const { token, user } = useAuth();
  const [team, setTeam] = useState<TeamOut | null | undefined>(undefined);

  const refresh = () => {
    if (!token) return;
    api.getMyTeam(token).then(setTeam);
  };

  useEffect(refresh, [token]);

  const myMembership = team?.members.find((m) => m.user_id === user?.id);
  const isOwner = myMembership?.role === "owner";

  const handleInvite = async (email: string, role: "editor" | "viewer") => {
    if (!token) return;
    await api.inviteTeamMember(token, email, role);
    refresh();
  };

  const handleCancelInvitation = async (invitationId: number) => {
    if (!token) return;
    setTeam(await api.cancelInvitation(token, invitationId));
  };

  const handleRoleChange = async (memberId: number, role: "editor" | "viewer") => {
    if (!token) return;
    setTeam(await api.updateTeamMemberRole(token, memberId, role));
  };

  const handleRemove = async (member: TeamMemberOut) => {
    if (!token) return;
    if (!window.confirm(`Remove ${member.full_name} from the team?`)) return;
    setTeam(await api.removeTeamMember(token, member.user_id));
  };

  const handleLeave = async () => {
    if (!token) return;
    if (!window.confirm("Leave this team?")) return;
    await api.leaveTeam(token);
    setTeam(null);
  };

  const handleDeleteTeam = async () => {
    if (!token) return;
    if (!window.confirm("Delete the entire team? This removes everyone. This can't be undone.")) return;
    await api.deleteTeam(token);
    setTeam(null);
  };

  if (team === undefined) {
    return (
      <div className="p-7">
        <p className="text-sm text-ink-faint">Loading…</p>
      </div>
    );
  }

  if (team === null) {
    return (
      <div>
        <header className="border-b border-line px-7 py-3.5">
          <h1 className="text-xl font-semibold">Team</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">You're not part of a team yet</p>
        </header>
        <CreateTeamCard onCreated={setTeam} />
      </div>
    );
  }

  return (
    <div>
      <header className="flex items-center justify-between border-b border-line px-7 py-3.5">
        <div>
          <h1 className="text-xl font-semibold">Team</h1>
          <p className="font-mono text-[12.5px] text-ink-faint">
            &ldquo;{team.name}&rdquo; workspace · {team.members.length} member
            {team.members.length === 1 ? "" : "s"}
          </p>
        </div>
        {isOwner && <InviteMemberForm onInvite={handleInvite} />}
      </header>

      <div className="mx-auto max-w-[1000px] p-7">
        <div className="overflow-hidden rounded-l border border-line bg-paper shadow-sm">
          <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 border-b border-line bg-paper-sunken px-5 py-2.5 font-mono text-[10.5px] uppercase tracking-wide text-ink-faint">
            <span>Member</span>
            <span>Role</span>
            <span>Documents</span>
            <span>Last active</span>
            <span />
          </div>
          {team.members.map((m) => (
            <div
              key={m.user_id}
              className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] items-center gap-2 border-b border-line px-5 py-3 last:border-0"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-diamond to-teal font-display text-[13px] font-semibold text-white">
                  {initials(m.full_name)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium">{m.full_name}</p>
                  <p className="truncate text-[11.5px] text-ink-faint">{m.email}</p>
                </div>
              </div>

              {isOwner && m.role !== "owner" ? (
                <select
                  value={m.role}
                  onChange={(e) => handleRoleChange(m.user_id, e.target.value as "editor" | "viewer")}
                  className="w-fit rounded-full border-none bg-teal-tint px-2.5 py-1 font-mono text-[11px] text-teal-deep outline-none"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
              ) : (
                <span
                  className={`w-fit rounded-full px-2.5 py-1 font-mono text-[11px] capitalize ${ROLE_STYLES[m.role]}`}
                >
                  {m.role}
                </span>
              )}

              <span className="font-mono text-[13px]">{m.document_count}</span>
              <span className="font-mono text-[12px] text-ink-faint">{timeAgo(m.last_seen_at)}</span>

              <div>
                {isOwner && m.role !== "owner" && (
                  <button
                    onClick={() => handleRemove(m)}
                    title="Remove from team"
                    className="text-ink-faint hover:text-flag"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {isOwner && team.pending_invitations.length > 0 && (
          <div className="mt-5 overflow-hidden rounded-l border border-line bg-paper shadow-sm">
            <div className="border-b border-line bg-paper-sunken px-5 py-2.5 font-mono text-[10.5px] uppercase tracking-wide text-ink-faint">
              Pending invitations
            </div>
            {team.pending_invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-2 border-b border-line px-5 py-3 last:border-0"
              >
                <div className="flex items-center gap-2.5">
                  <Mail size={15} className="shrink-0 text-ink-faint" />
                  <div>
                    <p className="text-[13.5px] font-medium">{inv.email}</p>
                    <p className="text-[11.5px] text-ink-faint">
                      Invited as {inv.role} · {timeAgo(inv.created_at)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleCancelInvitation(inv.id)}
                  title="Cancel invitation"
                  className="text-ink-faint hover:text-flag"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          {isOwner ? (
            <button
              onClick={handleDeleteTeam}
              className="flex items-center gap-1.5 rounded-m border border-line-strong px-3.5 py-2 text-[13px] font-semibold text-flag hover:bg-flag-tint"
            >
              <Trash2 size={14} /> Delete team
            </button>
          ) : (
            <button
              onClick={handleLeave}
              className="flex items-center gap-1.5 rounded-m border border-line-strong px-3.5 py-2 text-[13px] font-semibold text-ink-soft hover:bg-paper-sunken"
            >
              <LogOut size={14} /> Leave team
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
