import { AuthCard, AuthShell } from "../auth-shell";
import { ForgotPasswordForm } from "../auth-forms";

export const metadata = {
  title: "Forgot password",
  description: "Get a link to choose a new paisa password.",
  alternates: { canonical: "/forgot-password" },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell floats={null}>
      <AuthCard title="Forgot your password?" subtitle="Enter your email and we'll send a link to choose a new one.">
        <ForgotPasswordForm />
      </AuthCard>
    </AuthShell>
  );
}
