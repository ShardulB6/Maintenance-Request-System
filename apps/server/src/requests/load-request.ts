import type { Database } from "@Maintenance-Request-System/db";
import {
  maintenanceRequest,
  maintenanceRequestIdSchema,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { eq } from "drizzle-orm";

import { ensureRequestExists } from "./permissions";

export async function loadRequest(database: Database, requestId: string) {
  const id = maintenanceRequestIdSchema.parse(requestId);
  const [request] = await database
    .select()
    .from(maintenanceRequest)
    .where(eq(maintenanceRequest.id, id));
  return ensureRequestExists(request);
}
