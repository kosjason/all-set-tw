import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { unstable_splitSqlQuery } from "wrangler";
import { createTestD1, readMigrations } from "../helpers/d1";

const migration = readFileSync(
  new URL("../../migrations/0077_hncb_disable_schedule.sql", import.meta.url),
  "utf8",
);
const all = readMigrations();
const previous = all.slice(0, all.indexOf(migration));

it("disables the HNCB schedule and clears only its stale failure", async () => {
  const h = await createTestD1(undefined, previous);
  try {
    const db = h.binding;
    await db.batch([
      db.prepare(
        "UPDATE sync_jobs SET enabled = 1, last_status = 'failed', last_error = '華南登入頁沒有載入。', last_success_at = '2026-12-01T00:00:00.000Z' WHERE id = 'hncb:all'",
      ),
      db.prepare(
        "UPDATE sync_jobs SET enabled = 1, last_status = 'failed', last_error = 'boom' WHERE id = 'taishin:all'",
      ),
    ]);
    await db.batch(
      unstable_splitSqlQuery(migration).map((statement) =>
        db.prepare(statement),
      ),
    );
    const rows = await db
      .prepare(
        "SELECT id, enabled, last_status, last_error, last_success_at FROM sync_jobs WHERE id IN ('hncb:all', 'taishin:all') ORDER BY id",
      )
      .all();
    expect(rows.results).toEqual([
      {
        id: "hncb:all",
        enabled: 0,
        last_status: "success",
        last_error: null,
        last_success_at: "2026-12-01T00:00:00.000Z",
      },
      {
        id: "taishin:all",
        enabled: 1,
        last_status: "failed",
        last_error: "boom",
        last_success_at: null,
      },
    ]);
  } finally {
    await h.mf.dispose();
  }
}, 60_000);
