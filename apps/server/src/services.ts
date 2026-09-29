import { createAuth as createConfiguredAuth } from "@Maintenance-Request-System/auth";
import { type Database, createDb } from "@Maintenance-Request-System/db";

import { ENV } from "./env.server";

export function getDb(): Database {
  return createDb(ENV);
}
export async function createAuth(database?: Database) {
  return createConfiguredAuth(ENV, database ?? (await getDb()));
}
