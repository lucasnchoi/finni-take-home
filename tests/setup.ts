import { sql } from "drizzle-orm";
import { afterAll, beforeEach } from "vitest";
import { db, pool } from "@/db";

beforeEach(async () => {
  await db.execute(sql`truncate table patient_status_events, patients`);
});

afterAll(async () => {
  await pool.end();
});
