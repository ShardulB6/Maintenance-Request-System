import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ClipboardList, Clock, House, ShieldCheck, Wrench } from "lucide-react";

import AuthPage from "@/components/auth-page";
import { accountDestination, getAccount } from "@/lib/accounts";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const session = await authClient.getSession();
    return { account: session.data ? await getAccount() : null };
  },
  component: HomeComponent,
});

function HomeComponent() {
  const { account } = Route.useRouteContext();
  if (!account) return <AuthPage role="user" />;

  const awaitingAccess = account.role === "user" && !!account.requestedRole;
  const Icon = awaitingAccess
    ? Clock
    : account.role === "admin"
      ? ShieldCheck
      : account.role === "technician"
        ? Wrench
        : ClipboardList;
  const title = awaitingAccess
    ? "Account verification"
    : account.role === "admin"
      ? "Report assignments"
      : account.role === "technician"
        ? "Maintenance requests"
        : "Your maintenance requests";
  const description = awaitingAccess
    ? "View the status of your staff access request."
    : account.role === "admin"
      ? "Assign maintenance reports to technicians and review staff accounts."
      : account.role === "technician"
        ? "View requests assigned by an administrator and share progress updates."
        : "Submit a request, track its progress, and read technician responses.";

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-5 py-12">
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <House size={16} />
          Home
        </p>
        <h1 className="break-words text-3xl font-semibold tracking-tight">
          Welcome back, {account.name}
        </h1>
        <p className="text-muted-foreground">
          Keep your maintenance work in one place. Open your workspace to get started.
        </p>
      </div>
      <Link
        to={accountDestination(account)}
        className="group flex items-start gap-4 rounded-xl border bg-card p-5 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring sm:p-6"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Icon size={22} />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        </div>
        <ArrowRight
          size={20}
          className="mt-3 shrink-0 text-muted-foreground group-hover:text-foreground"
        />
      </Link>
    </main>
  );
}
