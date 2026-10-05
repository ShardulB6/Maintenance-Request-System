import { Button } from "@Maintenance-Request-System/ui/components/button";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Check, Inbox, RefreshCw, Search, ShieldCheck, Wrench, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  accountDestination,
  getPendingAccounts,
  reviewAccount,
  type PendingAccount,
} from "@/lib/accounts";
import { Input } from "@Maintenance-Request-System/ui/components/input";

export const Route = createFileRoute("/_auth/admin/accounts")({
  beforeLoad: ({ context }) => {
    if (context.account.role !== "admin")
      throw redirect({ to: accountDestination(context.account) });
  },
  loader: () => getPendingAccounts(),
  component: AccountApprovals,
});

function AccountApprovals() {
  const initialAccounts = Route.useLoaderData();
  const [accounts, setAccounts] = useState<PendingAccount[]>(initialAccounts);
  const [filter, setFilter] = useState<"all" | "technician" | "admin">("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const visible = accounts.filter(
    (account) =>
      (filter === "all" || account.requestedRole === filter) &&
      `${account.name} ${account.email}`.toLowerCase().includes(search.toLowerCase()),
  );
  async function refresh() {
    setRefreshing(true);
    setError("");
    try {
      setAccounts(await getPendingAccounts());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load accounts");
    } finally {
      setRefreshing(false);
    }
  }
  async function review(account: PendingAccount, decision: "approve" | "reject") {
    setBusy(account.id);
    setError("");
    try {
      await reviewAccount(account.id, decision);
      setAccounts((current) => current.filter((item) => item.id !== account.id));
      toast.success(
        decision === "approve"
          ? `${account.name} now has ${account.requestedRole} access`
          : `${account.name}’s request was rejected`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to review account");
    } finally {
      setBusy(null);
    }
  }
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-5 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <ShieldCheck size={16} />
            Admin workspace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">Account approvals</h1>
          <p className="max-w-2xl text-muted-foreground">
            Verify each person before granting access. Approving an admin lets them review accounts
            too.
          </p>
        </div>
        <Button variant="outline" disabled={refreshing || busy !== null} onClick={refresh}>
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Awaiting verification", count: accounts.length, icon: Inbox },
          {
            label: "New technicians",
            count: accounts.filter((account) => account.requestedRole === "technician").length,
            icon: Wrench,
          },
          {
            label: "New admins",
            count: accounts.filter((account) => account.requestedRole === "admin").length,
            icon: ShieldCheck,
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <p className="text-sm">{item.label}</p>
              <item.icon size={18} />
            </div>
            <p className="mt-3 text-3xl font-semibold">{item.count}</p>
          </div>
        ))}
      </div>
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b p-4">
          <div className="flex flex-wrap gap-2" aria-label="Filter by requested role">
            {(["all", "technician", "admin"] as const).map((value) => (
              <Button
                key={value}
                size="sm"
                variant={filter === value ? "default" : "ghost"}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {value === "all" ? "All accounts" : value === "admin" ? "Admins" : "Technicians"}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Search accounts by name or email"
              placeholder="Search name or email"
              className="pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="m-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {visible.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th scope="col" className="p-4 font-medium">
                    Account
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Requested role
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Registered
                  </th>
                  <th scope="col" className="p-4 text-right font-medium">
                    Review
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((account) => (
                  <tr key={account.id} className="border-t">
                    <td className="p-4">
                      <p className="font-medium">{account.name}</p>
                      <p className="mt-1 text-muted-foreground">{account.email}</p>
                    </td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize">
                        {account.requestedRole === "admin" ? (
                          <ShieldCheck size={13} />
                        ) : (
                          <Wrench size={13} />
                        )}
                        {account.requestedRole}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-4 text-muted-foreground">
                      {new Date(account.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy !== null || refreshing}
                          aria-label={`Reject ${account.name}`}
                          onClick={() => review(account, "reject")}
                        >
                          <X size={14} />
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          disabled={busy !== null || refreshing}
                          aria-label={`Approve ${account.name} as ${account.requestedRole}`}
                          onClick={() => review(account, "approve")}
                        >
                          <Check size={14} />
                          {busy === account.id ? "Saving…" : "Approve"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3 px-5 py-16 text-center">
            <Inbox className="mx-auto text-muted-foreground" size={32} />
            <h2 className="font-medium">
              {accounts.length ? "No matching accounts" : "You’re all caught up"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {accounts.length
                ? "Try a different search or role filter."
                : "New technician and admin registrations will appear here for verification."}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
