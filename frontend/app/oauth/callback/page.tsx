"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";

function OAuthCallbackInner() {
  const { loginWithToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get("token");
    const oauthError = searchParams.get("error");

    if (oauthError) {
      setError("Sign-in was cancelled or failed. Please try again.");
      return;
    }
    if (!token) {
      setError("Missing sign-in token.");
      return;
    }

    loginWithToken(token)
      .then(() => router.replace("/dashboard"))
      .catch(() => setError("Couldn't complete sign-in. Please try again."));
  }, [searchParams, loginWithToken, router]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-paper-sunken px-4 text-center">
      {error ? (
        <>
          <p className="text-flag">{error}</p>
          <a href="/login" className="text-sm font-semibold text-diamond-deep">
            Back to login
          </a>
        </>
      ) : (
        <p className="text-ink-faint">Signing you in…</p>
      )}
    </main>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <OAuthCallbackInner />
    </Suspense>
  );
}
