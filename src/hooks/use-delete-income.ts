"use client";

import { deleteIncome } from "@/server/actions";
import { useAction } from "./use-dashboard";

/** Delete an income entry; the toast's Undo (5 s) puts the exact row back. */
export function useDeleteIncome() {
  const del = useAction(deleteIncome, {
    success: (row) => ({
      title: "Income deleted",
      description:
        row.source === "Loan"
          ? "Its repayment reminders stay. Delete them under Reminders if you need to."
          : undefined,
    }),
  });
  return (id: string) => del.mutate({ id });
}
