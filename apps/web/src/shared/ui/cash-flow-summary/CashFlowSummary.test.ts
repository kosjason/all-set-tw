import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";
import CashFlowSummary from "./CashFlowSummary.svelte";
import {
  activitySummaryEquation,
  activitySummaryExcludedParts,
  activitySummaryIncompleteLabels,
} from "@/data/activity/summary";
import { summaryFixture } from "@/testing/activity-summary";

const september = summaryFixture("2026-09", {
  income: 162200,
  spending: 111690,
  investment: 41663,
  saved: 50510,
  ownTransfer: 20000,
  cardPayment: 15000,
  duplicateExcluded: 420,
  needsReview: { count: 2, amount: 3500 },
  activityCount: 12,
});

describe("cash flow summary", () => {
  it("shows income − spending − investment ＝ cash saved", () => {
    render(CashFlowSummary, {
      title: "9 月收支",
      equation: activitySummaryEquation(september),
      excluded: activitySummaryExcludedParts(september),
      review: september.needsReview,
    });
    const region = screen.getByRole("region", { name: "9 月收支" });
    expect(
      within(region)
        .getAllByRole("term")
        .map((term) => term.textContent?.trim()),
    ).toEqual(["收入", "消費", "投資", "現金存下來"]);
    expect(screen.getByTestId("cash-flow-income")).toHaveTextContent(
      "NT$162,200",
    );
    expect(screen.getByTestId("cash-flow-spending")).toHaveTextContent(
      "NT$111,690",
    );
    expect(screen.getByTestId("cash-flow-investment")).toHaveTextContent(
      "NT$41,663",
    );
    // 主數字是扣掉投資後的現金，不是 50,510。
    const saved = screen.getByTestId("cash-flow-saved");
    expect(saved).toHaveTextContent("NT$8,847");
    expect(saved).toHaveClass("text-moss");
    expect(region.querySelector("dl")?.textContent?.replace(/\s+/g, "")).toBe(
      "收入NT$162,200−消費NT$111,690−投資NT$41,663＝現金存下來NT$8,847",
    );
    expect(region).toHaveTextContent(
      "投資是把錢換成股票，不是消費，但也不是現金，價值會隨市場變動",
    );
    expect(
      within(region).getByRole("link", { name: "看投資" }),
    ).toHaveAttribute("href", "#/investments");
    expect(region).toHaveTextContent(
      "轉到自己帳戶（例如轉到交割帳戶）不算投資，實際扣款買進才算",
    );
    expect(region).toHaveTextContent(
      "另有 轉到自己帳戶 NT$20,000、繳卡費 NT$15,000、重複發票 NT$420 未計入",
    );
  });

  it("computes cash saved as saved minus investment", () => {
    expect(activitySummaryEquation(september)).toEqual({
      income: 162200,
      spending: 111690,
      investment: 41663,
      saved: 50510,
      cashSaved: 8847,
    });
    expect(activitySummaryEquation(undefined).cashSaved).toBeNull();
  });

  it("says 動用存款 when investment exceeds what was saved", () => {
    render(CashFlowSummary, {
      title: "9 月收支",
      equation: activitySummaryEquation(
        summaryFixture("2026-09", {
          income: 50000,
          spending: 30000,
          saved: 20000,
          investment: 26000,
        }),
      ),
    });
    const region = screen.getByRole("region", { name: "9 月收支" });
    expect(region.querySelector("dl")?.textContent?.replace(/\s+/g, "")).toBe(
      "收入NT$50,000−消費NT$30,000−投資NT$26,000＝動用存款NT$6,000",
    );
    expect(screen.getByTestId("cash-flow-saved")).toHaveClass("text-coral");
  });

  it("labels a month with no investment and spending over income as 超支", () => {
    render(CashFlowSummary, {
      title: "9 月收支",
      equation: activitySummaryEquation(
        summaryFixture("2026-09", {
          income: 1000,
          spending: 3000,
          saved: -2000,
        }),
      ),
    });
    const region = screen.getByRole("region", { name: "9 月收支" });
    expect(region.querySelector("dl")?.textContent?.replace(/\s+/g, "")).toBe(
      "收入NT$1,000−消費NT$3,000−投資NT$0＝超支NT$2,000",
    );
    expect(screen.getByTestId("cash-flow-saved")).toHaveClass("text-coral");
  });

  it("calls it 超支 whenever spending exceeds income, even with investment", () => {
    render(CashFlowSummary, {
      title: "9 月收支",
      equation: activitySummaryEquation(
        summaryFixture("2026-09", {
          income: 50000,
          spending: 60000,
          saved: -10000,
          investment: 10000,
        }),
      ),
    });
    const region = screen.getByRole("region", { name: "9 月收支" });
    expect(region.querySelector("dl")?.textContent?.replace(/\s+/g, "")).toBe(
      "收入NT$50,000−消費NT$60,000−投資NT$10,000＝超支NT$20,000",
    );
    expect(
      within(region).getByLabelText("收入減消費減投資等於超支"),
    ).toBeInTheDocument();
  });

  it("does not call dividends counted as investment a sale", () => {
    // 定期定額買進 3,000、歸為投資的配息 8,000：投資淨額 −5,000，不一定是賣出。
    render(CashFlowSummary, {
      title: "8 月收支",
      equation: activitySummaryEquation(
        summaryFixture("2026-08", {
          income: 20000,
          spending: 10000,
          saved: 10000,
          investment: -5000,
        }),
      ),
    });
    const region = screen.getByRole("region", { name: "8 月收支" });
    expect(region).not.toHaveTextContent("賣出");
    expect(region.querySelector("dl")?.textContent?.replace(/\s+/g, "")).toBe(
      "收入NT$20,000−消費NT$10,000＋投資拿回NT$5,000＝現金存下來NT$15,000",
    );
  });

  it("adds money taken back from investments when it exceeds purchases", () => {
    render(CashFlowSummary, {
      title: "3 月收支",
      equation: activitySummaryEquation(
        summaryFixture("2026-03", {
          income: 10000,
          spending: 8000,
          saved: 2000,
          investment: -5000,
        }),
      ),
    });
    const region = screen.getByRole("region", { name: "3 月收支" });
    expect(region.querySelector("dl")?.textContent?.replace(/\s+/g, "")).toBe(
      "收入NT$10,000−消費NT$8,000＋投資拿回NT$5,000＝現金存下來NT$7,000",
    );
    // 螢幕閱讀器也要讀到「加」而不是「減」。
    expect(
      within(region).getByLabelText("收入減消費加投資拿回等於現金存下來"),
    ).toBeInTheDocument();
  });

  it("links the needs-review count to the review filter", async () => {
    const onShowReview = vi.fn();
    render(CashFlowSummary, {
      title: "9 月收支",
      equation: activitySummaryEquation(september),
      review: september.needsReview,
      onShowReview,
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "2 筆待確認（金額 NT$3,500）" }),
    );
    expect(onShowReview).toHaveBeenCalledOnce();
  });

  it("shows why the data is incomplete in Chinese", () => {
    const incomplete = summaryFixture("2026-09", {
      income: 100,
      saved: 100,
      complete: false,
      incompleteReasons: ["missing_exchange_rates", "own_accounts_unavailable"],
      missingCurrencies: ["JPY", "USD"],
    });
    render(CashFlowSummary, {
      title: "9 月收支",
      equation: activitySummaryEquation(incomplete),
      incompleteReasons: activitySummaryIncompleteLabels(incomplete),
    });
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("資料不完整");
    expect(status).toHaveTextContent("缺少 JPY、USD 匯率，這些外幣未計入");
    expect(status).toHaveTextContent(
      "「我的其他帳戶」無法載入，互轉可能被算進收支",
    );
    expect(screen.getByTestId("cash-flow-income")).toHaveTextContent("NT$100");
  });

  it("hides totals while the summary is unavailable", () => {
    render(CashFlowSummary, {
      title: "9 月收支",
      equation: activitySummaryEquation(undefined),
      unavailable: true,
      review: september.needsReview,
    });
    expect(screen.getAllByText("—")).toHaveLength(4);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("summary view model", () => {
  it("omits zero exclusions and returns nothing for a complete summary", () => {
    expect(
      activitySummaryExcludedParts(
        summaryFixture("2026-09", { cardPayment: 500 }),
      ),
    ).toEqual([{ key: "cardPayment", label: "繳卡費", amount: 500 }]);
    expect(activitySummaryExcludedParts(undefined)).toEqual([]);
    expect(activitySummaryIncompleteLabels(summaryFixture("2026-09"))).toEqual(
      [],
    );
  });
});
