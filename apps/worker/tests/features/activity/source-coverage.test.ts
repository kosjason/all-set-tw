import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  partialSourcesForMonth,
  withSourceCoverage,
  type ActivityMonthSummary,
} from "@taiwan-fin-hub/shared";
import { createTestD1 } from "../../helpers/d1";
import { listSourceCoverage } from "../../../src/features/activity/repository";
import { getActivitySummary } from "../../../src/features/activity/summary-service";

// 合成資料：虛構帳戶與金額。
const coverage = [
  { connectorId: "taishin", since: "2026-06-18" },
  { connectorId: "esun", since: "2026-07-02" },
  { connectorId: "ctbc", since: "2026-08-13" },
];

describe("資料來源的涵蓋範圍", () => {
  it("資料起點在當月前 7 天內視為涵蓋整月", () => {
    expect(partialSourcesForMonth("2026-06", coverage)).toEqual(coverage);
    // 玉山 7/2 才有第一筆（存款帳戶月初沒交易），7 月只缺中信。
    expect(partialSourcesForMonth("2026-07", coverage)).toEqual([
      { connectorId: "ctbc", since: "2026-08-13" },
    ]);
    expect(partialSourcesForMonth("2026-08", coverage)).toEqual([
      { connectorId: "ctbc", since: "2026-08-13" },
    ]);
    expect(partialSourcesForMonth("2026-09", coverage)).toEqual([]);
  });

  it("不完整的月份加上原因，資料會累積所以較舊的月份不會自動變成不完整", () => {
    const summary = (month: string) =>
      ({
        month,
        complete: true,
        incompleteReasons: [],
      }) as unknown as ActivityMonthSummary;
    const [august, september] = withSourceCoverage(
      [summary("2026-08"), summary("2026-09")],
      coverage,
    );
    expect(august).toMatchObject({
      complete: false,
      incompleteReasons: ["partial_sources"],
      partialSources: [{ connectorId: "ctbc", since: "2026-08-13" }],
    });
    expect(september).toMatchObject({
      complete: true,
      incompleteReasons: [],
      partialSources: [],
    });
  });
});

describe("summary API 的資料完整度（隔離 D1）", () => {
  let harness: Awaited<ReturnType<typeof createTestD1>>;
  let db: D1Database;
  beforeAll(async () => {
    harness = await createTestD1();
    db = harness.binding;
    const now = "2026-11-01T00:00:00.000Z";
    await db.batch([
      db
        .prepare(
          "INSERT INTO bank_accounts (id, connector_id, source_id, account_type, created_at, updated_at) VALUES ('a', 'taishin', 'a', 'credit', ?1, ?1), ('b', 'ctbc', 'b', 'credit', ?1, ?1)",
        )
        .bind(now),
      ...[
        ["t1", "taishin", "a", "2026-06-18", -100],
        ["t2", "taishin", "a", "2026-09-10", -200],
        ["c1", "ctbc", "b", "2026-08-13", -300],
        ["c2", "ctbc", "b", "2026-09-20", -400],
      ].map(([id, connector, account, day, amount]) =>
        db
          .prepare(
            "INSERT INTO bank_transactions (id, connector_id, account_id, source_id, posted_date, amount, currency, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?1, ?4, ?5, 'TWD', '測試商店', ?6, ?6)",
          )
          .bind(id, connector, account, day, amount, now),
      ),
      db
        .prepare(
          "INSERT INTO invoices (id, connector_id, source_id, invoice_date, seller_name, amount, created_at, updated_at) VALUES ('i1', 'einvoice', 'i1', '2026-07-01T02:00:00.000Z', '測試商店', 50, ?1, ?1)",
        )
        .bind(now),
    ]);
  }, 60_000);
  afterAll(async () => {
    await harness?.mf.dispose();
  });

  it("各來源的資料起點取最早一筆交易或發票", async () => {
    expect(
      (await listSourceCoverage(db)).sort((a, b) =>
        a.connectorId.localeCompare(b.connectorId),
      ),
    ).toEqual([
      { connectorId: "ctbc", since: "2026-08-13" },
      { connectorId: "einvoice", since: "2026-07-01" },
      { connectorId: "taishin", since: "2026-06-18" },
    ]);
  });

  it("中信 8/13 才接上：7、8 月不完整，9 月起完整", async () => {
    const { months } = await getActivitySummary(db, [
      "2026-07",
      "2026-08",
      "2026-09",
    ]);
    expect(
      months.map((month) => [
        month.month,
        month.complete,
        month.partialSources?.map((source) => source.connectorId),
      ]),
    ).toEqual([
      ["2026-07", false, ["ctbc"]],
      ["2026-08", false, ["ctbc"]],
      ["2026-09", true, []],
    ]);
  });
});
