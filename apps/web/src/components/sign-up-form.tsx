import AuthForm from "./auth-form";
import type { PortalRole } from "@/lib/accounts";

export default function SignUpForm({
  onSwitchToSignIn,
  role = "user",
  onSubmitStart,
}: {
  onSwitchToSignIn: () => void;
  role?: PortalRole;
  onSubmitStart: () => void;
}) {
  return (
    <AuthForm
      mode="sign-up"
      role={role}
      onSwitch={onSwitchToSignIn}
      onSubmitStart={onSubmitStart}
    />
  );
}
