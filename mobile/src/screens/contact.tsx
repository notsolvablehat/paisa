import { ContactForm } from "@/components/contact/contact-form";
import { api, OFFLINE } from "../data/remote";
import { useApp } from "../state";
import { Note } from "./shell";
import { NativeScreen, ScreenTitle } from "./ui";

/** Settings › Contact: the website's contact form, sent to the paisa server (with the token, if signed in). */
export function ContactScreen() {
  const user = useApp((s) => (s.token ? s.user : null));
  const local = useApp((s) => s.mode === "local");
  return (
    <NativeScreen back={-1}>
      <ScreenTitle title="Contact" subtitle="Questions, ideas or something broken? Every message is read, and answered by email." />
      {/* The one thing in phone mode that leaves the phone: say so before anything is typed. */}
      <div className="mb-5">
        <Note>
          {local
            ? "This message leaves your phone: your name, email and message are sent to paisa's server, so it needs internet. Nothing else from the app goes with it; your spends stay on this phone."
            : "Your name, email and message are sent to paisa's server, so this needs internet."}
        </Note>
      </div>
      <div className="pb-8">
        <ContactForm
          source="app"
          defaults={user ? { name: user.name, email: user.email } : undefined}
          send={async (body) => {
            try {
              const res = await api("/api/contact", { method: "POST", body: JSON.stringify(body) });
              if (res.ok) return null;
              const json = (await res.json().catch(() => null)) as { error?: string } | null;
              return json?.error ?? "Couldn't send it. Try again in a moment.";
            } catch (err) {
              return (err as Error)?.message || OFFLINE;
            }
          }}
        />
      </div>
    </NativeScreen>
  );
}
