import { Button } from "@Maintenance-Request-System/ui/components/button";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Clock, RefreshCw, ShieldX } from "lucide-react";
import { useState } from "react";

import { accountDestination } from "@/lib/accounts";
import { errorMessage } from "@/lib/error-message";

export const Route = createFileRoute("/_auth/pending-approval")({
  beforeLoad: ({ context }) => {
    if (context.account.role !== "user" || !context.account.requestedRole) {
      throw redirect({ to: accountDestination(context.account) });
    }
  },
  component: PendingApproval,
});

function PendingApproval() {
  const { account } = Route.useRouteContext();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rejected = account.approvalStatus === "rejected";
  const Icon = rejected ? ShieldX : Clock;
  return (
    <main className="mx-auto flex w-full max-w-xl items-center px-5 py-12">
      <section className="w-full space-y-5 rounded-2xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted">
          <Icon size={26} />
        </div>
        <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
          {account.requestedRole} account
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {rejected ? "Your request wasn’t approved" : "Awaiting admin verification"}
        </h1>
        <p className="leading-relaxed text-muted-foreground">
          {rejected
            ? "An admin reviewed and declined your access request. Contact your management team if you believe this was a mistake."
            : `Thanks, ${account.name}. Your account is ready, and an existing admin needs to verify it before you can use the ${account.requestedRole} portal.`}
        </p>
        <p className="rounded-lg bg-muted p-3 text-sm">{account.email}</p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {!rejected && (
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await router.invalidate();
              } catch (cause) {
                setError(errorMessage(cause, "Unable to check your status"));
              } finally {
                setBusy(false);
              }
            }}
          >
            <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
            {busy ? "Checking…" : "Check approval status"}
          </Button>
        )}
        <p className="text-xs text-muted-foreground">
          To use another account, sign out from the account menu.
        </p>
      </section>
    </main>
  );
}
