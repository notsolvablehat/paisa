"use client";

import { useState } from "react";
import { Button } from "@/components/arc/button/button";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Input } from "@/components/arc/input/input";
import { useAction } from "@/hooks/use-dashboard";
import { formatINR } from "@/lib/money";
import type { Goal } from "@/lib/types";
import { deleteGoal } from "@/server/actions";

/** Quick answers; the user can pick one, type their own, both, or neither. */
const REASONS = [
  "Bought it",
  "Changed my mind",
  "Can't afford it now",
  "Saving for something else",
] as const;
/** The stored reason is "<quick answer>: <details>", capped at 200 characters on the server. */
const DETAILS_MAX = 160;

export function DeleteGoalDialog({
  goal,
  onClose,
}: {
  goal: Goal | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={goal != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={goal ? `Delete “${goal.name}”?` : "Delete goal?"}
        description="It leaves your wishlist and stops counting in safe to spend. You can undo for a few seconds."
      >
        {goal && <DeleteGoalForm key={goal.id} goal={goal} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function DeleteGoalForm({ goal, onDone }: { goal: Goal; onDone: () => void }) {
  const [preset, setPreset] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const remove = useAction(deleteGoal, { success: "Goal deleted" });
  const reason = [preset, details.trim()].filter(Boolean).join(": ");

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        remove.mutate(
          { goalId: goal.id, reason: reason || undefined },
          { onSuccess: onDone },
        );
      }}
    >
      {goal.assigned > 0 && (
        <p className="text-[13px] leading-normal text-(--p-fg2)">
          <span className="font-medium text-(--p-ink)">
            {formatINR(goal.assigned)}
          </span>{" "}
          set aside for this goal goes back to your free balance.
        </p>
      )}
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">
          Why are you deleting it?{" "}
          <span className="font-normal text-(--p-fg3)">Optional</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {REASONS.map((r) => {
            const on = preset === r;
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => setPreset(on ? null : r)}
                className={
                  on
                    ? "rounded-full border border-(--p-primary) bg-(--p-primary) px-3 py-1.5 text-[13px] text-(--p-onPrimary) transition-colors"
                    : "rounded-full border border-(--p-line) px-3 py-1.5 text-[13px] text-(--p-fg2) transition-colors hover:border-(--p-lineStrong) hover:text-(--p-ink)"
                }
              >
                {r}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Input
        label="Anything else?"
        placeholder="Optional"
        value={details}
        maxLength={DETAILS_MAX}
        onChange={(e) => setDetails(e.target.value)}
      />
      <div className="mt-1 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" loading={remove.isPending}>
          Delete goal
        </Button>
      </div>
    </form>
  );
}
