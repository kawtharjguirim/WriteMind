import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper-sunken px-4 text-center">
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-md bg-gradient-to-br from-diamond to-teal" />
        <span className="font-display text-xl font-semibold">WriteMind AI</span>
      </div>
      <h1 className="max-w-lg text-3xl leading-tight">Your intelligent AI writing workspace</h1>
      <p className="max-w-md text-ink-faint">
        Write, humanize, detect, and cite — all calibrated to your own style and your own sources.
      </p>
      <div className="flex gap-3">
        <Link
          href="/login"
          className="rounded-m border border-line-strong px-5 py-2.5 text-sm font-semibold"
        >
          Log in
        </Link>
        <Link
          href="/register"
          className="rounded-m bg-ink px-5 py-2.5 text-sm font-semibold text-white"
        >
          Start free trial
        </Link>
      </div>
    </main>
  );
}
