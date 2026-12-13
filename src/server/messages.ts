"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { getOwner } from "./owner";

/** Marks a contact message read or unread. Owner only (OWNER_EMAILS). */
export async function setMessageRead(id: string, read: boolean) {
  if (!(await getOwner())) throw new Error("Not allowed");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Bad id");
  await db
    .update(schema.contactMessage)
    .set({ readAt: read ? new Date() : null })
    .where(eq(schema.contactMessage.id, id));
  revalidatePath("/messages");
}
