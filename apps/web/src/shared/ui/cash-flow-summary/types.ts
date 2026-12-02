/**
 * 月收支算式：收入 − 消費 − 投資 ＝ 現金存下來。投資是把錢換成股票（不是消費），
 * 但也不是現金，所以從存下來的錢扣掉，避免誤以為省下很多現金。
 * 金額為台幣；null 代表尚未取得或無法計算。
 */
export interface CashFlowEquation {
  income: number | null;
  spending: number | null;
  /** 投資淨流出（買進減賣出；歸為投資的配息也扣除）；負數代表拿回的比投入多。 */
  investment: number | null;
  /** 收入 − 消費（未扣投資）；用來判斷現金減少是超支還是拿存款去投資。 */
  saved: number | null;
  /** 收入 − 消費 − 投資；負數代表超支或動用存款。 */
  cashSaved: number | null;
}

/** 「另有 … 未計入」的一項（轉到自己帳戶、繳卡費、重複發票）。 */
export interface CashFlowExcludedPart {
  key: string;
  label: string;
  amount: number;
}
