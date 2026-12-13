"use client";

import { ContactForm } from "@/components/contact/contact-form";
import { authClient } from "@/lib/auth-client";

/** The website's contact form: filled in with the signed-in person's name and email, if any. */
export function WebContactForm() {
  const { data: session, isPending } = authClient.useSession();
  if (isPending) return null;
  return (
    <ContactForm
      source="website"
      defaults={session ? { name: session.user.name, email: session.user.email } : undefined}
      send={async (body) => {
        try {
          const res = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (res.ok) return null;
          const json = (await res.json().catch(() => null)) as { error?: string } | null;
          return json?.error ?? "Couldn't send it. Try again in a moment.";
        } catch {
          return "Couldn't reach paisa. Check your connection and try again.";
        }
      }}
    />
  );
}
