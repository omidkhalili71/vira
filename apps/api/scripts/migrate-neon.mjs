import { Pool } from "@neondatabase/serverless";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const apply = process.argv.includes("--apply");
const url = process.env.DATABASE_URL.replace("-pooler", "");
const pool = new Pool({ connectionString: url });
const db = await pool.connect();

try {
  console.log("Host:", new URL(url).host);
  const { rows: [t] } = await db.query(`SELECT to_regclass('_prisma_migrations') AS name`);
  const done = t.name
    ? (await db.query(`SELECT migration_name FROM _prisma_migrations
        WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`)).rows.map(r => r.migration_name)
    : [];

  const dir = "prisma/migrations";
  const pending = readdirSync(dir)
    .filter(n => existsSync(`${dir}/${n}/migration.sql`) && !done.includes(n))
    .sort();
  console.log("Pending:", pending);

  if (apply) {
    await db.query(`CREATE TABLE IF NOT EXISTS _prisma_migrations (
      id varchar(36) PRIMARY KEY, checksum varchar(64) NOT NULL,
      finished_at timestamptz, migration_name varchar(255) NOT NULL,
      logs text, rolled_back_at timestamptz,
      started_at timestamptz NOT NULL DEFAULT now(),
      applied_steps_count integer NOT NULL DEFAULT 0)`);

    for (const name of pending) {
      const sql = readFileSync(`${dir}/${name}/migration.sql`);
      const checksum = createHash("sha256").update(sql).digest("hex");
      try {
        await db.query("BEGIN");
        await db.query(sql.toString("utf8"));
        await db.query(`INSERT INTO _prisma_migrations
          (id, checksum, migration_name, finished_at, applied_steps_count)
          VALUES ($1, $2, $3, now(), 1)`, [randomUUID(), checksum, name]);
        await db.query("COMMIT");
        console.log("Applied:", name);
      } catch (e) {
        await db.query("ROLLBACK");
        throw e;
      }
    }
  }
} finally {
  db.release();
  await pool.end();
}