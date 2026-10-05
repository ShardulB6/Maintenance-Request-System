import { createFileRoute } from "@tanstack/react-router";
import AuthPage from "@/components/auth-page";
import { redirectIfAuthenticated } from "@/lib/auth-navigation";

export const Route = createFileRoute("/login")({
  beforeLoad: redirectIfAuthenticated,
  component: RouteComponent,
});

function RouteComponent() {
  return <AuthPage role="user" />;
}
