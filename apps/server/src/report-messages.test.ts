import { describe, expect, it } from "vite-plus/test";

import { ensureCanMessageRequest } from "./requests/permissions";

const resident = { id: "resident", role: "user" as const };
const technician = { id: "technician", role: "technician" as const };
const existingRequest = {
  requesterId: resident.id,
  assignedToId: technician.id,
  status: "in_progress" as const,
};

describe("report message permissions", () => {
  it.each(["open", "in_progress"] as const)(
    "allows the report owner to follow up on a %s report",
    (status) => {
      const request = { ...existingRequest, status };
      expect(ensureCanMessageRequest(resident, request)).toBe(request);
    },
  );

  it.each(["resolved", "closed", "cancelled"] as const)(
    "makes a %s report read-only for its owner",
    (status) => {
      expect(() => ensureCanMessageRequest(resident, { ...existingRequest, status })).toThrow(
        "Messages are read-only once a report is resolved, closed, or cancelled.",
      );
    },
  );

  it("allows the owner to message before a technician is assigned", () => {
    const request = { ...existingRequest, status: "open" as const, assignedToId: null };
    expect(ensureCanMessageRequest(resident, request)).toBe(request);
  });

  it("rejects another resident even when the report ID is known", () => {
    expect(() =>
      ensureCanMessageRequest({ ...resident, id: "other-resident" }, existingRequest),
    ).toThrow("You cannot access this maintenance request.");
  });

  it("allows the assigned technician to reply to active work", () => {
    expect(ensureCanMessageRequest(technician, existingRequest)).toBe(existingRequest);
  });

  it("rejects a technician after reassignment", () => {
    expect(() =>
      ensureCanMessageRequest(technician, { ...existingRequest, assignedToId: "replacement" }),
    ).toThrow("You cannot access this maintenance request.");
  });

  it("keeps technician messaging restricted to in-progress work", () => {
    expect(() =>
      ensureCanMessageRequest(technician, { ...existingRequest, status: "resolved" }),
    ).toThrow("Technicians can only message in-progress reports.");
  });

  it("keeps administrators read-only in the conversation", () => {
    expect(() => ensureCanMessageRequest({ id: "admin", role: "admin" }, existingRequest)).toThrow(
      "Insufficient permissions.",
    );
  });
});
