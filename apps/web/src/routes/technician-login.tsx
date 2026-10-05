import { createFileRoute } from "@tanstack/react-router";
import AuthPage from "@/components/auth-page";
import { redirectIfAuthenticated } from "@/lib/auth-navigation";

export const Route = createFileRoute("/technician-login")({
  beforeLoad: redirectIfAuthenticated,
  component: () => <AuthPage role="technician" />,
});
