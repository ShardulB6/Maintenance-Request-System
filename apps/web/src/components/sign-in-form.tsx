import AuthForm from "./auth-form";
import type { PortalRole } from "@/lib/accounts";

export default function SignInForm({
  onSwitchToSignUp,
  role = "user",
  onSubmitStart,
}: {
  onSwitchToSignUp: () => void;
  role?: PortalRole;
  onSubmitStart: () => void;
}) {
  return (
    <AuthForm
      mode="sign-in"
      role={role}
      onSwitch={onSwitchToSignUp}
      onSubmitStart={onSubmitStart}
    />
  );
}
