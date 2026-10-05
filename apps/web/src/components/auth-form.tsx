import { Button } from "@Maintenance-Request-System/ui/components/button";
import { Input } from "@Maintenance-Request-System/ui/components/input";
import { Label } from "@Maintenance-Request-System/ui/components/label";
import { useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { accountDestination, getAccount, type PortalRole } from "@/lib/accounts";
import { authClient } from "@/lib/auth-client";

export default function AuthForm({
  mode,
  role,
  onSwitch,
  onSubmitStart,
}: {
  mode: "sign-in" | "sign-up";
  role: PortalRole;
  onSwitch: () => void;
  onSubmitStart: () => void;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const signingUp = mode === "sign-up";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = z
      .object({
        email: z.email("Enter a valid email address"),
        password: z
          .string()
          .min(8, "Use at least 8 characters")
          .max(128, "Use no more than 128 characters"),
      })
      .safeParse({ email: String(values.get("email")).trim(), password: values.get("password") });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your details");
      return;
    }
    const name = String(values.get("name") ?? "").trim();
    if (signingUp && name.length < 2) {
      setError("Enter your full name (at least 2 characters)");
      return;
    }
    if (signingUp && values.get("confirmPassword") !== parsed.data.password) {
      setError("Passwords do not match");
      return;
    }
    onSubmitStart();
    setBusy(true);
    setError("");
    try {
      const result = signingUp
        ? await authClient.signUp.email({
            ...parsed.data,
            name,
            ...(role !== "user" ? { requestedRole: role } : {}),
          })
        : await authClient.signIn.email(parsed.data);
      if (result.error) throw new Error(result.error.message ?? "Unable to sign in");
      const account = await getAccount();
      if (
        role !== "user" &&
        account.role !== role &&
        !(account.role === "user" && account.requestedRole === role)
      ) {
        await authClient.signOut();
        throw new Error(
          `This account does not have ${role === "admin" ? "admin" : "technician"} access. Use the sign-in page for your account.`,
        );
      }
      await navigate({ to: accountDestination(account) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {signingUp && (
        <div className="space-y-2">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Your full name"
            required
            minLength={2}
            disabled={busy}
          />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          disabled={busy}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={signingUp ? "new-password" : "current-password"}
            className="pr-12"
            placeholder={signingUp ? "At least 8 characters" : "Enter your password"}
            required
            minLength={8}
            maxLength={128}
            disabled={busy}
          />
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground focus-visible:outline-2"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      {signingUp && (
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            disabled={busy}
          />
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy && <LoaderCircle className="animate-spin" size={16} />}
        {busy
          ? "Please wait…"
          : signingUp
            ? role === "user"
              ? "Create account"
              : "Create account & request access"
            : "Sign in"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {signingUp ? "Already have an account? " : "New here? "}
        <button
          type="button"
          disabled={busy}
          onClick={onSwitch}
          className="font-medium text-foreground underline underline-offset-4"
        >
          {signingUp ? "Sign in" : "Create an account"}
        </button>
      </p>
    </form>
  );
}
