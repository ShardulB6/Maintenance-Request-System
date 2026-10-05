import { createFileRoute } from "@tanstack/react-router";
import AuthPage from "@/components/auth-page";

export const Route = createFileRoute("/admin-login")({
  component: () => <AuthPage role="admin" />,
});
