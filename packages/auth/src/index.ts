import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@Maintenance-Request-System/db";
import {
  approvalStatuses,
  staffRoles,
  userRoles,
} from "@Maintenance-Request-System/db/auth-constants";
import * as schema from "@Maintenance-Request-System/db/schema/auth";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";

export type AuthConfig = {
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
  CORS_ORIGIN: string;
};

export function createAuth(env: AuthConfig, database: Database) {
  return betterAuth({
    database: drizzleAdapter(database, {
      provider: "sqlite",
      schema,
    }),
    trustedOrigins: [env.CORS_ORIGIN],
    emailAndPassword: { enabled: true },
    user: {
      additionalFields: {
        role: {
          type: [...userRoles],
          required: true,
          defaultValue: "user",
          input: false,
        },
        requestedRole: {
          type: [...staffRoles],
          required: false,
          input: true,
        },
        approvalStatus: {
          type: [...approvalStatuses],
          required: true,
          defaultValue: "pending",
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        update: {
          before: async (data) => {
            if ("requestedRole" in data) {
              throw new APIError("BAD_REQUEST", {
                message: "The requested role cannot be changed after registration",
              });
            }
          },
        },
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    advanced: {
      defaultCookieAttributes: {
        sameSite: "none",
        secure: true,
        httpOnly: true,
      },
    },
  });
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
