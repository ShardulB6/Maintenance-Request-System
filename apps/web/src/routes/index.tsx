import { createFileRoute } from "@tanstack/react-router";
import AuthPage from "@/components/auth-page";

export const Route = createFileRoute("/")({
  component: HomeComponent,
});

function HomeComponent() {
  return <AuthPage role="user" />;
}
