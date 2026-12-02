import { render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";
import MonthTrend from "./MonthTrend.svelte";
import type { MonthTrendPoint } from "../model/month";

// 合成資料：虛構金額。
const point = (
  month: string,
  income: number,
  spending: number,
  investment: number,
): MonthTrendPoint => ({
  month,
  income,
  spending,
  investment,
  saved: income - spending - investment,
  overspent: income < spending,
  noData: false,
  incomplete: false,
});

describe("MonthTrend", () => {
  it("shows cash saved after investment and marks sales", () => {
    render(MonthTrend, {
      points: [
        point("2026-10", 160000, 110000, 30000),
        point("2026-11", 10000, 15000, -10000),
      ],
      selectedMonth: "2026-11",
      onSelectMonth: vi.fn(),
    });
    const bought = screen.getByRole("button", {
      name: "10 月：收入 16.0萬、消費 11.0萬、投資 3.0萬、現金存下來 2.0萬",
    });
    const buyLabel = Array.from(bought.querySelectorAll("span")).find(
      (span) => span.textContent?.trim() === "投",
    );
    expect(buyLabel).toHaveClass("hidden");
    // 拿回的比投入多（賣出或歸為投資的配息）：讀「投資拿回」，手機上也看得到「回」。
    const sold = screen.getByRole("button", {
      name: "11 月：收入 1.0萬、消費 1.5萬、投資拿回 1.0萬、現金存下來 5,000",
    });
    // jsdom 不套用 Tailwind，所以直接檢查 class：「回」手機上也顯示，「投」只在 sm 以上顯示。
    const saleLabel = Array.from(sold.querySelectorAll("span")).find(
      (span) => span.textContent?.trim() === "回",
    );
    expect(saleLabel).toBeDefined();
    expect(saleLabel).not.toHaveClass("hidden");
    expect(
      screen.getByText(/投資拿回/, { selector: "span" }),
    ).toBeInTheDocument();
  });

  it("omits investment from the label and sales from the legend when there is none", () => {
    render(MonthTrend, {
      points: [point("2026-12", 1000, 3000, 0)],
      selectedMonth: "2026-12",
      onSelectMonth: vi.fn(),
    });
    expect(
      screen.getByRole("button", {
        name: "12 月：收入 1,000、消費 3,000、超支 2,000",
      }),
    ).toHaveTextContent("超支");
    expect(screen.queryByText(/投資拿回/)).toBeNull();
  });
});
