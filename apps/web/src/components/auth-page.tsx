import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@Maintenance-Request-System/ui/components/button";
import { ArrowRight, ClipboardList, ShieldCheck, Wrench } from "lucide-react";
import { useState } from "react";

import { accountDestination, getAccount, type PortalRole } from "@/lib/accounts";
import { authClient } from "@/lib/auth-client";
import SignInForm from "./sign-in-form";
import SignUpForm from "./sign-up-form";
import Loader from "./loader";

const portals = [
  { role: "user", label: "Residents", to: "/login", icon: ClipboardList },
  { role: "technician", label: "Technicians", to: "/technician-login", icon: Wrench },
  { role: "admin", label: "Admins", to: "/admin-login", icon: ShieldCheck },
] as const;

export default function AuthPage({ role }: { role: PortalRole }) {
  const [signingUp, setSigningUp] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [formActive, setFormActive] = useState(false);
  const { data: session, isPending } = authClient.useSession();
  const showSession = session && !formActive;
  const navigate = useNavigate();
  const portal = portals.find((item) => item.role === role)!;
  const Icon = portal.icon;
  async function continueToAccount() {
    setBusy(true);
    try {
      await navigate({ to: accountDestination(await getAccount()) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load your account");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col justify-center gap-10 px-5 py-12 md:flex-row md:items-center md:gap-20">
      <section className="flex-1 space-y-6">
        <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
          Maintenance Request System
        </p>
        <h1 className="max-w-lg text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
          A better place.
          <br />
          <span className="text-muted-foreground">One request at a time.</span>
        </h1>
        <p className="max-w-md leading-relaxed text-muted-foreground">
          Connect residents, technicians, and your management team. Sign in to keep maintenance
          moving.
        </p>
        <nav aria-label="Choose your sign-in page" className="grid gap-3">
          {portals.map((item) => (
            <Link
              key={item.role}
              to={item.to}
              aria-current={role === item.role ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl border p-4 transition-colors hover:bg-muted ${role === item.role ? "border-primary bg-primary/5" : "border-border"}`}
            >
              <item.icon size={20} className="text-muted-foreground" />
              <span className="flex-1 font-medium">{item.label}</span>
              <ArrowRight size={18} />
            </Link>
          ))}
        </nav>
      </section>
      <section className="w-full rounded-2xl border bg-card p-6 shadow-sm md:max-w-md md:p-8">
        <div className="mb-6 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-medium">
            <Icon size={14} />
            {portal.label} portal
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">
            {showSession ? "You’re signed in" : signingUp ? "Create your account" : "Welcome back"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {showSession
              ? `Signed in as ${session.user.email}.`
              : role === "user"
                ? "Your maintenance requests, all in one place."
                : `New ${role === "admin" ? "admin" : "technician"} accounts must be verified by an existing admin before access is granted.`}
          </p>
        </div>
        {isPending && !formActive ? (
          <Loader />
        ) : showSession ? (
          <div className="space-y-3">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy} onClick={continueToAccount}>
              Continue to your account <ArrowRight size={16} />
            </Button>
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const result = await authClient.signOut();
                  if (result.error) throw new Error(result.error.message ?? "Unable to sign out");
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : "Unable to sign out");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Sign out to use another account
            </Button>
          </div>
        ) : signingUp ? (
          <SignUpForm
            role={role}
            onSwitchToSignIn={() => setSigningUp(false)}
            onSubmitStart={() => setFormActive(true)}
          />
        ) : (
          <SignInForm
            role={role}
            onSwitchToSignUp={() => setSigningUp(true)}
            onSubmitStart={() => setFormActive(true)}
          />
        )}
      </section>
    </main>
  );
}
