import { IdbFs, PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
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
  // Same storage as "idb://paisa" (IndexedDB "/pglite/paisa"), with the background save made safe.
  const client = await PGlite.create({ fs: keepSaving(new IdbFs("paisa")), relaxedDurability: true });
  await migrate(client);
  await client.query(
    `insert into "user" (id, name, email) values ($1, 'You', 'you@this-phone') on conflict (id) do nothing`,
    [LOCAL_USER_ID],
  );
  return drizzle(client, { schema, casing: "snake_case" }) as unknown as Db;
}

/**
 * With relaxedDurability, PGlite copies its files to IndexedDB in the background after each query and
 * doesn't wait for (or catch) that copy. When Postgres removes a file while the copy is listing them
 * (a temporary file, a recycled WAL segment), the copy fails with ENOENT ("ErrnoError 44"), uncaught.
 * It happened right after the database was first created. Here a failed copy simply runs again: it
 * lists the files afresh, so the next attempt goes through.
 */
function keepSaving(fs: IdbFs): IdbFs {
  const save = fs.syncToFs.bind(fs);
  fs.syncToFs = async (relaxed?: boolean) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await save(relaxed);
      } catch (err) {
        if (attempt >= 4) {
          // Nothing is lost from the running app; the next change saves everything again.
          console.warn("Couldn't save the phone's database this time; it saves again with the next change.", err);
          return;
        }
        await new Promise((r) => setTimeout(r, 40 * attempt));
      }
    }
  };
  return fs;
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

/**
 * Gives the phone's user their settings row and default categories (as the first overview would)
 * and returns the monthly budget in paise: 0 until one is set. Used by onboarding's budget step.
 */
export async function localMonthlyBudget(): Promise<number> {
  const db = await localDb();
  await provisionNewUser(db, LOCAL_USER_ID);
  const [row] = await db
    .select({ budget: schema.settings.monthlyBudget })
    .from(schema.settings)
    .where(eq(schema.settings.userId, LOCAL_USER_ID));
  return row?.budget ?? 0;
}
