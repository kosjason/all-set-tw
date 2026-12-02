import { describe, expect, it } from "vitest";
import { summaryFixture } from "@/testing/activity-summary";
import {
  activitySummaryExcludedParts,
  activitySummaryIncompleteLabels,
} from "./summary";

describe("activitySummaryExcludedParts", () => {
  it("lists advances and reimbursements, including refunds below zero", () => {
    expect(
      activitySummaryExcludedParts(
        summaryFixture("2026-09", {
          excludedAmount: 0,
          advanceAmount: -300,
          reimbursementAmount: 31520,
        }),
      ).map((part) => [part.key, part.amount]),
    ).toEqual([
      ["advance", -300],
      ["reimbursement", 31520],
    ]);
  });
});

describe("activitySummaryIncompleteLabels", () => {
  it("列出哪個來源從哪天以前的資料沒抓到", () => {
    expect(
      activitySummaryIncompleteLabels(
        summaryFixture("2026-07", {
          complete: false,
          incompleteReasons: ["partial_sources"],
          partialSources: [
            { connectorId: "ctbc", kind: "bank", since: "2026-08-13" },
            { connectorId: "cathaybk", kind: "credit", since: "2026-07-09" },
            { connectorId: "einvoice", kind: "invoice", since: "2026-07-10" },
          ],
        }),
      ),
    ).toEqual([
      "中國信託銀行 2026/8/13 以前入帳的交易沒抓到、國泰世華銀行信用卡 2026/7/9 以前入帳的交易沒抓到、電子發票 2026/7/10 以前的發票沒抓到，這個月的收支偏低",
    ]);
  });
});
