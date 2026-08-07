"use client";

import { CheckCircle2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError, InvitationPreviewOut } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function JoinTeamPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-paper-sunken px-4">
          <p className="text-[13px] text-ink-faint">Loading…</p>
        </main>
      }
    >
      <JoinTeamContent />
    </Suspense>
  );
}

function JoinTeamContent() {
  const { token, user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const invitationToken = searchParams.get("token") ?? "";

  const [preview, setPreview] = useState<InvitationPreviewOut | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!invitationToken) {
      setError("This link is missing an invitation token.");
      return;
    }
    api
      .previewInvitation(invitationToken)
      .then(setPreview)
      .catch((err) => {
        setError(err instanceof ApiError && err.status === 404 ? "This invitation link is invalid." : "Couldn't load this invitation.");
      });
  }, [invitationToken]);

  const handleAccept = async () => {
    if (!token) return;
    setIsAccepting(true);
    setError(null);
    try {
      await api.acceptInvitation(token, invitationToken);
      setAccepted(true);
      setTimeout(() => router.push("/team"), 1200);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't accept this invitation.");
    } finally {
      setIsAccepting(false);
    }
  };

  const emailMatches = user && preview && user.email.toLowerCase() === preview.email.toLowerCase();

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-sunken px-4">
      <div className="w-full max-w-[420px] rounded-l border border-line bg-paper p-7 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-6 w-6 items-center justify-center">
          <div className="h-6 w-6 rounded-md bg-gradient-to-br from-diamond to-teal" />
        </div>

        {error && (
          <>
            <h1 className="mb-2 text-[17px] font-semibold">Invitation not found</h1>
            <p className="mb-5 text-[13px] text-ink-soft">{error}</p>
            <Link href="/dashboard" className="text-[13px] font-semibold text-diamond-deep">
              Go to WriteMind AI
            </Link>
          </>
        )}

        {!error && !preview && <p className="text-[13px] text-ink-faint">Loading invitation…</p>}

        {!error && preview && (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-diamond-tint">
              <Users size={22} className="text-diamond-deep" />
            </div>

            {accepted ? (
              <>
                <CheckCircle2 size={28} className="mx-auto mb-3 text-teal-deep" />
                <h1 className="mb-1.5 text-[17px] font-semibold">You're in!</h1>
                <p className="text-[13px] text-ink-soft">Taking you to your team…</p>
              </>
            ) : preview.already_accepted ? (
              <>
                <h1 className="mb-1.5 text-[17px] font-semibold">Already accepted</h1>
                <p className="mb-5 text-[13px] text-ink-soft">This invitation has already been used.</p>
                <Link href="/team" className="text-[13px] font-semibold text-diamond-deep">
                  Go to Team
                </Link>
              </>
            ) : (
              <>
                <h1 className="mb-1.5 text-[17px] font-semibold">
                  {preview.inviter_name} invited you to &ldquo;{preview.team_name}&rdquo;
                </h1>
                <p className="mb-5 text-[13px] text-ink-soft">
                  You'll join as <strong>{preview.role}</strong>, using <strong>{preview.email}</strong>.
                </p>

                {authLoading ? (
                  <p className="text-[13px] text-ink-faint">Checking your session…</p>
                ) : !user ? (
                  <div className="flex flex-col gap-2">
                    <Link
                      href="/login"
                      className="w-full rounded-m bg-ink py-2.5 text-[13.5px] font-semibold text-paper"
                    >
                      Sign in with {preview.email}
                    </Link>
                    <Link
                      href="/register"
                      className="w-full rounded-m border border-line-strong py-2.5 text-[13.5px] font-semibold text-ink-soft"
                    >
                      Create an account
                    </Link>
                  </div>
                ) : !emailMatches ? (
                  <p className="text-[13px] text-flag">
                    You're signed in as {user.email}, but this invitation was sent to {preview.email}. Log
                    out and sign in with that email to accept it.
                  </p>
                ) : (
                  <button
                    onClick={handleAccept}
                    disabled={isAccepting}
                    className="w-full rounded-m bg-ink py-2.5 text-[13.5px] font-semibold text-paper disabled:opacity-50"
                  >
                    {isAccepting ? "Joining…" : "Accept invitation"}
                  </button>
                )}
                {error && <p className="mt-3 text-[12px] text-flag">{error}</p>}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
