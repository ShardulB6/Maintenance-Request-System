import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { ClipboardList, ShieldCheck, Wrench } from "lucide-react";

import { MaintenanceWorkspace } from "@/components/maintenance-workspace";
import { getAssignableTechnicians, getMaintenanceRequests } from "@/lib/maintenance-requests";

export const Route = createFileRoute("/_auth/dashboard")({
  component: RouteComponent,
  beforeLoad: ({ context }) => {
    if (context.account.role === "user" && context.account.requestedRole) {
      throw redirect({ to: "/pending-approval" });
    }
  },
  loader: async ({ context }) => {
    try {
      const [requests, technicians] = await Promise.all([
        getMaintenanceRequests(),
        context.account.role === "admin" ? getAssignableTechnicians() : Promise.resolve([]),
      ]);
      return { requests, technicians, error: "" };
    } catch (cause) {
      return {
        requests: [],
        technicians: [],
        error: cause instanceof Error ? cause.message : "Unable to load requests",
      };
    }
  },
});

function RouteComponent() {
  const { account } = Route.useRouteContext();
  const { requests, technicians, error } = Route.useLoaderData();
  const Icon =
    account.role === "admin" ? ShieldCheck : account.role === "technician" ? Wrench : ClipboardList;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-5 py-12">
      <div className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm capitalize">
        <Icon size={16} />
        {account.role} dashboard
      </div>
      <h1 className="text-3xl font-semibold tracking-tight">Welcome, {account.name}</h1>
      <p className="text-muted-foreground">
        {account.role === "admin"
          ? "Assign maintenance reports to technicians and manage staff access."
          : account.role === "technician"
            ? "Review your assigned maintenance requests and keep requesters informed."
            : "You’re signed in to the Maintenance Request System."}
      </p>
      {account.role === "admin" && (
        <Link
          to="/admin/accounts"
          className="inline-flex items-center gap-2 rounded-lg border p-4 font-medium hover:bg-muted"
        >
          <ShieldCheck size={20} />
          Review new technician and admin accounts
        </Link>
      )}
      <MaintenanceWorkspace
        key={account.id}
        role={account.role}
        currentUserId={account.id}
        initialRequests={requests}
        initialTechnicians={technicians}
        initialError={error}
      />
    </main>
  );
}
