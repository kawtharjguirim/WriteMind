"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { GitHubIcon, GoogleIcon } from "@/components/BrandIcons";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [providers, setProviders] = useState({ google: false, github: false });

  useEffect(() => {
    api.oauthProviders().then(setProviders).catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await register(email, password, fullName);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const showOAuth = providers.google || providers.github;

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-sunken px-4 py-10">
      <div className="w-full max-w-sm rounded-l border border-line bg-paper p-8 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-m bg-ink">
            <div className="h-2 w-2 rounded-full bg-paper" />
          </div>
          <span className="font-display text-[18px] font-semibold">WriteMind</span>
        </div>

        <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-diamond-deep">
          Get started
        </p>
        <h1 className="mb-2 text-[28px] font-semibold leading-tight">Create your workspace</h1>
        <p className="mb-6 text-[14px] text-ink-faint">
          Start writing with your own AI-calibrated style.
        </p>

        {showOAuth && (
          <div className="mb-5 flex flex-col gap-2.5">
            {providers.google && (
              <a
                href={api.oauthLoginUrl("google")}
                className="flex items-center justify-center gap-2.5 rounded-m border border-line-strong py-2.5 text-sm font-semibold hover:bg-paper-sunken"
              >
                <GoogleIcon /> Continue with Google
              </a>
            )}
            {providers.github && (
              <a
                href={api.oauthLoginUrl("github")}
                className="flex items-center justify-center gap-2.5 rounded-m border border-line-strong py-2.5 text-sm font-semibold hover:bg-paper-sunken"
              >
                <GitHubIcon /> Continue with GitHub
              </a>
            )}
            <div className="my-1 flex items-center gap-3">
              <div className="h-px flex-1 bg-line" />
              <span className="font-mono text-[11px] text-ink-faint">OR</span>
              <div className="h-px flex-1 bg-line" />
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label htmlFor="fullName" className="mb-1 block text-[13px] font-medium text-ink-soft">
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-m border border-line-strong px-3 py-2.5 text-[14px]"
              placeholder="Jane Doe"
            />
          </div>
          <div>
            <label htmlFor="email" className="mb-1 block text-[13px] font-medium text-ink-soft">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-m border border-line-strong px-3 py-2.5 text-[14px]"
              placeholder="you@company.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-[13px] font-medium text-ink-soft">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-m border border-line-strong px-3 py-2.5 text-[14px]"
              placeholder="At least 8 characters"
            />
          </div>

          {error && <p className="text-[13px] text-flag">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 rounded-m bg-diamond py-2.5 text-[14px] font-semibold text-[#04231A] transition-transform hover:-translate-y-px disabled:opacity-50"
          >
            {isSubmitting ? "Creating account…" : "Create free account"}
          </button>
        </form>

        <p className="mt-5 text-center text-[13px] text-ink-faint">
          Already have an account? <Link href="/login" className="font-semibold text-diamond-deep">Log in</Link>
        </p>
        <p className="mt-2 text-center font-mono text-[11px] text-ink-faint">© 2026 WriteMind AI</p>
      </div>
    </main>
  );
}
