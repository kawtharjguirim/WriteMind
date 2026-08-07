"use client";

import { Check, CheckCircle2, Download, ExternalLink, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, InvoiceOut, PlanOut, SubscriptionOut, UsageOut } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

// Prix affiches ici a titre indicatif cote UI uniquement — le montant
// reellement facture vient toujours du Price Stripe configure en backend
// (STRIPE_PRICE_* dans .env). Mets ces libelles a jour pour qu'ils
// correspondent a ce que tu as reellement cree dans le Dashboard Stripe.
const DISPLAY_PRICE: Record<string, { month: string; year: string }> = {
  pro: { month: "€19/mo", year: "€180/yr" },
  business: { month: "€49/mo", year: "€470/yr" },
  enterprise: { month: "€199/mo", year: "€1,900/yr" },
};

const SALES_EMAIL = "sales@writemind.ai";

// Matrice de comparaison complete des fonctionnalites par plan. Purement
// presentationnelle: contrairement au quota de tokens (applique cote
// backend, voir app/services/usage.py), ces lignes ne sont pas toutes
// techniquement appliquees — c'est le plan produit affiche a l'utilisateur.
type FeatureCell = string | boolean;
const FEATURE_COMPARISON: { feature: string; free: FeatureCell; pro: FeatureCell; business: FeatureCell; enterprise: FeatureCell }[] = [
  { feature: "Documents", free: "3", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" },
  { feature: "Knowledge Base (RAG)", free: "2 collections", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" },
  { feature: "AI Writer", free: "Limited", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" },
  { feature: "Humanizer", free: "5 passes/month", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" },
  { feature: "AI Detector", free: "5 scans/month", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" },
  { feature: "Summarize / Translate", free: "Limited", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" },
  { feature: "Templates", free: "A few", pro: "All", business: "All", enterprise: "All" },
  { feature: "AI Studio", free: false, pro: true, business: true, enterprise: true },
  { feature: "Multi-Agent AI", free: false, pro: true, business: true, enterprise: true },
  { feature: "Custom writing style", free: false, pro: true, business: true, enterprise: true },
  { feature: "Chat with documents (RAG)", free: "Limited", pro: true, business: true, enterprise: true },
  { feature: "Version history", free: "7 days", pro: "Unlimited", business: "Unlimited", enterprise: "Unlimited" },
  { feature: "Collaboration", free: false, pro: false, business: true, enterprise: true },
  { feature: "Role management", free: false, pro: false, business: true, enterprise: true },
  { feature: "Analytics", free: "Basic", pro: "Advanced", business: "Team", enterprise: "Enterprise" },
  { feature: "API", free: false, pro: "Limited", business: true, enterprise: "Unlimited" },
  { feature: "Support", free: "Community", pro: "Email", business: "Priority", enterprise: "Dedicated" },
];

function FeatureCellValue({ value }: { value: FeatureCell }) {
  if (value === true) return <Check size={15} className="text-diamond-deep" />;
  if (value === false) return <span className="text-ink-faint">—</span>;
  return <span>{value}</span>;
}

function StatusBadge({ status, cancelAtPeriodEnd }: { status: string | null; cancelAtPeriodEnd: boolean }) {
  if (!status) return null;
  if (cancelAtPeriodEnd) {
    return (
      <span className="rounded-full bg-flag-tint px-2.5 py-1 text-[11.5px] font-medium text-flag">
        Cancels at period end
      </span>
    );
  }
  const styles: Record<string, string> = {
    active: "bg-diamond-tint text-diamond-deep",
    trialing: "bg-teal-tint text-teal-deep",
    past_due: "bg-flag-tint text-flag",
    canceled: "bg-paper-sunken text-ink-faint",
  };
  return (
    <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium capitalize ${styles[status] ?? "bg-paper-sunken text-ink-faint"}`}>
      {status.replace("_", " ")}
    </span>
  );
}

function InvoiceStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    paid: "bg-diamond-tint text-diamond-deep",
    open: "bg-teal-tint text-teal-deep",
    void: "bg-paper-sunken text-ink-faint",
    uncollectible: "bg-flag-tint text-flag",
    draft: "bg-paper-sunken text-ink-faint",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${styles[status] ?? "bg-paper-sunken text-ink-faint"}`}>
      {status}
    </span>
  );
}

function formatMoney(amountCents: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(
    amountCents / 100,
  );
}

function formatTokens(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

function BillingPageContent() {
  const { token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [checkoutNotice, setCheckoutNotice] = useState<"success" | "cancelled" | null>(null);
  const [plans, setPlans] = useState<PlanOut[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionOut | null>(null);
  const [usage, setUsage] = useState<UsageOut | null>(null);
  const [invoices, setInvoices] = useState<InvoiceOut[]>([]);
  const [interval, setInterval] = useState<"month" | "year">("month");
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkout = searchParams.get("checkout");
    if (checkout === "success" || checkout === "cancelled") {
      setCheckoutNotice(checkout);
      router.replace("/billing");
    }
  }, [searchParams, router]);

  useEffect(() => {
    api.billingPlans().then(setPlans).catch(() => {});
  }, []);

  useEffect(() => {
    if (!token) return;
    api.billingSubscription(token).then(setSubscription).catch(() => {});
    api.billingUsage(token).then(setUsage).catch(() => {});
    api.billingInvoices(token).then(setInvoices).catch(() => {});
  }, [token]);

  const handleSubscribe = async (planId: "pro" | "business" | "enterprise") => {
    if (!token) return;
    setError(null);
    setLoadingPlan(planId);
    try {
      const { url } = await api.createCheckoutSession(token, planId, interval);
      window.location.href = url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start checkout. Try again.");
      setLoadingPlan(null);
    }
  };

  const handleManageBilling = async () => {
    if (!token) return;
    setError(null);
    setLoadingPlan("__portal__");
    try {
      const { url } = await api.createPortalSession(token);
      window.location.href = url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open the billing portal.");
      setLoadingPlan(null);
    }
  };

  const currentPlan = subscription?.plan ?? "free";
  const stripeEnabled = subscription?.stripe_enabled ?? true;

  const usagePct =
    usage && usage.token_limit ? Math.min(100, Math.round((usage.tokens_used / usage.token_limit) * 100)) : 0;
  const usageNearLimit = usagePct >= 90;

  return (
    <div>
      <header className="border-b border-line px-7 py-3.5">
        <h1 className="text-xl font-semibold">Billing</h1>
        <p className="font-mono text-[12.5px] text-ink-faint">Plan, usage, and payment details</p>
      </header>

      <div className="mx-auto max-w-[1040px] p-7">
        {checkoutNotice === "success" && (
          <div className="mb-5 flex items-center justify-between rounded-l border border-diamond-deep/30 bg-diamond-tint px-4 py-3 text-[13px] text-diamond-deep">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              Subscription updated successfully.
            </span>
            <button onClick={() => setCheckoutNotice(null)} aria-label="Dismiss">
              <X size={15} />
            </button>
          </div>
        )}
        {checkoutNotice === "cancelled" && (
          <div className="mb-5 flex items-center justify-between rounded-l border border-line bg-paper-sunken px-4 py-3 text-[13px] text-ink-soft">
            <span>Checkout was cancelled — your plan hasn't changed.</span>
            <button onClick={() => setCheckoutNotice(null)} aria-label="Dismiss">
              <X size={15} />
            </button>
          </div>
        )}
        {!stripeEnabled && (
          <div className="mb-5 rounded-l border border-flag/30 bg-flag-tint px-4 py-3 text-[13px] text-flag">
            Billing isn't configured on the server yet — subscribing is disabled until Stripe keys are set.
          </div>
        )}

        {/* Current plan + AI usage */}
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-l border border-line bg-paper p-6 shadow-sm">
            <div>
              <p className="text-[12px] uppercase tracking-wide text-ink-faint">Current plan</p>
              <div className="mt-1 flex items-center gap-2.5">
                <span className="text-lg font-semibold capitalize">{currentPlan}</span>
                <StatusBadge status={subscription?.status ?? null} cancelAtPeriodEnd={subscription?.cancel_at_period_end ?? false} />
              </div>
              {subscription?.current_period_end && (
                <p className="mt-1 text-[12.5px] text-ink-faint">
                  {subscription.cancel_at_period_end ? "Access ends" : "Renews"} on{" "}
                  {new Date(subscription.current_period_end).toLocaleDateString()}
                </p>
              )}
            </div>
            {subscription?.plan !== "free" && subscription?.status && (
              <button
                onClick={handleManageBilling}
                disabled={loadingPlan === "__portal__"}
                className="mt-4 flex w-fit items-center gap-1.5 rounded-m border border-line-strong px-4 py-2.5 text-sm font-medium text-ink-soft hover:bg-paper-sunken disabled:opacity-50"
              >
                {loadingPlan === "__portal__" ? "Opening…" : "Manage billing"}
                <ExternalLink size={14} />
              </button>
            )}
          </div>

          <div className="rounded-l border border-line bg-paper p-6 shadow-sm">
            <p className="text-[12px] uppercase tracking-wide text-ink-faint">AI token usage</p>
            {usage ? (
              <>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold">{formatTokens(usage.tokens_used)}</span>
                  <span className="text-[12.5px] text-ink-faint">
                    / {usage.token_limit === null ? "unlimited" : `${formatTokens(usage.token_limit)} tokens`}
                  </span>
                </div>
                {usage.token_limit !== null && (
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-paper-sunken">
                    <div
                      className={`h-full rounded-full transition-all ${usageNearLimit ? "bg-flag" : "bg-diamond-deep"}`}
                      style={{ width: `${usagePct}%` }}
                    />
                  </div>
                )}
                {usage.resets_at && (
                  <p className="mt-2 text-[12px] text-ink-faint">
                    Resets on {new Date(usage.resets_at).toLocaleDateString()}
                  </p>
                )}
                {usageNearLimit && usage.token_limit !== null && (
                  <p className="mt-1.5 text-[12px] text-flag">
                    You're close to your monthly quota — upgrade your plan for more headroom.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1 text-[13px] text-ink-faint">—</p>
            )}
          </div>
        </div>

        {error && <p className="mb-4 text-[13px] text-flag">{error}</p>}

        <div className="mb-6 flex justify-center">
          <div className="inline-flex rounded-m border border-line-strong bg-paper-sunken p-1">
            {(["month", "year"] as const).map((i) => (
              <button
                key={i}
                onClick={() => setInterval(i)}
                className={`rounded-s px-4 py-1.5 text-[13px] font-medium transition-colors ${
                  interval === i ? "bg-paper text-ink shadow-sm" : "text-ink-faint"
                }`}
              >
                {i === "month" ? "Monthly" : "Annual (save ~20%)"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => {
            const isCurrent = plan.id === currentPlan;
            const price = DISPLAY_PRICE[plan.id]?.[interval];

            return (
              <div
                key={plan.id}
                className={`flex flex-col rounded-l border p-5 shadow-sm ${
                  plan.highlighted ? "border-diamond-deep ring-1 ring-diamond-deep" : "border-line bg-paper"
                }`}
              >
                {plan.highlighted && (
                  <span className="mb-2 w-fit rounded-full bg-diamond-tint px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-diamond-deep">
                    Most popular
                  </span>
                )}
                <h3 className="text-[15px] font-semibold">{plan.name}</h3>
                <p className="mt-0.5 text-[12px] text-ink-faint">{plan.tagline}</p>

                <p className="mt-4 text-xl font-semibold">
                  {plan.id === "free" ? "€0" : plan.is_contact_sales ? "Custom" : price ?? "—"}
                </p>

                <ul className="mt-4 flex flex-1 flex-col gap-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[12.5px] text-ink-soft">
                      <Check size={14} className="mt-0.5 shrink-0 text-diamond-deep" />
                      {f}
                    </li>
                  ))}
                </ul>

                <div className="mt-5">
                  {plan.is_contact_sales ? (
                    <a
                      href={`mailto:${SALES_EMAIL}?subject=Enterprise plan`}
                      className="block rounded-m border border-line-strong px-4 py-2.5 text-center text-sm font-medium text-ink-soft hover:bg-paper-sunken"
                    >
                      Contact sales
                    </a>
                  ) : isCurrent ? (
                    <span className="block rounded-m bg-paper-sunken px-4 py-2.5 text-center text-sm font-medium text-ink-faint">
                      Current plan
                    </span>
                  ) : plan.id === "free" ? (
                    <span className="block rounded-m bg-paper-sunken px-4 py-2.5 text-center text-sm font-medium text-ink-faint">
                      Default plan
                    </span>
                  ) : (
                    <button
                      onClick={() => handleSubscribe(plan.id as "pro" | "business" | "enterprise")}
                      disabled={!stripeEnabled || loadingPlan === plan.id}
                      className="w-full rounded-m bg-ink px-4 py-2.5 text-sm font-semibold text-paper disabled:opacity-50"
                    >
                      {loadingPlan === plan.id ? "Redirecting…" : "Subscribe"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Full feature comparison matrix */}
        <div className="mt-6 overflow-hidden rounded-l border border-line bg-paper shadow-sm">
          <div className="border-b border-line px-5 py-4">
            <h3 className="text-[15px] font-semibold">Compare plans</h3>
            <p className="mt-0.5 text-[12px] text-ink-faint">Full feature breakdown across all plans.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11.5px] uppercase tracking-wide text-ink-faint">
                  <th className="px-5 py-2.5 font-medium">Feature</th>
                  <th className="px-5 py-2.5 font-medium">Free</th>
                  <th className="px-5 py-2.5 font-medium">Pro</th>
                  <th className="px-5 py-2.5 font-medium">Business</th>
                  <th className="px-5 py-2.5 font-medium">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {FEATURE_COMPARISON.map((row) => (
                  <tr key={row.feature} className="border-b border-line text-ink-soft last:border-0">
                    <td className="px-5 py-3 font-medium text-ink">{row.feature}</td>
                    <td className="px-5 py-3">
                      <FeatureCellValue value={row.free} />
                    </td>
                    <td className="px-5 py-3">
                      <FeatureCellValue value={row.pro} />
                    </td>
                    <td className="px-5 py-3">
                      <FeatureCellValue value={row.business} />
                    </td>
                    <td className="px-5 py-3">
                      <FeatureCellValue value={row.enterprise} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Billing history */}
        <div className="mt-6 overflow-hidden rounded-l border border-line bg-paper shadow-sm">
          <div className="border-b border-line px-5 py-4">
            <h3 className="text-[15px] font-semibold">Billing history</h3>
            <p className="mt-0.5 text-[12px] text-ink-faint">Invoices charged to your account via Stripe.</p>
          </div>
          {invoices.length === 0 ? (
            <p className="px-5 py-6 text-[13px] text-ink-faint">No invoices yet.</p>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11.5px] uppercase tracking-wide text-ink-faint">
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Amount</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Invoice</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 text-ink-soft">{new Date(inv.created).toLocaleDateString()}</td>
                    <td className="px-5 py-3 font-medium">{formatMoney(inv.amount_due, inv.currency)}</td>
                    <td className="px-5 py-3">
                      <InvoiceStatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3">
                      {inv.invoice_pdf ? (
                        <a
                          href={inv.invoice_pdf}
                          target="_blank"
                          rel="noreferrer"
                          className="flex w-fit items-center gap-1.5 text-ink-soft hover:text-ink"
                        >
                          <Download size={13} />
                          PDF
                        </a>
                      ) : (
                        <span className="text-ink-faint">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={null}>
      <BillingPageContent />
    </Suspense>
  );
}