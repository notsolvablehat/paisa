import "server-only";
import { db } from "@/db";
import { provisionNewUser as provision } from "@/core/provision";

/** Give a brand-new account its settings row and default categories. Idempotent. */
export async function provisionNewUser(userId: string) {
  await provision(db, userId);
}
