import { existsSync, readFileSync, readdirSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { URL } from "node:url";
import type { Database } from "@Maintenance-Request-System/db";
import { drizzle, type AsyncRemoteCallback } from "drizzle-orm/sqlite-proxy";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { createMaintenanceRequestRoutes } from "./routes";

const migrations = new URL("../../../../packages/db/src/migrations/", import.meta.url);
const migrationNames = readdirSync(migrations)
  .filter(
    (name) => /^\d{14}_/.test(name) && existsSync(new URL(`${name}/migration.sql`, migrations)),
  )
  .sort();
const latestMigration = migrationNames.at(-1);
if (!latestMigration) throw new Error("No database migrations found");
const migrationSql = (name: string) =>
  readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8");
const origin = "http://localhost:3001";
const newRequest = {
  title: "Leaking tap",
  description: "The kitchen tap drips.",
  location: "Unit 204",
  category: "plumbing",
};

let sqlite: DatabaseSync;
let database: Database;
let actorId = "resident";

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  for (const name of migrationNames.filter((name) => name < latestMigration)) {
    sqlite.exec(migrationSql(name));
  }
  for (const [id, role] of [
    ["resident", "user"],
    ["admin", "admin"],
    ["technician", "technician"],
    ["other-technician", "technician"],
    ["pending-staff", "user"],
  ]) {
    sqlite
      .prepare("INSERT INTO user (id, name, email, role) VALUES (?, ?, ?, ?)")
      .run(id!, id!, `${id}@example.com`, role!);
  }
  sqlite.exec("UPDATE user SET requested_role='technician' WHERE id='pending-staff'");
  sqlite.exec(`
    INSERT INTO maintenance_requests
      (id, title, description, location, category, priority, status, requester_id, assigned_to_id)
    VALUES ('existing', 'Existing report', 'Details', 'Unit 204', 'general', 'high', 'in_progress', 'resident', 'technician');
    INSERT INTO maintenance_responses (id, request_id, technician_id, message)
    VALUES ('reply', 'existing', 'technician', 'Existing reply');
  `);
  // D1 migrations run inside transactions with foreign keys always enabled.
  sqlite.exec(`BEGIN; ${migrationSql(latestMigration)} COMMIT;`);
  const execute: AsyncRemoteCallback = async (sql, params, method) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(true);
    if (method === "run") {
      statement.run(...(params as SQLInputValue[]));
      return { rows: [] };
    }
    return { rows: statement.all(...(params as SQLInputValue[])) as unknown as unknown[][] };
  };
  database = drizzle(execute, async (queries) => {
    sqlite.exec("BEGIN");
    try {
      const results = [];
      for (const { sql, params, method } of queries) {
        results.push(await execute(sql, params, method));
      }
      sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  }) as unknown as Database;
  actorId = "resident";
});

afterEach(() => sqlite.close());

function app() {
  return createMaintenanceRequestRoutes({
    getDb: () => database,
    createAuth: async () =>
      ({ api: { getSession: async () => ({ user: { id: actorId } }) } }) as unknown as Awaited<
        ReturnType<Parameters<typeof createMaintenanceRequestRoutes>[0]["createAuth"]>
      >,
    origin,
  });
}

async function responseBody(response: Response) {
  return (await response.json()) as {
    request: { id: string; priority: string | null };
    requests: { id: string; priority: string | null }[];
  };
}

async function post(path: string, body: unknown) {
  return app().request(path, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("maintenance request routes and migrations", () => {
  it("preserves existing priorities, replies, indexes and foreign keys during migration", () => {
    expect(
      sqlite.prepare("SELECT priority FROM maintenance_requests WHERE id='existing'").get(),
    ).toEqual({ priority: "high" });
    expect(
      sqlite.prepare("SELECT message FROM maintenance_responses WHERE id='reply'").get(),
    ).toEqual({ message: "Existing reply" });
    expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(sqlite.prepare("PRAGMA index_list('maintenance_requests')").all()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "maintenance_requests_requester_idx" }),
        expect.objectContaining({ name: "maintenance_requests_assigned_to_idx" }),
        expect.objectContaining({ name: "maintenance_requests_status_idx" }),
      ]),
    );
    sqlite.exec("DELETE FROM maintenance_requests WHERE id='existing'");
    expect(sqlite.prepare("SELECT * FROM maintenance_responses").all()).toEqual([]);
  });

  it("creates resident requests without a priority", async () => {
    const response = await post("/", newRequest);
    expect(response.status).toBe(201);
    expect((await responseBody(response)).request.priority).toBeNull();
  });

  it("rejects a priority supplied by a resident on creation", async () => {
    expect((await post("/", { ...newRequest, priority: "urgent" })).status).toBe(400);
  });

  it.each(["resident", "pending-staff", "other-technician"])(
    "blocks priority changes by %s, even with a known request ID",
    async (id) => {
      actorId = id;
      expect((await post("/existing/priority", { priority: "urgent" })).status).toBe(403);
      expect(
        sqlite.prepare("SELECT priority FROM maintenance_requests WHERE id='existing'").get(),
      ).toEqual({ priority: "high" });
    },
  );

  it.each(["admin", "technician"])("allows %s to set and clear priority", async (id) => {
    actorId = id;
    for (const priority of [null, "low", "normal", "high", "urgent"]) {
      const response = await post("/existing/priority", { priority });
      expect(response.status).toBe(200);
      expect((await responseBody(response)).request).toMatchObject({ id: "existing", priority });
    }
  });

  it("lets administrators prioritize requests before technician assignment", async () => {
    const created = (await responseBody(await post("/", newRequest))).request;
    actorId = "admin";
    expect((await post(`/${created.id}/priority`, { priority: "normal" })).status).toBe(200);
  });

  it.each([{}, { priority: "critical" }, { priority: 1 }, { priority: "low", status: "resolved" }])(
    "rejects an invalid priority update: %j",
    async (body) => {
      actorId = "admin";
      expect((await post("/existing/priority", body)).status).toBe(400);
    },
  );

  it("returns 404 for a missing request", async () => {
    actorId = "admin";
    expect((await post("/missing/priority", { priority: "low" })).status).toBe(404);
  });

  it("exposes unprioritized requests only within the existing role visibility", async () => {
    const created = (await responseBody(await post("/", newRequest))).request;
    actorId = "admin";
    let response = await app().request("/");
    expect((await responseBody(response)).requests).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: created.id, priority: null })]),
    );
    actorId = "technician";
    response = await app().request("/");
    expect((await responseBody(response)).requests.map((item: { id: string }) => item.id)).toEqual([
      "existing",
    ]);
    actorId = "admin";
    expect((await post(`/${created.id}/assign`, { technicianId: "technician" })).status).toBe(200);
    actorId = "technician";
    response = await app().request("/");
    expect((await responseBody(response)).requests).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: created.id, priority: null })]),
    );
  });
});

describe("request message inserts", () => {
  it.each(["resident", "technician"])("stores the author for replies from %s", async (id) => {
    actorId = id;
    const response = await post("/existing/responses", { message: "  A follow-up  " });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      response: {
        requestId: "existing",
        authorId: id,
        authorName: id,
        message: "A follow-up",
      },
    });
    expect(
      sqlite
        .prepare("SELECT technician_id, message FROM maintenance_responses WHERE id != 'reply'")
        .all(),
    ).toEqual([{ technician_id: id, message: "A follow-up" }]);
  });
});
