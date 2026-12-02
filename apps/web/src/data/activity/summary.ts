import type {
  ActivityMonthSummary,
  ActivitySummaryIncompleteReason,
} from "@taiwan-fin-hub/shared";
import type {
  CashFlowEquation,
  CashFlowExcludedPart,
} from "@/shared/ui/cash-flow-summary/types";

/**
 * 月收支的算式：收入 − 消費 − 投資 ＝ 現金存下來（＝ summary 的 saved − investment）。
 * 數字一律來自 `GET /api/activity/summary`，前端只做這一個減法；本月頁與交易頁
 * 總帳摘要共用。summary 尚未取得時金額為 null。
 */
export function activitySummaryEquation(
  summary: ActivityMonthSummary | undefined,
): CashFlowEquation {
  if (!summary)
    return {
      income: null,
      spending: null,
      investment: null,
      saved: null,
      cashSaved: null,
    };
  return {
    income: summary.income,
    spending: summary.spending,
    investment: summary.investment,
    saved: summary.saved,
    cashSaved: summary.saved - summary.investment,
  };
}

export interface ActivitySummaryExcludedPart extends CashFlowExcludedPart {
  key:
    | "ownTransfer"
    | "cardPayment"
    | "duplicateExcluded"
    | "excluded"
    | "advance"
    | "reimbursement";
}

/**
 * 「另有 … 未計入」的項目；金額為 0 的項目省略，全為 0 時回傳空陣列。
 * 「不計入」是使用者標記（或作廢發票）的 excluded 角色，不含在其他任何欄位。
 */
export function activitySummaryExcludedParts(
  summary: ActivityMonthSummary | undefined,
): ActivitySummaryExcludedPart[] {
  if (!summary) return [];
  const parts: ActivitySummaryExcludedPart[] = [
    { key: "ownTransfer", label: "轉到自己帳戶", amount: summary.ownTransfer },
    { key: "cardPayment", label: "繳卡費", amount: summary.cardPayment },
    {
      key: "duplicateExcluded",
      label: "重複發票",
      amount: summary.duplicateExcluded,
    },
    { key: "excluded", label: "不計入", amount: summary.excludedAmount ?? 0 },
    { key: "advance", label: "代墊", amount: summary.advanceAmount ?? 0 },
    {
      key: "reimbursement",
      label: "收回代墊",
      amount: summary.reimbursementAmount ?? 0,
    },
  ];
  // 代墊／收回代墊可能因退款或沖回為負，非零就列出。
  return parts.filter((part) =>
    part.key === "advance" || part.key === "reimbursement"
      ? part.amount !== 0
      : part.amount > 0,
  );
}

const INCOMPLETE_REASON_LABELS: Record<
  Exclude<
    ActivitySummaryIncompleteReason,
    "missing_exchange_rates" | "partial_sources"
  >,
  string
> = {
  classification_unavailable: "分類規則無法載入，只能依金額正負判斷",
  role_overrides_unavailable: "你手動指定的角色無法載入，暫未套用",
  own_accounts_unavailable: "「我的其他帳戶」無法載入，互轉可能被算進收支",
};

/**
 * summary 不完整的中文原因；complete 時為空陣列。資料來源較晚接上（partial_sources）不列：
 * 使用者選擇照常看已有的金額（後端仍保留，匯出給 LLM 時看得到）。
 */
export function activitySummaryIncompleteLabels(
  summary: ActivityMonthSummary | undefined,
): string[] {
  if (!summary || summary.complete) return [];
  return summary.incompleteReasons.flatMap((reason) =>
    reason === "partial_sources"
      ? []
      : reason === "missing_exchange_rates"
        ? summary.missingCurrencies.length
          ? `缺少 ${summary.missingCurrencies.join("、")} 匯率，這些外幣未計入`
          : "缺少部分外幣匯率，這些外幣未計入"
        : INCOMPLETE_REASON_LABELS[reason],
  );
}
