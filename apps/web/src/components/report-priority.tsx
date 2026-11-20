import { Button } from "@Maintenance-Request-System/ui/components/button";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import {
  changeRequestPriority,
  priorities,
  priorityLabels,
  type MaintenancePriorityUpdate,
  type MaintenanceRequest,
  type RequestPriority,
} from "@/lib/maintenance-requests";

import { NativeSelect } from "./native-select";

export function ReportPriority({
  request,
  onChanged,
}: {
  request: MaintenanceRequest;
  onChanged: (update: MaintenancePriorityUpdate) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("priority"));
    setBusy(true);
    setError("");
    try {
      onChanged(await changeRequestPriority(request.id, value ? (value as RequestPriority) : null));
      toast.success(value ? "Report priority updated." : "Report priority cleared.");
    } catch (cause) {
      setError(errorMessage(cause, "Unable to update priority. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex min-w-40 flex-wrap items-center gap-2">
      <label className="block w-full text-sm font-medium">
        <span className="sr-only">Priority for {request.title}</span>
        <NativeSelect
          compact
          key={request.priority ?? "none"}
          name="priority"
          defaultValue={request.priority ?? ""}
          disabled={busy}
          className="w-full max-w-60"
        >
          <option value="">No priority</option>
          {priorities.map((priority) => (
            <option key={priority} value={priority}>
              {priorityLabels[priority]}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={busy}>
        {busy ? "Saving…" : "Save priority"}
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
