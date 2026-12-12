import { useState } from "react";
import { useNavigate } from "react-router";
import { queueWelcome } from "@/components/dashboard/welcome-modals";
import { APP_HOME } from "@/lib/site";
import { localDb } from "../db/local";
import { useApp } from "../state";
import { Choice, Note, Screen } from "./shell";

/** First launch: choose where the data lives. Phone mode then asks whether to bring an existing account. */
export function WelcomeScreen() {
  const navigate = useNavigate();
  const update = useApp((s) => s.update);
  const [step, setStep] = useState<"where" | "phone">("where");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startFresh = async () => {
    setBusy(true);
    setError(null);
    try {
      await localDb(); // creates the phone's database before the first screen needs it
      await update({ mode: "local", pending: null, token: null, user: null });
      queueWelcome();
      void navigate(APP_HOME, { replace: true });
    } catch (err) {
      console.error(err);
      setError("Couldn't set up storage on this phone. Close the app and try again.");
      setBusy(false);
    }
  };

  if (step === "phone") {
    return (
      <Screen
        title="Bring your account?"
        subtitle="If you already use paisa on the website, copy everything onto this phone. Or start with a clean slate."
      >
        <div className="grid gap-3">
          <Choice
            icon="ri-download-cloud-2-line"
            title="Yes, copy my account here"
            onClick={async () => {
              await update({ pending: "import" });
              void navigate("/sign-in");
            }}
          >
            Sign in once. Your spends, income, reminders and goals are copied onto this phone.
          </Choice>
          <Choice icon="ri-seedling-line" title="No, start fresh" onClick={startFresh} disabled={busy}>
            Begin with the default categories and set your own budget.
          </Choice>
          {error && <Note tone="warn">{error}</Note>}
          <button type="button" onClick={() => setStep("where")} className="mt-1 text-sm text-(--p-fg3)">
            Back
          </button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      title="Where should paisa keep your data?"
      subtitle="You can change this later from Storage & backup in the menu."
    >
      <div className="grid gap-3">
        <Choice icon="ri-smartphone-line" title="On this phone" onClick={() => setStep("phone")}>
          Works offline and nothing leaves your phone. Uninstalling the app deletes it, so export a backup now and then.
        </Choice>
        <Choice
          icon="ri-cloud-line"
          title="On paisa's servers"
          onClick={async () => {
            await update({ pending: null });
            void navigate("/sign-in");
          }}
        >
          Sign in or create an account. The same data shows on the website too.
        </Choice>
      </div>
    </Screen>
  );
}
