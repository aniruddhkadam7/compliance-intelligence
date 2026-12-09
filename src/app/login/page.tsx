"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_NAME, APP_TAGLINE, BRAND_GRADIENT_VIDEO, CLIENT_COLOURS } from "@/lib/brand";
import { Input, Label } from "@/components/ui/input";

function LoginForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setStatus("Checking your credentials…");
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) }).catch(() => null);
    if (!res || !res.ok) {
      setBusy(false);
      setStatus(null);
      setError((res && (await res.json().catch(() => ({}))).error) ?? "Sign-in failed. Check your connection and try again.");
      return;
    }
    // Keep the spinner until navigation replaces this page, so the user sees progress.
    setStatus("Signed in. Opening your workspace…");
    qc.clear(); // nothing cached from an earlier session (user, role, data)
    const next = params.get("next");
    router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="u">Username</Label>
        <Input id="u" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p">Password</Label>
        <Input id="p" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && <p role="alert" className="rounded-md bg-danger-soft px-2.5 py-1.5 text-xs text-danger">{error}</p>}
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || !username || !password}>
        {busy ? <Loader2 className="animate-spin" /> : <Lock />} {busy ? "Signing in…" : "Sign in"}
      </Button>
      {status && <p aria-live="polite" className="text-center text-xs text-muted">{status}</p>}
    </form>
  );
}

/** GSK look: the official Living Gradient fills the page; name, sign-in and footer sit on one white card. */
function GskLoginPage() {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4">
      <div aria-hidden className="gsk-gradient absolute inset-0">
        <video src={BRAND_GRADIENT_VIDEO} autoPlay muted loop playsInline className="size-full object-cover motion-reduce:hidden" />
      </div>
      <div className="relative w-full max-w-[380px] rounded-2xl bg-white p-7 text-black shadow-pop">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-brand-orange text-white" aria-hidden>
            <ShieldCheck className="size-5" strokeWidth={2.25} />
          </span>
          <h2 className="text-[20px] font-semibold tracking-tight">{APP_NAME}</h2>
        </div>
        <h1 className="text-[15px] font-semibold">Sign in</h1>
        <p className="mb-4 mt-1 text-xs text-muted">Access is restricted. Workbook data is confidential to the engagement.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
        <p className="mt-5 border-t border-border pt-3 text-[11px] text-muted">Prepared by EY · {APP_TAGLINE}</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  if (CLIENT_COLOURS) return <GskLoginPage />;
  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4">
      <div className="w-full max-w-[360px]">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-[#2e2e38] text-white shadow-card dark:bg-surface-3" aria-hidden>
            <ShieldCheck className="size-6" strokeWidth={2.25} />
          </span>
          <h2 className="text-[22px] font-semibold tracking-tight text-fg">{APP_NAME}</h2>
        </div>
        <div className="rounded-lg border border-border bg-surface p-5 shadow-card">
          <h1 className="text-[15px] font-semibold">Sign in</h1>
          <p className="mb-4 mt-1 text-xs text-muted">Access is restricted. Workbook data is confidential to the engagement.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-4 text-center text-[11px] text-subtle">Prepared by EY · {APP_TAGLINE}</p>
      </div>
    </div>
  );
}
