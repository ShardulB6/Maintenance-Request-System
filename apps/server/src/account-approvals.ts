import { HTTPException } from "hono/http-exception";

import { listPendingAccountApprovals, reviewAccountApproval } from "./administrator-functions";
import { createAuthenticatedRoutes, type Dependencies } from "./authenticated-routes";

export function createAccountRoutes(dependencies: Dependencies) {
  const app = createAuthenticatedRoutes(dependencies, {
    errorLogMessage: "Account approval request failed",
  });

  app.get("/account", (c) => {
    const account = c.get("currentUser");
    return c.json({
      account: {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
        requestedRole: account.requestedRole,
        approvalStatus: account.approvalStatus,
      },
    });
  });

  app.use("/admin/*", async (c, next) => {
    if (c.get("currentUser").role !== "admin") {
      throw new HTTPException(403, { message: "Only an existing admin can review accounts." });
    }
    await next();
  });

  app.get("/admin/account-approvals", async (c) => {
    const accounts = await listPendingAccountApprovals(c.get("database"), c.get("currentUser"));
    return c.json({ accounts });
  });

  app.post("/admin/account-approvals/:id", async (c) => {
    const account = await reviewAccountApproval(
      c.get("database"),
      c.get("currentUser"),
      c.req.param("id"),
      await c.req.json().catch(() => null),
    );
    return c.json({ account });
  });

  return app;
}
