import { Suspense } from "react";
import { AuthCard, AuthShell } from "../auth-shell";
import { ResetPasswordForm } from "../auth-forms";

export const metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthShell floats={null}>
      <AuthCard title="Choose a new password" subtitle="At least 10 characters. You'll be signed out everywhere else.">
        <Suspense fallback={null}>
          <ResetPasswordForm />
        </Suspense>
      </AuthCard>
    </AuthShell>
  );
}
