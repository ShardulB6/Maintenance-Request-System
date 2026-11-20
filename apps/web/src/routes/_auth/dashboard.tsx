import { createFileRoute, redirect } from "@tanstack/react-router";
import { ClipboardList, ShieldCheck, Wrench } from "lucide-react";

import { MaintenanceWorkspace } from "@/components/maintenance-workspace";
import { isAwaitingApproval } from "@/lib/accounts";
import { errorMessage } from "@/lib/error-message";
import { getAssignableTechnicians, getMaintenanceRequests } from "@/lib/maintenance-requests";

export const Route = createFileRoute("/_auth/dashboard")({
  component: RouteComponent,
  beforeLoad: ({ context }) => {
    if (isAwaitingApproval(context.account)) {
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
        error: errorMessage(cause, "Unable to load requests"),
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
    <main className="mx-auto w-full max-w-6xl space-y-8 px-5 py-10">
      {account.role === "user" && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Icon size={16} /> Resident workspace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">Welcome, {account.name}</h1>
          <p className="max-w-2xl text-muted-foreground">
            You’re signed in to the Maintenance Request System.
          </p>
        </div>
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
