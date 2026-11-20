import { describe, expect, it } from "vite-plus/test";

import { ensureCanMessageRequest } from "./ensure-functions";

const resident = { id: "resident", role: "user" as const };
const technician = { id: "technician", role: "technician" as const };
const report = {
  requesterId: resident.id,
  assignedToId: technician.id,
  status: "in_progress" as const,
};

describe("report message permissions", () => {
  it.each(["open", "in_progress"] as const)(
    "allows the report owner to follow up on a %s report",
    (status) => {
      const request = { ...report, status };
      expect(ensureCanMessageRequest(resident, request)).toBe(request);
    },
  );

  it.each(["resolved", "closed", "cancelled"] as const)(
    "makes a %s report read-only for its owner",
    (status) => {
      expect(() => ensureCanMessageRequest(resident, { ...report, status })).toThrow(
        "Messages are read-only once a report is resolved, closed, or cancelled.",
      );
    },
  );

  it("allows the owner to message before a technician is assigned", () => {
    const request = { ...report, status: "open" as const, assignedToId: null };
    expect(ensureCanMessageRequest(resident, request)).toBe(request);
  });

  it("rejects another resident even when the report ID is known", () => {
    expect(() => ensureCanMessageRequest({ ...resident, id: "other-resident" }, report)).toThrow(
      "You cannot access this maintenance request.",
    );
  });

  it("allows the assigned technician to reply to active work", () => {
    expect(ensureCanMessageRequest(technician, report)).toBe(report);
  });

  it("rejects a technician after reassignment", () => {
    expect(() =>
      ensureCanMessageRequest(technician, { ...report, assignedToId: "replacement" }),
    ).toThrow("You cannot access this maintenance request.");
  });

  it("keeps technician messaging restricted to in-progress work", () => {
    expect(() => ensureCanMessageRequest(technician, { ...report, status: "resolved" })).toThrow(
      "Technicians can only message in-progress reports.",
    );
  });

  it("keeps administrators read-only in the conversation", () => {
    expect(() => ensureCanMessageRequest({ id: "admin", role: "admin" }, report)).toThrow(
      "Insufficient permissions.",
    );
  });
});
