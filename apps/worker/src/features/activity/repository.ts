import {
  createDrizzle,
  bankAccounts,
  bankTransactions,
  invoiceTransactionPreferences,
  invoices,
} from "../../db";
import {
  and,
  asc,
  desc,
  eq,
  isNotNull,
  isNull,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import {
  lateInvoiceMerchantLearning,
  normalizeSourceCoverage,
  type ActivitySourceCoverage,
  type InvoiceTransactionPreference,
} from "@taiwan-fin-hub/shared";

const bankTx = alias(bankTransactions, "bank_tx");
const account = alias(bankAccounts, "account");
const linkedTx = alias(bankTransactions, "linked_tx");
const linkedAccount = alias(bankAccounts, "linked_account");

export type InvoiceTransactionPreferenceRow = InvoiceTransactionPreference & {
  createdAt: string;
  updatedAt: string;
};

export type MappingInvoiceRow = {
  id: string;
  invoiceDate: string;
};

export type MappingTransactionRow = {
  id: string;
  postedDate: string | null;
  authorizedAt: string | null;
  amount: number;
  currency: string;
  accountType: string | null;
};

/**
 * 手動配對偏好。手動連結另帶 learnedMerchant：發票晚開的連結記下賣方、刷卡商家
 * 與帳戶，供配對學習（{@link lateInvoiceMerchantLearning}）。
 */
export async function listInvoiceTransactionPreferences(
  db: D1Database,
): Promise<InvoiceTransactionPreferenceRow[]> {
  const drizzle = createDrizzle(db);
  const rows = await drizzle
    .select({
      invoiceId: invoiceTransactionPreferences.invoiceId,
      transactionId: invoiceTransactionPreferences.transactionId,
      decision: sql<
        "linked" | "separate"
      >`${invoiceTransactionPreferences.decision}`,
      createdAt: invoiceTransactionPreferences.createdAt,
      updatedAt: invoiceTransactionPreferences.updatedAt,
      invoiceDate: invoices.invoiceDate,
      invoiceCurrency: invoices.currency,
      sellerName: invoices.sellerName,
      sellerBan: invoices.sellerBan,
      transactionConnectorId: linkedTx.connectorId,
      transactionSourceId: linkedTx.sourceId,
      transactionAccountId: linkedTx.accountId,
      transactionAccountType: linkedAccount.accountType,
      transactionAmount: linkedTx.amount,
      transactionCurrency: linkedTx.currency,
      transactionAuthorizedAt: linkedTx.authorizedAt,
      transactionPostedDate: linkedTx.postedDate,
      transactionDescription: linkedTx.description,
      transactionCounterparty: linkedTx.counterparty,
    })
    .from(invoiceTransactionPreferences)
    .leftJoin(
      invoices,
      eq(invoices.id, invoiceTransactionPreferences.invoiceId),
    )
    .leftJoin(
      linkedTx,
      and(
        eq(linkedTx.id, invoiceTransactionPreferences.transactionId),
        eq(invoiceTransactionPreferences.decision, "linked"),
      ),
    )
    .leftJoin(linkedAccount, eq(linkedAccount.id, linkedTx.accountId))
    .where(
      notExists(
        drizzle
          .select({ id: bankTx.id })
          .from(bankTx)
          .where(
            and(
              eq(bankTx.id, invoiceTransactionPreferences.transactionId),
              eq(bankTx.status, "pending"),
              isNotNull(bankTx.matchedTransactionId),
            ),
          ),
      ),
    )
    .orderBy(
      desc(invoiceTransactionPreferences.updatedAt),
      asc(invoiceTransactionPreferences.invoiceId),
    )
    .all();
  return rows.map((row) => {
    const learnedMerchant =
      row.decision === "linked" &&
      row.transactionId &&
      row.invoiceDate &&
      row.transactionConnectorId &&
      row.transactionSourceId &&
      row.transactionAccountId &&
      row.transactionAmount != null &&
      row.transactionCurrency
        ? lateInvoiceMerchantLearning(
            {
              invoiceDate: row.invoiceDate,
              currency: row.invoiceCurrency,
              sellerName: row.sellerName,
              sellerBan: row.sellerBan,
            },
            {
              id: row.transactionId,
              connectorId: row.transactionConnectorId,
              sourceId: row.transactionSourceId,
              accountId: row.transactionAccountId,
              accountType: row.transactionAccountType,
              amount: row.transactionAmount,
              currency: row.transactionCurrency,
              authorizedAt: row.transactionAuthorizedAt,
              postedDate: row.transactionPostedDate,
              description: row.transactionDescription,
              counterparty: row.transactionCounterparty,
            },
          )
        : undefined;
    return {
      invoiceId: row.invoiceId,
      transactionId: row.transactionId,
      decision: row.decision,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      learnedMerchant: learnedMerchant ?? null,
    };
  });
}

export async function findMappingInvoice(db: D1Database, invoiceId: string) {
  return (
    (await createDrizzle(db)
      .select({
        id: invoices.id,
        invoiceDate: invoices.invoiceDate,
      })
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .get()) ?? null
  );
}

export async function findMappingTransaction(
  db: D1Database,
  transactionId: string,
) {
  return (
    (await createDrizzle(db)
      .select({
        id: bankTx.id,
        postedDate: bankTx.postedDate,
        authorizedAt: bankTx.authorizedAt,
        amount: bankTx.amount,
        currency: bankTx.currency,
        accountType: account.accountType,
      })
      .from(bankTx)
      .innerJoin(account, eq(account.id, bankTx.accountId))
      .where(
        and(
          eq(bankTx.id, transactionId),
          or(ne(bankTx.status, "pending"), isNull(bankTx.matchedTransactionId)),
        ),
      )
      .get()) ?? null
  );
}

export async function findLinkedInvoiceId(
  db: D1Database,
  transactionId: string,
) {
  const row = await createDrizzle(db)
    .select({
      invoiceId: invoiceTransactionPreferences.invoiceId,
    })
    .from(invoiceTransactionPreferences)
    .where(
      and(
        eq(invoiceTransactionPreferences.transactionId, transactionId),
        eq(invoiceTransactionPreferences.decision, "linked"),
      ),
    )
    .get();
  return row?.invoiceId;
}

export async function upsertInvoiceTransactionPreference(
  db: D1Database,
  input: {
    invoiceId: string;
    transactionId: string | null;
    decision: "linked" | "separate";
    now: string;
  },
) {
  await createDrizzle(db)
    .insert(invoiceTransactionPreferences)
    .values({
      invoiceId: input.invoiceId,
      transactionId: input.transactionId,
      decision: input.decision,
      createdAt: input.now,
      updatedAt: input.now,
    })
    .onConflictDoUpdate({
      target: invoiceTransactionPreferences.invoiceId,
      set: {
        transactionId: input.transactionId,
        decision: input.decision,
        updatedAt: input.now,
      },
    })
    .run();
}

/** 台北日期：帶時區（Z 或 ±hh:mm）的時間戳先換算，日期或本地時間直接取前 10 碼。 */
function taipeiDaySql(column: string) {
  return `CASE WHEN length(${column}) > 10
      AND (${column} LIKE '%Z' OR substr(${column}, -6, 1) IN ('+', '-'))
    THEN COALESCE(date(${column}, '+8 hours'), substr(${column}, 1, 10))
    ELSE substr(${column}, 1, 10) END`;
}

/**
 * 各資料來源的資料起點：銀行依入帳日（同步範圍以入帳日計；未入帳的用授權日）。入帳日
 * 一律取前 10 碼（玉山的入帳日帶 .000Z 但其實是台北時間，見 esun connector），只有授權日才換算；
 * 信用卡與存款分開算（銀行的兩種查詢回溯範圍不同）；電子發票為最早一張發票日。
 * 用來標示接上某個來源之前的月份收支不完整。
 */
export async function listSourceCoverage(
  db: D1Database,
): Promise<ActivitySourceCoverage[]> {
  const { results } = await db
    .prepare(
      `SELECT t.connector_id AS connectorId,
              CASE WHEN a.account_type = 'credit' THEN 'credit' ELSE 'deposit' END AS kind,
              MIN(CASE WHEN t.posted_date IS NOT NULL THEN substr(t.posted_date, 1, 10)
                ELSE ${taipeiDaySql("t.authorized_at")} END) AS since
         FROM bank_transactions t
         LEFT JOIN bank_accounts a ON a.id = t.account_id
        WHERE COALESCE(t.posted_date, t.authorized_at) IS NOT NULL
        GROUP BY t.connector_id, kind
       UNION ALL
       SELECT 'einvoice', 'invoice', MIN(${taipeiDaySql("invoice_date")})
         FROM invoices
        WHERE invoice_date IS NOT NULL
       HAVING COUNT(*) > 0`,
    )
    .all<ActivitySourceCoverage>();
  return normalizeSourceCoverage(
    results.filter((row) => /^\d{4}-\d{2}-\d{2}$/u.test(row.since)),
  );
}
