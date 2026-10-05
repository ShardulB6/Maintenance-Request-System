import { redirect } from "@tanstack/react-router";

import { accountDestination, getAccount } from "./accounts";
import { authClient } from "./auth-client";

export async function redirectIfAuthenticated() {
  const session = await authClient.getSession();
  if (session.data) {
    throw redirect({ to: accountDestination(await getAccount()), replace: true });
  }
}
