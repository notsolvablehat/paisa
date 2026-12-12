import type { ExtractTablesWithRelations } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "@/db/schema";

/**
 * Any Drizzle Postgres database with paisa's schema: node-postgres on the server, PGlite on the phone.
 * Core code takes one of these instead of importing the server's pool, so it runs in both places.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema, ExtractTablesWithRelations<typeof schema>>;

/** Read-only handle that a transaction or the database both satisfy. */
export type Q = Pick<Db, "select">;

/** The user id every row gets when the app keeps data on the phone (there is no login there). */
export const LOCAL_USER_ID = "local";
