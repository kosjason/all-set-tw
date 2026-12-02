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
  it("資料來源較晚接上不列為不完整原因，其他原因照列", () => {
    const partialSources = [
      { connectorId: "ctbc", kind: "bank" as const, since: "2026-08-13" },
    ];
    expect(
      activitySummaryIncompleteLabels(
        summaryFixture("2026-07", {
          complete: false,
          incompleteReasons: ["partial_sources"],
          partialSources,
        }),
      ),
    ).toEqual([]);
    expect(
      activitySummaryIncompleteLabels(
        summaryFixture("2026-07", {
          complete: false,
          incompleteReasons: ["partial_sources", "missing_exchange_rates"],
          missingCurrencies: ["USD"],
          partialSources,
        }),
      ),
    ).toEqual(["缺少 USD 匯率，這些外幣未計入"]);
  });
});
