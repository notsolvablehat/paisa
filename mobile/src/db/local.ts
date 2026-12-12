import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import type { Db } from "@/core/db";
import { LOCAL_USER_ID } from "@/core/db";
import { provisionNewUser } from "@/core/provision";
import { importData } from "@/core/transfer";
import journal from "../../../drizzle/meta/_journal.json";

/**
 * Phone mode's database: Postgres (PGlite) running inside the app, stored in the app's private
 * IndexedDB. It runs the website's own migrations, so the shared core queries work unchanged.
 */

/** The SQL of every migration, bundled into the app at build time. */
const files = import.meta.glob("../../../drizzle/*.sql", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;

let opening: Promise<Db> | null = null;

/** Opens the database once, migrates it, and makes sure the phone's single user row exists. */
export function localDb(): Promise<Db> {
  opening ??= open().catch((err) => {
    opening = null;
    throw err;
  });
  return opening;
}

async function open(): Promise<Db> {
  const client = await PGlite.create("idb://paisa", { relaxedDurability: true });
  await migrate(client);
  await client.query(
    `insert into "user" (id, name, email) values ($1, 'You', 'you@this-phone') on conflict (id) do nothing`,
    [LOCAL_USER_ID],
  );
  return drizzle(client, { schema, casing: "snake_case" }) as unknown as Db;
}

async function migrate(client: PGlite) {
  await client.exec(`create table if not exists __paisa_migrations (tag text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await client.query<{ tag: string }>(`select tag from __paisa_migrations`)).rows.map((r) => r.tag));
  for (const { tag } of journal.entries) {
    if (done.has(tag)) continue;
    const sql = files[`../../../drizzle/${tag}.sql`];
    if (sql == null) throw new Error(`Migration ${tag} is missing from the app bundle`);
    await client.transaction(async (tx) => {
      for (const statement of sql.split("--> statement-breakpoint")) {
        if (statement.trim()) await tx.exec(statement);
      }
      await tx.query(`insert into __paisa_migrations (tag) values ($1)`, [tag]);
    });
  }
}

/** Wipes the phone's data and starts it over with default categories, like a new account. */
export async function clearLocalData() {
  const db = await localDb();
  await importData(
    db,
    LOCAL_USER_ID,
    {
      format: "paisa-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: { settings: null, categories: [], bills: [], goals: [], goalContributions: [], transactions: [], incomes: [] },
    },
    { replace: true },
  );
  await provisionNewUser(db, LOCAL_USER_ID);
}
