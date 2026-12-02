import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  normalizeSourceCoverage,
  partialSourcesForMonth,
  withSourceCoverage,
  type ActivityMonthSummary,
} from "@taiwan-fin-hub/shared";
import { createTestD1 } from "../../helpers/d1";
import { listSourceCoverage } from "../../../src/features/activity/repository";
import { getActivitySummary } from "../../../src/features/activity/summary-service";

// 合成資料：虛構帳戶與金額。
const coverage = [
  { connectorId: "taishin", kind: "credit" as const, since: "2026-06-18" },
  { connectorId: "esun", kind: "deposit" as const, since: "2026-07-02" },
  { connectorId: "ctbc", kind: "credit" as const, since: "2026-08-13" },
];

describe("資料來源的涵蓋範圍", () => {
  it("資料起點在當月前 7 天內視為涵蓋整月", () => {
    expect(partialSourcesForMonth("2026-06", coverage)).toEqual(coverage);
    // 玉山 7/2 才有第一筆（存款帳戶月初沒交易），7 月只缺中信。
    expect(partialSourcesForMonth("2026-07", coverage)).toEqual([
      { connectorId: "ctbc", kind: "credit", since: "2026-08-13" },
    ]);
    expect(partialSourcesForMonth("2026-08", coverage)).toEqual([
      { connectorId: "ctbc", kind: "credit", since: "2026-08-13" },
    ]);
    expect(partialSourcesForMonth("2026-09", coverage)).toEqual([]);
  });

  it("存款交易稀疏：起點不晚於同一家銀行的信用卡，相同時合併", () => {
    expect(
      normalizeSourceCoverage([
        { connectorId: "ctbc", kind: "credit", since: "2026-08-13" },
        { connectorId: "ctbc", kind: "deposit", since: "2026-09-02" },
        { connectorId: "taishin", kind: "credit", since: "2026-06-18" },
        { connectorId: "taishin", kind: "deposit", since: "2026-07-14" },
        { connectorId: "cathaybk", kind: "credit", since: "2026-07-09" },
        { connectorId: "cathaybk", kind: "deposit", since: "2026-06-29" },
        { connectorId: "esun", kind: "deposit", since: "2026-07-02" },
        { connectorId: "einvoice", kind: "invoice", since: "2026-07-01" },
      ]),
    ).toEqual([
      { connectorId: "ctbc", kind: "bank", since: "2026-08-13" },
      { connectorId: "taishin", kind: "bank", since: "2026-06-18" },
      { connectorId: "cathaybk", kind: "deposit", since: "2026-06-29" },
      { connectorId: "esun", kind: "deposit", since: "2026-07-02" },
      { connectorId: "einvoice", kind: "invoice", since: "2026-07-01" },
      { connectorId: "cathaybk", kind: "credit", since: "2026-07-09" },
    ]);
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
      partialSources: [
        { connectorId: "ctbc", kind: "credit", since: "2026-08-13" },
      ],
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
      { connectorId: "ctbc", kind: "credit", since: "2026-08-13" },
      // 7/1 10:00（UTC 02:00）的發票，換成台北日期。
      { connectorId: "einvoice", kind: "invoice", since: "2026-07-01" },
      { connectorId: "taishin", kind: "credit", since: "2026-06-18" },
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

describe("資料起點的邊界（隔離 D1）", () => {
  let harness: Awaited<ReturnType<typeof createTestD1>>;
  let db: D1Database;
  beforeAll(async () => {
    harness = await createTestD1();
    db = harness.binding;
    const now = "2026-11-01T00:00:00.000Z";
    await db.batch([
      db
        .prepare(
          "INSERT INTO bank_accounts (id, connector_id, source_id, account_type, created_at, updated_at) VALUES ('dep', 'cathaybk', 'dep', 'savings', ?1, ?1), ('card', 'cathaybk', 'card', 'credit', ?1, ?1), ('esun-dep', 'esun', 'esun-dep', 'savings', ?1, ?1)",
        )
        .bind(now),
      ...[
        // 存款從 6/29、信用卡從 7/9 入帳的交易才有資料：兩者分開算。
        ["d1", "dep", "2026-06-29T21:21:21", null],
        ["c1", "card", "2026-07-09", null],
        // 授權日較早、入帳日才是同步範圍的依據。
        ["c2", "card", "2026-07-20", "2026-07-03T12:00:00+08:00"],
      ].map(([id, account, posted, authorized]) =>
        db
          .prepare(
            "INSERT INTO bank_transactions (id, connector_id, account_id, source_id, posted_date, authorized_at, amount, currency, description, created_at, updated_at) VALUES (?1, 'cathaybk', ?2, ?1, ?3, ?4, -100, 'TWD', '測試商店', ?5, ?5)",
          )
          .bind(id, account, posted, authorized, now),
      ),
      // 玉山的入帳日帶 .000Z 但其實是台北時間：不能加 8 小時變成 8/1。
      db
        .prepare(
          "INSERT INTO bank_transactions (id, connector_id, account_id, source_id, posted_date, authorized_at, amount, currency, description, created_at, updated_at) VALUES ('e1', 'esun', 'esun-dep', 'e1', '2026-07-31T16:25:47.000Z', '2026-07-31T16:25:47+08:00', -100, 'TWD', '測試商店', ?1, ?1)",
        )
        .bind(now),
      // 只有授權日（未入帳）時才換算台北日期：UTC 7/1 18:00 是台北 7/2。
      db
        .prepare(
          "INSERT INTO bank_transactions (id, connector_id, account_id, source_id, posted_date, authorized_at, amount, currency, description, created_at, updated_at) VALUES ('p1', 'cathaybk', 'card', 'p1', NULL, '2026-07-01T18:00:00.000Z', -100, 'TWD', '測試商店', ?1, ?1)",
        )
        .bind(now),
      // UTC 8/7 16:30 是台北 8/8。
      db
        .prepare(
          "INSERT INTO invoices (id, connector_id, source_id, invoice_date, seller_name, amount, created_at, updated_at) VALUES ('i1', 'einvoice', 'i1', '2026-08-07T16:30:00.000Z', '測試商店', 50, ?1, ?1)",
        )
        .bind(now),
    ]);
  }, 60_000);
  afterAll(async () => {
    await harness?.mf.dispose();
  });

  it("信用卡與存款分開、以入帳日與台北日期計", async () => {
    const coverage = (await listSourceCoverage(db)).sort((a, b) =>
      `${a.connectorId}:${a.kind}`.localeCompare(`${b.connectorId}:${b.kind}`),
    );
    expect(coverage).toEqual([
      // 7/1 18:00Z 只有授權日的那筆換成台北 7/2，比 7/9 入帳的早。
      { connectorId: "cathaybk", kind: "credit", since: "2026-07-02" },
      // 沒有時區的本地時間不換算。
      { connectorId: "cathaybk", kind: "deposit", since: "2026-06-29" },
      { connectorId: "einvoice", kind: "invoice", since: "2026-08-08" },
      // 玉山 7/31 16:25 的 .000Z 仍是 7/31。
      { connectorId: "esun", kind: "deposit", since: "2026-07-31" },
    ]);
    expect(
      partialSourcesForMonth("2026-07", coverage).map(
        (source) => `${source.connectorId}:${source.kind}`,
      ),
    ).toEqual(["einvoice:invoice", "esun:deposit"]);
    expect(
      partialSourcesForMonth("2026-08", coverage).map((source) => source.kind),
    ).toEqual(["invoice"]);
  });
});
