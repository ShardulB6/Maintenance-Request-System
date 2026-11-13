import { Button } from "@Maintenance-Request-System/ui/components/button";
import { Input } from "@Maintenance-Request-System/ui/components/input";
import { Textarea } from "@Maintenance-Request-System/ui/components/textarea";
import {
  CheckCircle,
  ClipboardList,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Wrench,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  categories,
  createMaintenanceRequest,
  deleteResolvedRequest,
  getMaintenanceRequests,
  getAssignableTechnicians,
  resolveRequest,
  respondToRequest,
  type MaintenanceRequest,
  type MaintenanceAssignment,
  type MaintenanceResolution,
  type MaintenanceResponse,
  type MaintenancePriorityUpdate,
  type NewMaintenanceRequest,
  type Technician,
} from "@/lib/maintenance-requests";

import { ReportAssignment } from "./report-assignment";
import { ReportDashboard, statusLabels } from "./report-dashboard";
import { ReportPriority } from "./report-priority";

const date = (value: string) => new Date(value).toLocaleString();
const message = (error: unknown) =>
  error instanceof Error ? error.message : "Unable to save. Please try again.";

function ErrorMessage({ error }: { error: string }) {
  return error ? (
    <p
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
    >
      {error}
    </p>
  ) : null;
}

export function MaintenanceWorkspace({
  role,
  currentUserId,
  initialRequests,
  initialTechnicians,
  initialError,
}: {
  role: "user" | "technician" | "admin";
  currentUserId: string;
  initialRequests: MaintenanceRequest[];
  initialTechnicians: Technician[];
  initialError: string;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [technicians, setTechnicians] = useState(initialTechnicians);
  const [error, setError] = useState(initialError);
  const [refreshing, setRefreshing] = useState(false);
  const refreshController = useRef<AbortController | null>(null);
  useEffect(() => {
    refreshController.current?.abort();
    setRequests(initialRequests);
    setTechnicians(initialTechnicians);
    setError(initialError);
  }, [initialRequests, initialTechnicians, initialError]);

  const refresh = useCallback(
    async (background = false) => {
      if (refreshController.current) return;
      const controller = new AbortController();
      refreshController.current = controller;
      if (!background) {
        setRefreshing(true);
        setError("");
      }
      try {
        const [updatedRequests, updatedTechnicians] = await Promise.all([
          getMaintenanceRequests(controller.signal),
          role === "admin" ? getAssignableTechnicians(controller.signal) : Promise.resolve([]),
        ]);
        if (!controller.signal.aborted) {
          setRequests(updatedRequests);
          setTechnicians(updatedTechnicians);
          setError("");
        }
      } catch (cause) {
        if (!controller.signal.aborted) setError(message(cause));
      } finally {
        if (refreshController.current === controller) {
          refreshController.current = null;
          setRefreshing(false);
        }
      }
    },
    [role],
  );

  useEffect(() => {
    const interval = window.setInterval(() => void refresh(true), 5000);
    return () => {
      window.clearInterval(interval);
      refreshController.current?.abort();
      refreshController.current = null;
    };
  }, [refresh]);

  function addRequest(request: MaintenanceRequest) {
    // A refresh started before this save must not overwrite the saved result.
    refreshController.current?.abort();
    setRequests((items) => [request, ...items.filter((item) => item.id !== request.id)]);
  }

  function addResponse(id: string, response: MaintenanceResponse) {
    refreshController.current?.abort();
    setRequests((items) =>
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              updatedAt: response.createdAt,
              responses: [
                ...item.responses.filter((existing) => existing.id !== response.id),
                response,
              ],
            }
          : item,
      ),
    );
  }

  function markResolved(resolution: MaintenanceResolution) {
    refreshController.current?.abort();
    setRequests((items) =>
      items.map((item) => (item.id === resolution.id ? { ...item, ...resolution } : item)),
    );
  }

  function markAssigned(assignment: MaintenanceAssignment) {
    refreshController.current?.abort();
    setRequests((items) =>
      items.map((item) => (item.id === assignment.id ? { ...item, ...assignment } : item)),
    );
  }

  function removeRequest(id: string) {
    refreshController.current?.abort();
    setRequests((items) => items.filter((item) => item.id !== id));
  }

  function markPriorityChanged(update: MaintenancePriorityUpdate) {
    refreshController.current?.abort();
    setRequests((items) =>
      items.map((item) => (item.id === update.id ? { ...item, ...update } : item)),
    );
  }

  function renderDetails(request: MaintenanceRequest) {
    return (
      <RequestCard
        key={request.id}
        request={request}
        canChangePriority={
          role === "admin" || (role === "technician" && request.assignedToId === currentUserId)
        }
        onPriorityChanged={markPriorityChanged}
        canRespond={
          (role === "user" &&
            request.requesterId === currentUserId &&
            (request.status === "open" || request.status === "in_progress")) ||
          (role === "technician" &&
            request.assignedToId === currentUserId &&
            request.status === "in_progress")
        }
        canAssign={
          role === "admin" && (request.status === "open" || request.status === "in_progress")
        }
        technicians={technicians}
        onAssigned={markAssigned}
        canResolve={
          role === "technician" &&
          request.assignedToId === currentUserId &&
          request.status === "in_progress"
        }
        canDelete={
          role === "technician" &&
          request.assignedToId === currentUserId &&
          request.status === "resolved"
        }
        onResponse={addResponse}
        onResolved={markResolved}
        onDeleted={removeRequest}
      />
    );
  }

  const Heading = role === "user" ? "h2" : "h1";

  return (
    <div className="space-y-8">
      {role === "user" && <NewRequestForm onCreated={addRequest} />}
      <section className="space-y-8" aria-labelledby="requests-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className={role === "user" ? "" : "space-y-3"}>
            {role !== "user" && (
              <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                {role === "admin" ? <ShieldCheck size={16} /> : <Wrench size={16} />}
                {role === "admin" ? "Admin workspace" : "Technician workspace"}
              </p>
            )}
            <Heading
              id="requests-heading"
              className={
                role === "user" ? "text-xl font-semibold" : "text-3xl font-semibold tracking-tight"
              }
            >
              {role === "user"
                ? "Your requests"
                : role === "admin"
                  ? "Report assignments"
                  : "Assigned reports"}
            </Heading>
            <p
              className={
                role === "user"
                  ? "mt-1 text-sm text-muted-foreground"
                  : "max-w-2xl text-muted-foreground"
              }
            >
              {role === "user"
                ? "Track your requests and exchange messages with your technician."
                : role === "admin"
                  ? "Review reports awaiting priority, set priorities, and assign technicians."
                  : "Review assigned reports awaiting priority, set priorities, share updates, and resolve completed work."}{" "}
              Updates appear automatically about every 5 seconds.
            </p>
          </div>
          <Button variant="outline" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw className={refreshing ? "animate-spin" : ""} size={16} />
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
        <ErrorMessage error={error} />
        {role !== "user" ? (
          <ReportDashboard
            role={role}
            requests={requests}
            technicians={technicians}
            onAssigned={markAssigned}
            onPriorityChanged={markPriorityChanged}
            renderDetails={renderDetails}
          />
        ) : requests.length ? (
          <div className="space-y-4">{requests.map(renderDetails)}</div>
        ) : (
          !error && (
            <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
              <ClipboardList className="mx-auto mb-3" size={28} />
              <p className="font-medium">No requests yet</p>
              <p className="mt-1 text-sm">
                Create your first maintenance request using the form above.
              </p>
            </div>
          )
        )}
      </section>
    </div>
  );
}

function NewRequestForm({ onCreated }: { onCreated: (request: MaintenanceRequest) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const request = await createMaintenanceRequest({
        title: String(data.get("title")),
        description: String(data.get("description")),
        location: String(data.get("location")),
        category: data.get("category") as NewMaintenanceRequest["category"],
      });
      onCreated(request);
      form.reset();
      toast.success("Request created. Staff will set its priority and assign a technician.");
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="new-request-heading">
      <h2 id="new-request-heading" className="flex items-center gap-2 text-xl font-semibold">
        <Plus size={20} />
        Create a request
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Tell us what needs fixing and where to find it. An administrator or technician will set the
        priority.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>Title</span>
              <Input name="title" required maxLength={200} />
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Location</span>
              <Input name="location" required maxLength={200} />
            </label>
          </div>
          <label className="block space-y-2 text-sm font-medium">
            <span>Description</span>
            <Textarea name="description" required maxLength={5000} rows={4} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>Category</span>
              <select
                name="category"
                defaultValue="general"
                className="h-9 w-full border bg-background px-3 text-sm"
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category === "hvac" ? "HVAC" : category[0].toUpperCase() + category.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ErrorMessage error={error} />
          <Button type="submit">
            <Plus size={16} />
            {busy ? "Creating…" : "Create request"}
          </Button>
        </fieldset>
      </form>
    </section>
  );
}

function RequestCard({
  request,
  canRespond,
  canResolve,
  canDelete,
  canAssign,
  canChangePriority,
  onPriorityChanged,
  technicians,
  onAssigned,
  onResponse,
  onResolved,
  onDeleted,
}: {
  request: MaintenanceRequest;
  canRespond: boolean;
  canResolve: boolean;
  canDelete: boolean;
  canAssign: boolean;
  canChangePriority: boolean;
  onPriorityChanged: (update: MaintenancePriorityUpdate) => void;
  technicians: Technician[];
  onAssigned: (assignment: MaintenanceAssignment) => void;
  onResponse: (id: string, response: MaintenanceResponse) => void;
  onResolved: (resolution: MaintenanceResolution) => void;
  onDeleted: (id: string) => void;
}) {
  const [busy, setBusy] = useState<"respond" | "resolve" | "delete" | null>(null);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy("respond");
    setError("");
    try {
      const response = await respondToRequest(request.id, String(data.get("message")));
      onResponse(request.id, response);
      form.reset();
      toast.success("Message sent.");
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(null);
    }
  }

  async function resolve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy("resolve");
    setError("");
    try {
      onResolved(await resolveRequest(request.id, String(data.get("resolutionNotes") ?? "")));
      toast.success("Request marked as resolved.");
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (
      !window.confirm(
        `Delete "${request.title}" and all its responses? This permanently removes the request from both dashboards.`,
      )
    )
      return;
    setBusy("delete");
    setError("");
    try {
      const deleted = await deleteResolvedRequest(request.id);
      onDeleted(deleted.id);
      toast.success("Resolved request deleted.");
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="min-w-0 space-y-4 rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="break-words text-lg font-semibold">{request.title}</h3>
          <p className="text-xs text-muted-foreground">
            From {request.requesterName} · Created {date(request.createdAt)}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${request.status === "open" ? "bg-muted" : "bg-primary/10 text-primary"}`}
        >
          {statusLabels[request.status]}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5 break-words">
          <MapPin size={14} className="shrink-0" />
          {request.location}
        </span>
        <span className="capitalize">
          {request.category === "hvac" ? "HVAC" : request.category}
        </span>
        <span className="capitalize">
          {request.priority ? `${request.priority} priority` : "Awaiting priority"}
        </span>
      </div>
      <p className="whitespace-pre-wrap break-words text-sm">{request.description}</p>
      {canChangePriority && (
        <div className="space-y-2 border-t pt-4">
          <h4 className="text-sm font-medium">Report priority</h4>
          <ReportPriority request={request} onChanged={onPriorityChanged} />
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        {request.technicianName
          ? `Technician: ${request.technicianName}`
          : "Awaiting administrator assignment"}
      </p>
      {canAssign && (
        <div className="border-t pt-4">
          <ReportAssignment request={request} technicians={technicians} onAssigned={onAssigned} />
        </div>
      )}
      {request.resolvedAt && (
        <div className="space-y-2 rounded-lg bg-primary/10 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <CheckCircle size={16} className="shrink-0" />
            Resolved {date(request.resolvedAt)}
          </p>
          {request.resolutionNotes && (
            <p className="whitespace-pre-wrap break-words text-sm">{request.resolutionNotes}</p>
          )}
        </div>
      )}
      <div className="space-y-3 border-t pt-4">
        <h4 className="flex items-center gap-2 text-sm font-medium">
          <MessageSquare size={16} />
          Report messages
        </h4>
        {request.responses.length ? (
          request.responses.map((response) => (
            <div key={response.id} className="space-y-2 rounded-lg bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{response.authorName}</span>{" "}
                <span className="rounded-full bg-background px-2 py-0.5 text-xs">
                  {response.authorId === request.requesterId ? "Resident" : "Technician"}
                </span>{" "}
                · {date(response.createdAt)}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{response.message}</p>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No messages yet.</p>
        )}
      </div>
      {(request.status === "resolved" ||
        request.status === "closed" ||
        request.status === "cancelled") && (
        <p className="border-t pt-4 text-sm text-muted-foreground">
          This report is {statusLabels[request.status].toLowerCase()}. Messages are read-only.
        </p>
      )}
      {canRespond && (
        <form onSubmit={submit} className="space-y-3 border-t pt-4">
          <label className="block space-y-2 text-sm font-medium">
            <span>Your message</span>
            <Textarea name="message" required maxLength={5000} rows={3} disabled={busy !== null} />
          </label>
          <Button type="submit" disabled={busy !== null}>
            <Send size={16} />
            {busy === "respond" ? "Sending…" : "Send message"}
          </Button>
        </form>
      )}
      {canResolve && (
        <form onSubmit={resolve} className="space-y-3 border-t pt-4">
          <label className="block space-y-2 text-sm font-medium">
            <span>Resolution notes (optional)</span>
            <Textarea
              name="resolutionNotes"
              placeholder="Describe the completed work."
              maxLength={5000}
              rows={3}
              disabled={busy !== null}
            />
          </label>
          <Button type="submit" disabled={busy !== null}>
            <CheckCircle size={16} />
            {busy === "resolve" ? "Resolving…" : "Mark as resolved"}
          </Button>
        </form>
      )}
      {canDelete && (
        <div className="border-t pt-4">
          <Button type="button" variant="destructive" onClick={remove} disabled={busy !== null}>
            <Trash2 size={16} />
            {busy === "delete" ? "Deleting…" : "Delete resolved request"}
          </Button>
        </div>
      )}
      <ErrorMessage error={error} />
    </article>
  );
}
