import { Button } from "@Maintenance-Request-System/ui/components/button";
import { Input } from "@Maintenance-Request-System/ui/components/input";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle,
  ClipboardList,
  Clock,
  Inbox,
  Search,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type {
  MaintenanceAssignment,
  MaintenanceRequest,
  MaintenancePriorityUpdate,
  Technician,
} from "@/lib/maintenance-requests";

import { ReportAssignment } from "./report-assignment";
import { ReportPriority } from "./report-priority";

export const statusLabels = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
  cancelled: "Cancelled",
};

const priorityOrder = { urgent: 0, high: 1, normal: 2, low: 3 };

export function ReportDashboard({
  role,
  requests,
  technicians,
  onAssigned,
  onPriorityChanged,
  renderDetails,
}: {
  role: "admin" | "technician";
  requests: MaintenanceRequest[];
  technicians: Technician[];
  onAssigned: (assignment: MaintenanceAssignment) => void;
  onPriorityChanged: (update: MaintenancePriorityUpdate) => void;
  renderDetails: (request: MaintenanceRequest) => ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [assignee, setAssignee] = useState("all");
  const [view, setView] = useState<"all" | "awaiting_priority">("all");
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const overviewHeading = useRef<HTMLHeadingElement>(null);
  const previousSelection = useRef<string | null>(null);
  const selected = requests.find((item) => item.id === selectedId);
  const isAdmin = role === "admin";
  const active = (item: MaintenanceRequest) =>
    item.status === "open" || item.status === "in_progress";
  const unassigned = requests.filter((item) => active(item) && !item.assignedToId).length;
  const inProgress = requests.filter((item) => item.status === "in_progress").length;
  const resolved = requests.filter((item) => item.status === "resolved").length;
  const awaitingPriority = requests.filter((item) => item.priority === null).length;
  const highPriority = requests.filter(
    (item) => active(item) && (item.priority === "high" || item.priority === "urgent"),
  ).length;
  const assignees = new Map(technicians.map((item) => [item.id, item.name]));
  for (const item of requests) {
    if (item.assignedToId && !assignees.has(item.assignedToId)) {
      assignees.set(item.assignedToId, item.technicianName ?? "Unavailable technician");
    }
  }

  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
    if (selected) detailHeading.current?.focus();
    else if (previousSelection.current) overviewHeading.current?.focus();
    previousSelection.current = selected?.id ?? null;
  }, [selectedId, selected?.id]);

  const query = search.trim().toLowerCase();
  const filtered = requests.filter(
    (item) =>
      (view === "all" || item.priority === null) &&
      (status === "all" || item.status === status) &&
      (priority === "all" ||
        (priority === "none" ? item.priority === null : item.priority === priority)) &&
      (assignee === "all" ||
        (assignee === "unassigned" ? !item.assignedToId : item.assignedToId === assignee)) &&
      (!query ||
        [
          item.title,
          item.description,
          item.location,
          item.requesterName,
          item.technicianName,
          item.category,
        ].some((value) => value?.toLowerCase().includes(query))),
  );
  if (role === "technician") {
    filtered.sort(
      (a, b) =>
        (a.priority === null ? 4 : priorityOrder[a.priority]) -
          (b.priority === null ? 4 : priorityOrder[b.priority]) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        a.id.localeCompare(b.id),
    );
  }
  const hasFilters = !!query || status !== "all" || priority !== "all" || assignee !== "all";

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setPriority("all");
    setAssignee("all");
  }

  if (selected) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => setSelectedId(null)}>
          <ArrowLeft size={16} /> Back to reports
        </Button>
        <h3 ref={detailHeading} tabIndex={-1} className="text-xl font-semibold outline-none">
          Report details
        </h3>
        {renderDetails(selected)}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Report dashboard view">
          <Button
            variant={view === "all" ? "default" : "outline"}
            aria-pressed={view === "all"}
            onClick={() => {
              setView("all");
              clearFilters();
            }}
          >
            All reports ({requests.length})
          </Button>
          <Button
            variant={view === "awaiting_priority" ? "default" : "outline"}
            aria-pressed={view === "awaiting_priority"}
            onClick={() => {
              setView("awaiting_priority");
              clearFilters();
            }}
          >
            Awaiting priority ({awaitingPriority})
          </Button>
        </div>
        {view === "awaiting_priority" && (
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Reports without a priority. Review each report and save its priority below."
              : "Your assigned reports without a priority. Review each report and save its priority below."}
          </p>
        )}
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total reports", count: requests.length, icon: ClipboardList },
          {
            label: isAdmin ? "Awaiting assignment" : "In progress",
            count: isAdmin ? unassigned : inProgress,
            icon: isAdmin ? Inbox : Clock,
          },
          {
            label: isAdmin ? "In progress" : "High / urgent active",
            count: isAdmin ? inProgress : highPriority,
            icon: isAdmin ? Clock : TriangleAlert,
          },
          { label: "Resolved", count: resolved, icon: CheckCircle },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border bg-card p-5">
            <dt className="flex items-center justify-between text-muted-foreground">
              <span className="text-sm">{item.label}</span>
              <item.icon size={18} />
            </dt>
            <dd className="mt-3 text-3xl font-semibold tabular-nums">{item.count}</dd>
          </div>
        ))}
      </dl>

      {isAdmin && (
        <section
          aria-labelledby="workloads-heading"
          className="overflow-hidden rounded-xl border bg-card"
        >
          <div className="border-b p-4">
            <h3 id="workloads-heading" className="flex items-center gap-2 text-sm font-medium">
              <Users size={16} /> Technician workloads
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a technician to see their reports. Active reports are open or in progress.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 p-4" aria-label="Filter by assigned technician">
            <Button
              size="sm"
              variant={assignee === "all" ? "default" : "ghost"}
              aria-pressed={assignee === "all"}
              onClick={() => setAssignee("all")}
            >
              All reports ({requests.length})
            </Button>
            <Button
              size="sm"
              variant={assignee === "unassigned" ? "default" : "ghost"}
              aria-pressed={assignee === "unassigned"}
              onClick={() => setAssignee("unassigned")}
            >
              Unassigned ({unassigned} active)
            </Button>
            {Array.from(assignees, ([id, name]) => {
              const assigned = requests.filter((item) => item.assignedToId === id);
              return (
                <Button
                  key={id}
                  size="sm"
                  variant={assignee === id ? "default" : "ghost"}
                  aria-pressed={assignee === id}
                  onClick={() => setAssignee(id)}
                  className="h-auto max-w-full py-1.5 whitespace-normal text-left"
                >
                  {name} · {assigned.filter(active).length} active / {assigned.length} total
                </Button>
              );
            })}
          </div>
          {!technicians.length && (
            <p className="px-4 pb-4 text-sm text-muted-foreground">
              Approve technician accounts in Account approvals to start assigning reports.
            </p>
          )}
        </section>
      )}

      <section
        className="overflow-hidden rounded-xl border bg-card"
        aria-labelledby="report-list-heading"
      >
        <h3 id="report-list-heading" ref={overviewHeading} tabIndex={-1} className="sr-only">
          {view === "awaiting_priority"
            ? "Reports awaiting priority"
            : isAdmin
              ? "All maintenance reports"
              : "Your assigned reports"}
        </h3>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b p-4">
          <div className="flex flex-wrap gap-2" aria-label="Filter by report status">
            {["all", "open", "in_progress", "resolved"].map((value) => (
              <Button
                key={value}
                size="sm"
                variant={status === value ? "default" : "ghost"}
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {value === "all" ? "All reports" : statusLabels[value as keyof typeof statusLabels]}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Search reports by title, location, or requester"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reports"
              className="pl-9"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <p role="status" className="text-sm text-muted-foreground">
            Showing {filtered.length} of {requests.length} reports
            {role === "technician" && " · Highest priority first"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-8 border bg-background px-2 text-xs"
            >
              <option value="all">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {view === "all" && (
              <select
                aria-label="Filter by priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                className="h-8 border bg-background px-2 text-xs"
              >
                <option value="all">All priorities</option>
                <option value="none">No priority</option>
                {["urgent", "high", "normal", "low"].map((value) => (
                  <option key={value} value={value}>
                    {value[0].toUpperCase() + value.slice(1)}
                  </option>
                ))}
              </select>
            )}
            {hasFilters && (
              <Button size="sm" variant="ghost" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th scope="col" className="p-4 font-medium">
                    Report
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Status
                  </th>
                  <th scope="col" className="p-4 font-medium">
                    Priority
                  </th>
                  {isAdmin && (
                    <th scope="col" className="p-4 font-medium">
                      Assigned technician
                    </th>
                  )}
                  <th scope="col" className="p-4 font-medium">
                    Reported
                  </th>
                  <th scope="col" className="p-4 text-right font-medium">
                    Review
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((request) => (
                  <tr key={request.id} className="border-t">
                    <td className="min-w-52 max-w-80 p-4">
                      <button
                        type="button"
                        onClick={() => setSelectedId(request.id)}
                        aria-label={`View report: ${request.title}`}
                        className="break-words text-left font-medium hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {request.title}
                      </button>
                      <p className="mt-1 break-words text-muted-foreground">{request.location}</p>
                      <p className="mt-1 text-xs capitalize text-muted-foreground">
                        {request.category === "hvac" ? "HVAC" : request.category}
                      </p>
                    </td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-medium whitespace-nowrap">
                        {statusLabels[request.status]}
                      </span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize ${request.priority === "urgent" || request.priority === "high" ? "bg-destructive/10 text-destructive" : "bg-muted"}`}
                      >
                        {request.priority ?? "Awaiting priority"}
                      </span>
                      <div className="mt-2">
                        <ReportPriority request={request} onChanged={onPriorityChanged} />
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="p-4">
                        {active(request) ? (
                          <ReportAssignment
                            compact
                            request={request}
                            technicians={technicians}
                            onAssigned={onAssigned}
                          />
                        ) : (
                          <span className="text-muted-foreground">
                            {request.technicianName ?? "Unassigned"}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="p-4 text-muted-foreground">
                      <p className="whitespace-nowrap">
                        {new Date(request.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                      <p className="mt-1 break-words text-xs">{request.requesterName}</p>
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedId(request.id)}
                        aria-label={`Open report: ${request.title}`}
                      >
                        View report <ArrowUpRight size={14} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3 px-5 py-16 text-center">
            <Inbox className="mx-auto text-muted-foreground" size={32} />
            <h3 className="font-medium">
              {hasFilters
                ? "No matching reports"
                : view === "awaiting_priority"
                  ? "No reports awaiting priority"
                  : isAdmin
                    ? "No reports yet"
                    : "No assigned reports yet"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {hasFilters
                ? "Try a different search or report filter."
                : view === "awaiting_priority"
                  ? "Reports without a priority will appear here."
                  : isAdmin
                    ? "New resident reports will appear here automatically."
                    : "Reports will appear here when an administrator assigns them to you."}
            </p>
            {hasFilters && (
              <Button size="sm" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
