import {
  connectorCatalog,
  isConnectorId,
  type ActivitySourceCoverage,
} from "@taiwan-fin-hub/shared";
import type {
  ActivityMonthSummary,
  ActivitySummaryIncompleteReason,
} from "@taiwan-fin-hub/shared";
import type {
  CashFlowEquation,
  CashFlowExcludedPart,
} from "@/shared/ui/cash-flow-summary/types";

/**
 * 月收支的算式：收入 − 消費 ＝ 存下來，其中投資／留在帳戶（＝存下來 − 投資）。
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
      saved: null,
      investment: null,
      keptInAccounts: null,
    };
  return {
    income: summary.income,
    spending: summary.spending,
    saved: summary.saved,
    investment: summary.investment,
    keptInAccounts: summary.saved - summary.investment,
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
  Exclude<ActivitySummaryIncompleteReason, "missing_exchange_rates">,
  string
> = {
  classification_unavailable: "分類規則無法載入，只能依金額正負判斷",
  role_overrides_unavailable: "你手動指定的角色無法載入，暫未套用",
  own_accounts_unavailable: "「我的其他帳戶」無法載入，互轉可能被算進收支",
  partial_sources: "有資料來源從這個月中以後才有資料，收支偏低",
};

/** summary 不完整的中文原因；complete 時為空陣列。 */
export function activitySummaryIncompleteLabels(
  summary: ActivityMonthSummary | undefined,
): string[] {
  if (!summary || summary.complete) return [];
  return summary.incompleteReasons.map((reason) =>
    reason === "missing_exchange_rates"
      ? summary.missingCurrencies.length
        ? `缺少 ${summary.missingCurrencies.join("、")} 匯率，這些外幣未計入`
        : "缺少部分外幣匯率，這些外幣未計入"
      : reason === "partial_sources" && summary.partialSources?.length
        ? `${partialSourcesText(summary.partialSources)}，這個月的收支偏低`
        : INCOMPLETE_REASON_LABELS[reason],
  );
}

/** 資料來源名稱（例如「中國信託」）；不認得的代號原樣顯示。 */
export function sourceTitle(connectorId: string) {
  return isConnectorId(connectorId)
    ? connectorCatalog[connectorId].title
    : connectorId;
}

/** 「2026/8/13」。 */
function shortDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${year}/${Number(month)}/${Number(day)}`;
}

/**
 * 單一月份缺哪些來源的說明，例如「中國信託銀行信用卡 2026/8/13 以前入帳的交易沒抓到」。
 * 銀行以入帳日計：畫面上可能看得到更早日期（交易日）的幾筆，是之後才入帳的。
 */
export function partialSourcesText(sources: readonly ActivitySourceCoverage[]) {
  return [
    ...new Set(
      sources.map((source) =>
        source.kind === "invoice"
          ? `${sourceTitle(source.connectorId)} ${shortDate(source.since)} 以前的發票沒抓到`
          : `${sourceTitle(source.connectorId)}${source.kind === "credit" ? "信用卡" : source.kind === "deposit" ? "存款" : ""} ${shortDate(source.since)} 以前入帳的交易沒抓到`,
      ),
    ),
  ].join("、");
}
