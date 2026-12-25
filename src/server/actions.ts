"use server";

import type { MutationInput } from "@/core/mutations";
import { serveMutation, serveUndo } from "./serve";

/*
 * The website's writes. Each one runs the shared core mutation (src/core/mutations.ts) for the signed-in
 * user; the app calls the same mutations through /api/m/[action] or on the phone's own database.
 */

export type { ActionResult } from "@/core/mutations";

export async function addSpend(input: MutationInput<"addSpend">) {
  return serveMutation("addSpend", input);
}
export async function addSplitSpend(input: MutationInput<"addSplitSpend">) {
  return serveMutation("addSplitSpend", input);
}
export async function updateSpend(input: MutationInput<"updateSpend">) {
  return serveMutation("updateSpend", input);
}
export async function deleteSpend(input: MutationInput<"deleteSpend">) {
  return serveMutation("deleteSpend", input);
}
export async function addIncome(input: MutationInput<"addIncome">) {
  return serveMutation("addIncome", input);
}
export async function updateIncome(input: MutationInput<"updateIncome">) {
  return serveMutation("updateIncome", input);
}
export async function deleteIncome(input: MutationInput<"deleteIncome">) {
  return serveMutation("deleteIncome", input);
}
export async function createGoal(input: MutationInput<"createGoal">) {
  return serveMutation("createGoal", input);
}
export async function contributeToGoal(input: MutationInput<"contributeToGoal">) {
  return serveMutation("contributeToGoal", input);
}
export async function setGoalPaused(input: MutationInput<"setGoalPaused">) {
  return serveMutation("setGoalPaused", input);
}
export async function deleteGoal(input: MutationInput<"deleteGoal">) {
  return serveMutation("deleteGoal", input);
}
export async function addBill(input: MutationInput<"addBill">) {
  return serveMutation("addBill", input);
}
export async function setBillPaid(input: MutationInput<"setBillPaid">) {
  return serveMutation("setBillPaid", input);
}
export async function updateBill(input: MutationInput<"updateBill">) {
  return serveMutation("updateBill", input);
}
export async function deleteBill(input: MutationInput<"deleteBill">) {
  return serveMutation("deleteBill", input);
}
export async function updateBudget(input: MutationInput<"updateBudget">) {
  return serveMutation("updateBudget", input);
}
export async function updateCategoryBudget(input: MutationInput<"updateCategoryBudget">) {
  return serveMutation("updateCategoryBudget", input);
}
export async function createCategory(input: MutationInput<"createCategory">) {
  return serveMutation("createCategory", input);
}
export async function setBalance(input: MutationInput<"setBalance">) {
  return serveMutation("setBalance", input);
}

export async function undo(input: { token: string }) {
  return serveUndo(input);
}
