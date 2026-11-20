import {
  approvalStatuses,
  staffRoles,
  userRoles,
} from "@Maintenance-Request-System/db/auth-constants";
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

import { ENV } from "../env.public";

export const authClient = createAuthClient({
  baseURL: ENV.VITE_SERVER_URL,
  plugins: [
    inferAdditionalFields({
      user: {
        role: {
          type: [...userRoles],
          required: true,
          defaultValue: "user",
          input: false,
        },
        requestedRole: { type: [...staffRoles], required: false },
        approvalStatus: {
          type: [...approvalStatuses],
          required: true,
          defaultValue: "pending",
          input: false,
        },
      },
    }),
  ],
});
