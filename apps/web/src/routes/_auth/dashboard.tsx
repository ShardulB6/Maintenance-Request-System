import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { ClipboardList, ShieldCheck, Wrench } from "lucide-react";

export const Route = createFileRoute("/_auth/dashboard")({
  component: RouteComponent,
  beforeLoad: ({ context }) => {
    if (context.account.role === "user" && context.account.requestedRole) {
      throw redirect({ to: "/pending-approval" });
    }
  },
});

function RouteComponent() {
  const { account } = Route.useRouteContext();
  const Icon =
    account.role === "admin" ? ShieldCheck : account.role === "technician" ? Wrench : ClipboardList;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-5 py-12">
      <div className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm capitalize">
        <Icon size={16} />
        {account.role} dashboard
      </div>
      <h1 className="text-3xl font-semibold tracking-tight">Welcome, {account.name}</h1>
      <p className="text-muted-foreground">You’re signed in to the Maintenance Request System.</p>
      {account.role === "admin" && (
        <Link
          to="/admin/accounts"
          className="inline-flex items-center gap-2 rounded-lg border p-4 font-medium hover:bg-muted"
        >
          <ShieldCheck size={20} />
          Review new technician and admin accounts
        </Link>
      )}
    </main>
  );
}
