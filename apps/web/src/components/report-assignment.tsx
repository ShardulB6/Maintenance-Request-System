import { Button } from "@Maintenance-Request-System/ui/components/button";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import {
  assignRequest,
  type MaintenanceAssignment,
  type MaintenanceRequest,
  type Technician,
} from "@/lib/maintenance-requests";

export function ReportAssignment({
  request,
  technicians,
  onAssigned,
  compact = false,
}: {
  compact?: boolean;
  request: MaintenanceRequest;
  technicians: Technician[];
  onAssigned: (assignment: MaintenanceAssignment) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      onAssigned(await assignRequest(request.id, String(data.get("technicianId"))));
      toast.success("Technician assigned to the report.");
    } catch (cause) {
      setError(errorMessage(cause, "Unable to assign. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={assign}
      className={compact ? "flex min-w-48 flex-wrap items-center gap-2" : "space-y-3"}
    >
      <label
        className={
          compact
            ? "block w-full min-w-0 text-sm font-medium"
            : "block space-y-2 text-sm font-medium"
        }
      >
        <span className={compact ? "sr-only" : undefined}>
          {request.assignedToId ? "Reassign technician" : "Assign technician"}
        </span>
        <select
          key={request.assignedToId ?? "unassigned"}
          name="technicianId"
          defaultValue={request.assignedToId ?? ""}
          required
          disabled={busy || !technicians.length}
          className={
            compact
              ? "h-8 w-full min-w-0 max-w-60 border bg-background px-2 text-xs"
              : "h-10 w-full min-w-0 rounded-lg border bg-background px-3 text-sm"
          }
        >
          <option value="" disabled>
            Choose a technician
          </option>
          {request.assignedToId &&
            !technicians.some((item) => item.id === request.assignedToId) && (
              <option value={request.assignedToId} disabled>
                {request.technicianName ?? "Current technician"} (unavailable)
              </option>
            )}
          {technicians.map((technician) => (
            <option key={technician.id} value={technician.id}>
              {technician.name} ({technician.email})
            </option>
          ))}
        </select>
      </label>
      {!technicians.length && (
        <p className="text-sm text-muted-foreground">
          No technicians available. Approve a technician account in Account approvals.
        </p>
      )}
      <Button
        type="submit"
        size={compact ? "sm" : "default"}
        disabled={busy || !technicians.length}
      >
        {busy ? "Assigning…" : request.assignedToId ? "Update assignment" : "Assign report"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
