import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

import { ENV } from "../env.public";

export const authClient = createAuthClient({
  baseURL: ENV.VITE_SERVER_URL,
  plugins: [
    inferAdditionalFields({
      user: {
        role: {
          type: ["user", "technician", "admin"],
          required: true,
          defaultValue: "user",
          input: false,
        },
        requestedRole: { type: ["technician", "admin"], required: false },
        approvalStatus: {
          type: ["pending", "approved", "rejected"],
          required: true,
          defaultValue: "pending",
          input: false,
        },
      },
    }),
  ],
});
