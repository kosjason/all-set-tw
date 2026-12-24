# Database Schema

> 此文件由 `npm run db:schema:docs` 自動產生，請勿直接編輯。
>
> Schema 來源是套用 `apps/worker/migrations/*.sql` 後的隔離 local D1；不包含任何正式環境資料。
> Wrangler 管理的 `d1_migrations` metadata table 刻意省略。
> Table 與欄位的業務語意來自 `apps/worker/schema-metadata.json`。

## 目錄

- Tables：42
- Explicit indexes：47
- Other objects：0
- Migrations：73

## Tables

| Table | 用途 | Columns | Foreign keys | Indexes |
| --- | --- | ---: | ---: | ---: |
| [`activity_notes`](#activity_notes) | 使用者對單筆活動（銀行／信用卡交易或電子發票）的備註，讓自己與 LLM 知道這筆錢的原因。 | 5 | 0 | 0 |
| [`activity_role_overrides`](#activity_role_overrides) | 使用者對活動經濟角色（收入／消費／投資／自有移轉／繳卡費／不計入／代墊／收回代墊）的覆寫與重複標記。 | 9 | 0 | 1 |
| [`bank_accounts`](#bank_accounts) | 各銀行與信用卡連接器同步回來的帳戶主檔；同一個實體帳戶可能同時存在多個來源記錄。 | 17 | 1 | 1 |
| [`bank_balance_snapshots`](#bank_balance_snapshots) | 帳戶在特定時間點的餘額快照，供資產總值與歷史圖表計算。 | 15 | 1 | 2 |
| [`bank_transaction_preferences`](#bank_transaction_preferences) | 使用者對銀行交易計算方式的個別偏好。 | 4 | 1 | 1 |
| [`bank_transactions`](#bank_transactions) | 銀行帳戶、信用卡與其他存款型連接器同步回來的交易明細。 | 19 | 3 | 7 |
| [`budget_merchants`](#budget_merchants) | 使用者對商家是否為固定支出的判斷，供「本月可花」預留尚未扣款的固定支出與排除年繳。 | 6 | 0 | 0 |
| [`budget_settings`](#budget_settings) | 「本月可花」的設定（單列，id 固定為 default）：每月消費預算、預期月收入與年繳準備金。 | 5 | 0 | 0 |
| [`cash_expenses`](#cash_expenses) | 使用者手動記的現金支出（金額、分類、日期、說明）。提款仍先以「其他」計入消費，現金支出在讀取時從尚未細分的提款扣，只把提款拆成實際分類。 | 7 | 1 | 1 |
| [`classification_categories`](#classification_categories) | 消費分類字典（兩層）與收入子類；id 為穩定契約，須與 packages/core 的 categories.ts 一致。 | 7 | 1 | 1 |
| [`classification_migration_notes`](#classification_migration_notes) | 分類遷移（0055、0067、0069）紀錄：id 有變動的個別覆寫與使用者規則、因撞名改名的自訂分類，以及保留下來的使用者系統規則 pattern，保留原分類名稱與原 pattern 供人工處理。 | 14 | 0 | 0 |
| [`classification_overrides`](#classification_overrides) | 使用者對單筆目標資料指定的分類覆寫。 | 6 | 1 | 1 |
| [`classification_rules`](#classification_rules) | 以文字條件自動判斷交易或發票分類、或指定經濟角色的規則。 | 16 | 1 | 2 |
| [`connector_settings`](#connector_settings) | 每個外部金融資料連接器的認證設定、公開設定與同步游標。 | 7 | 0 | 0 |
| [`credit_card_bills`](#credit_card_bills) | 信用卡依帳單週期整理的帳單主檔。 | 15 | 1 | 2 |
| [`einvoice_sync_run_items`](#einvoice_sync_run_items) | 電子發票持久化同步中，每張發票的明細擷取工作與待寫入資料。 | 17 | 1 | 1 |
| [`einvoice_sync_runs`](#einvoice_sync_runs) | 電子發票跨 Queue invocation 執行的持久化同步記錄。 | 21 | 2 | 2 |
| [`exchange_rates`](#exchange_rates) | 將外幣換算為新台幣時使用的最新匯率。 | 3 | 0 | 0 |
| [`investment_opening_costs`](#investment_opening_costs) | 使用者填的期初持股成本：集保最早一筆紀錄之前就有的持股，預設以那天的收盤價估算，這裡可改成實際成本。 | 3 | 0 | 0 |
| [`investment_positions`](#investment_positions) | 投資帳戶在特定日期的持倉與資產市值快照。 | 16 | 0 | 4 |
| [`investment_transactions`](#investment_transactions) | 投資帳戶的買賣、配息或其他證券交易明細。 | 22 | 0 | 3 |
| [`invoice_line_items`](#invoice_line_items) | 電子發票底下的商品或服務明細。 | 13 | 1 | 2 |
| [`invoice_transaction_preferences`](#invoice_transaction_preferences) | 使用者對電子發票與銀行交易是否關聯的決策。 | 5 | 2 | 2 |
| [`invoices`](#invoices) | 電子發票的抬頭與總額主檔。 | 15 | 0 | 2 |
| [`manual_assets`](#manual_assets) | 使用者手動登錄、無法由銀行或投資連接器同步的資產。 | 6 | 0 | 0 |
| [`merchant_aliases`](#merchant_aliases) | 使用者對商家的顯示名稱與商家規則（分類、經濟角色）。 | 7 | 1 | 1 |
| [`net_worth_history`](#net_worth_history) | 按日期保存的淨資產或資產類別歷史數值，用於圖表與歷史查詢。 | 6 | 0 | 2 |
| [`notification_preferences`](#notification_preferences) | 此單一部署的同步推播偏好設定。 | 5 | 0 | 0 |
| [`own_accounts`](#own_accounts) | 使用者在「我的其他帳戶」登記、但無法同步的自有帳戶或信用卡。 | 7 | 0 | 0 |
| [`push_subscriptions`](#push_subscriptions) | 瀏覽器 Web Push 裝置訂閱資料。 | 6 | 0 | 0 |
| [`scheduled_sync_batch_results`](#scheduled_sync_batch_results) | 預設排程同步批次中各工作的完成結果。 | 9 | 1 | 0 |
| [`scheduled_sync_batches`](#scheduled_sync_batches) | 追蹤預設排程中需彙總推播的一輪同步工作。 | 12 | 0 | 2 |
| [`security_price_months`](#security_price_months) | 每檔每個月的收盤價抓取紀錄，決定哪些月份還要抓。 | 6 | 0 | 0 |
| [`security_prices`](#security_prices) | 證交所（上市）與櫃買中心（上櫃）的每日收盤價快取，用來推算集保交易的成本與賣出收入。價格為當時的實際成交價（未還原除權息與分割）。 | 5 | 0 | 0 |
| [`sync_activity_changes`](#sync_activity_changes) | 與金融資料 promotion 同一 transaction 保存的新增紀錄與入帳事件。 | 5 | 1 | 0 |
| [`sync_activity_details`](#sync_activity_details) | 報告完成時沿用活動配對規則產生的活動展示快照。 | 3 | 1 | 0 |
| [`sync_activity_runs`](#sync_activity_runs) | 同步執行與排程報告的明確關聯，涵蓋原始同步及成功的手動補救。 | 7 | 1 | 1 |
| [`sync_jobs`](#sync_jobs) | 每個連接器與同步範圍的排程、鎖定狀態與最近執行結果。 | 19 | 0 | 1 |
| [`sync_schedule_settings`](#sync_schedule_settings) | 所有使用 inherit 模式之同步工作的全域預設排程。 | 6 | 0 | 0 |
| [`sync_write_staging`](#sync_write_staging) | 同步流程寫入正式資料表前的暫存資料。 | 5 | 0 | 1 |
| [`tdcc_sync_run_items`](#tdcc_sync_run_items) | 集保持久化同步中，依帳戶、任務與分頁拆分的工作及取得結果。 | 18 | 1 | 2 |
| [`tdcc_sync_runs`](#tdcc_sync_runs) | 集保 e 存摺跨 Queue invocation 執行的持久化同步記錄與接續狀態。 | 25 | 2 | 2 |

### `activity_notes`

> 用途：使用者對單筆活動（銀行／信用卡交易或電子發票）的備註，讓自己與 LLM 知道這筆錢的原因。
> 注意：target_kind + target_id 與 activity_role_overrides 相同為多型參照，不設 FK；找不到對應活動的備註不影響任何金額。已配對的交易與發票共用備註（自身沒有時沿用另一方）。API 以空字串表示刪除，因此不保存空字串。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `target_kind` | 備註所屬的活動種類：bank_transaction 或 invoice。 | TEXT | NO | — | 1 | — |
| 2 | `target_id` | 備註所屬活動的 id（bank_transactions.id 或 invoices.id）。 | TEXT | NO | — | 2 | — |
| 3 | `note` | 備註內容，1–1000 字（CHECK 限制）；活動搜尋會比對此欄位。 | TEXT | NO | — | — | — |
| 4 | `created_at` | 備註建立的時間。 | TEXT | NO | — | — | — |
| 5 | `updated_at` | 備註最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE activity_notes (
  target_kind TEXT NOT NULL CHECK (target_kind IN ('bank_transaction', 'invoice')),
  target_id TEXT NOT NULL,
  note TEXT NOT NULL CHECK (length(note) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (target_kind, target_id)
)
```

### `activity_role_overrides`

> 用途：使用者對活動經濟角色（收入／消費／投資／自有移轉／繳卡費／不計入／代墊／收回代墊）的覆寫與重複標記。
> 注意：經濟角色在讀取時由交易、分類、自有帳戶與發票配對推導，不改寫 bank_transactions 或 invoices；只有使用者確認的結果存在此表，因此規則或自有帳戶變動後過去月份會自動重算。target_kind + target_id 為多型參照（bank_transaction／invoice），不設 FK；找不到對應活動的覆寫不影響任何金額。有 duplicate_of 的活動仍會列出，但不計入任何金額。 0073 新增 advance（代墊，待收回）與 reimbursement（收回代墊），兩者不計入收入與消費，依 counterparty 累計待收回餘額。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `target_kind` | 被覆寫的活動種類：bank_transaction 或 invoice。 | TEXT | NO | — | 1 | — |
| 2 | `target_id` | 被覆寫活動的 id（bank_transactions.id 或 invoices.id）。 | TEXT | NO | — | 2 | — |
| 3 | `economic_role` | 使用者指定的經濟角色：spending、income、own_transfer、investment、card_payment、excluded（不計入：沒有實際付款、已退款作廢、測試等；0063 起）、advance（代墊）或 reimbursement（收回代墊）（0073 起）。 | TEXT | NO | — | — | — |
| 4 | `review_status` | 覆寫一律為 confirmed（CHECK 限制）。 | TEXT | NO | 'confirmed' | — | — |
| 5 | `duplicate_of_kind` | 此活動是另一筆活動的重複時，那筆活動的種類；與 duplicate_of_id 同時為 NULL 或同時有值。 | TEXT | YES | — | — | — |
| 6 | `duplicate_of_id` | 被重複的活動 id；不可指向自己。NULL 時沿用推導出的重複關係（例如已配對的發票）。 | TEXT | YES | — | — | — |
| 7 | `counterparty` | 代墊對象（0073）：只有 advance／reimbursement 必須有值，其他角色必須為 NULL；API 正規化為 NFKC、去頭尾空白、合併連續空白，1–40 字。 | TEXT | YES | — | — | — |
| 8 | `created_at` | 覆寫建立的時間。 | TEXT | NO | — | — | — |
| 9 | `updated_at` | 覆寫最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_activity_role_overrides_counterparty` | 否 | 是 | `counterparty` | `CREATE INDEX idx_activity_role_overrides_counterparty<br>  ON activity_role_overrides (counterparty)<br>  WHERE counterparty IS NOT NULL` |

#### DDL

```sql
CREATE TABLE "activity_role_overrides" (
  target_kind TEXT NOT NULL CHECK (target_kind IN ('bank_transaction', 'invoice')),
  target_id TEXT NOT NULL,
  economic_role TEXT NOT NULL CHECK (
    economic_role IN (
      'spending', 'income', 'own_transfer', 'investment', 'card_payment', 'excluded',
      'advance', 'reimbursement'
    )
  ),
  review_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (review_status = 'confirmed'),
  duplicate_of_kind TEXT CHECK (
    duplicate_of_kind IS NULL OR duplicate_of_kind IN ('bank_transaction', 'invoice')
  ),
  duplicate_of_id TEXT,
  counterparty TEXT CHECK (
    counterparty IS NULL
    OR (counterparty = trim(counterparty) AND length(counterparty) BETWEEN 1 AND 40)
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (target_kind, target_id),
  CHECK ((duplicate_of_kind IS NULL) = (duplicate_of_id IS NULL)),
  CHECK (NOT (duplicate_of_kind = target_kind AND duplicate_of_id = target_id)),
  CHECK ((economic_role IN ('advance', 'reimbursement')) = (counterparty IS NOT NULL))
)
```

### `bank_accounts`

> 用途：各銀行與信用卡連接器同步回來的帳戶主檔；同一個實體帳戶可能同時存在多個來源記錄。
> 注意：canonical_account_id 為 NULL 的記錄是主要帳戶；有值的記錄是用於跨連接器對應的來源帳戶。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 系統內部使用的穩定帳戶識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 建立此記錄的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `source_id` | 外部銀行或連接器提供的帳戶識別碼。 | TEXT | NO | — | — | — |
| 4 | `institution_name` | 銀行、發卡機構或金融機構名稱。 | TEXT | YES | — | — | — |
| 5 | `account_name` | 前端顯示用的帳戶名稱。 | TEXT | YES | — | — | — |
| 6 | `account_type` | 帳戶類型，例如 checking、savings、credit 或 loan。 | TEXT | YES | — | — | — |
| 7 | `currency` | 帳戶金額使用的幣別，預設為 TWD。 | TEXT | NO | 'TWD' | — | — |
| 8 | `raw_payload` | 連接器回傳的原始或正規化 JSON，供除錯與重新解析使用。 | TEXT | YES | — | — | — |
| 9 | `created_at` | 此帳戶記錄首次寫入的時間。 | TEXT | NO | — | — | — |
| 10 | `updated_at` | 此帳戶記錄最後更新的時間。 | TEXT | NO | — | — | — |
| 11 | `bank_code` | 金融機構代碼，用於跨連接器辨識同一帳戶。 | TEXT | YES | — | — | — |
| 12 | `account_last4` | 帳號末四碼，用於顯示與帳戶比對。 | TEXT | YES | — | — | — |
| 13 | `canonical_account_id` | 指向同一實體的主要帳戶；NULL 表示此記錄本身就是主要帳戶。 | TEXT | YES | — | — | — |
| 14 | `credit_limit` | 信用卡或授信帳戶的額度；非授信帳戶通常為 NULL。 | INTEGER | YES | — | — | — |
| 15 | `opened_date` | 銀行提供的定存起息日；來源未提供時為 NULL。 | TEXT | YES | — | — | — |
| 16 | `maturity_date` | 銀行提供的定存到期日；不作為自動結清的判定條件。 | TEXT | YES | — | — | — |
| 17 | `inactive_at` | 同步確認來源不再列出定存的觀測時間，不是銀行實際結清日；有效帳戶為 NULL。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `canonical_account_id` | `bank_accounts` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_bank_accounts_match` | 否 | 否 | `bank_code`, `account_last4`, `currency` | `CREATE INDEX idx_bank_accounts_match<br>  ON bank_accounts (bank_code, account_last4, currency)` |

#### DDL

```sql
CREATE TABLE "bank_accounts" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  institution_name TEXT,
  account_name TEXT,
  account_type TEXT CHECK (
    account_type IS NULL
    OR account_type IN ('checking', 'savings', 'credit', 'loan', 'settlement_cash', 'time_deposit', 'stored_value', 'unknown')
  ),
  currency TEXT NOT NULL DEFAULT 'TWD',
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  bank_code TEXT,
  account_last4 TEXT,
  canonical_account_id TEXT REFERENCES "bank_accounts" (id),
  credit_limit INTEGER, opened_date TEXT, maturity_date TEXT, inactive_at TEXT,
  UNIQUE (connector_id, source_id)
)
```

### `bank_balance_snapshots`

> 用途：帳戶在特定時間點的餘額快照，供資產總值與歷史圖表計算。
> 注意：同一帳戶可以有多個時間點的快照；查詢最新餘額時會依 as_of_at 與 updated_at 排序。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 餘額快照的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 產生此快照的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `account_id` | 所屬 bank_accounts 記錄的識別碼。 | TEXT | NO | — | — | — |
| 4 | `source_id` | 外部來源對此餘額或帳戶的識別碼。 | TEXT | NO | — | — | — |
| 5 | `balance` | 連接器回報的帳戶餘額。 | INTEGER | NO | — | — | — |
| 6 | `available_balance` | 可立即使用的餘額；部分金融機構不提供時為 NULL。 | INTEGER | YES | — | — | — |
| 7 | `currency` | 餘額使用的幣別，預設為 TWD。 | TEXT | NO | 'TWD' | — | — |
| 8 | `as_of_at` | 餘額實際觀測或結算的時間。 | TEXT | NO | — | — | — |
| 9 | `raw_payload` | 連接器回傳的原始或正規化 JSON。 | TEXT | YES | — | — | — |
| 10 | `created_at` | 此快照首次寫入的時間。 | TEXT | NO | — | — | — |
| 11 | `updated_at` | 此快照最後更新的時間。 | TEXT | NO | — | — | — |
| 12 | `statement_balance` | 信用卡帳單上的應繳金額。 | INTEGER | YES | — | — | — |
| 13 | `payment_due_date` | 信用卡帳單繳款期限。 | TEXT | YES | — | — | — |
| 14 | `no_payment_needed` | 是否標示為本期不需要繳款的旗標。 | INTEGER | YES | — | — | — |
| 15 | `statement_closing_date` | 信用卡帳單結帳日。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `account_id` | `bank_accounts` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_bank_balance_snapshots_account_as_of` | 否 | 否 | `account_id`, `as_of_at` | `CREATE INDEX idx_bank_balance_snapshots_account_as_of<br>  ON bank_balance_snapshots (account_id, as_of_at)` |
| `idx_bank_balance_snapshots_as_of` | 否 | 否 | `as_of_at` | `CREATE INDEX idx_bank_balance_snapshots_as_of<br>  ON bank_balance_snapshots (as_of_at)` |

#### DDL

```sql
CREATE TABLE "bank_balance_snapshots" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES "bank_accounts" (id),
  source_id TEXT NOT NULL,
  balance INTEGER NOT NULL,
  available_balance INTEGER,
  currency TEXT NOT NULL DEFAULT 'TWD',
  as_of_at TEXT NOT NULL,
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  statement_balance INTEGER,
  payment_due_date TEXT,
  no_payment_needed INTEGER,
  statement_closing_date TEXT,
  UNIQUE (connector_id, account_id, source_id)
)
```

### `bank_transaction_preferences`

> 用途：使用者對銀行交易計算方式的個別偏好。
> 注意：目前主要用來記錄交易是否排除於資產或支出計算之外；沒有偏好的交易不會建立記錄。 transaction_id 以 FK 參照 bank_transactions；NO ACTION 禁止刪除仍有偏好引用的交易，合併時須先移轉偏好。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `transaction_id` | 套用偏好的 bank_transactions 記錄識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `excluded_from_calculation` | 是否將此交易排除於計算，0 表示納入、1 表示排除。 | INTEGER | NO | 0 | — | — |
| 3 | `created_at` | 偏好首次建立的時間。 | TEXT | NO | — | — | — |
| 4 | `updated_at` | 偏好最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `transaction_id` | `bank_transactions` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_bank_transaction_preferences_excluded` | 否 | 否 | `excluded_from_calculation` | `CREATE INDEX idx_bank_transaction_preferences_excluded<br>  ON bank_transaction_preferences (excluded_from_calculation)` |

#### DDL

```sql
CREATE TABLE "bank_transaction_preferences" (
  transaction_id TEXT NOT NULL PRIMARY KEY REFERENCES bank_transactions (id),
  excluded_from_calculation INTEGER NOT NULL DEFAULT 0 CHECK (excluded_from_calculation IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)
```

### `bank_transactions`

> 用途：銀行帳戶、信用卡與其他存款型連接器同步回來的交易明細。
> 注意：effective_date 統一有 posted_date 與 authorized_at 的交易排序；status 用來區分 pending 與 posted。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 交易的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 產生此交易的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `account_id` | 所屬 bank_accounts 記錄的識別碼。 | TEXT | NO | — | — | — |
| 4 | `source_id` | 外部來源系統提供的交易識別碼。 | TEXT | NO | — | — | — |
| 5 | `posted_date` | 交易正式入帳的日期或時間；尚未入帳時可能為 NULL。 | TEXT | YES | — | — | — |
| 6 | `authorized_at` | 交易授權或刷卡發生的時間。 | TEXT | YES | — | — | — |
| 7 | `amount` | 交易金額；正負方向依連接器正規化規則表示。 | INTEGER | NO | — | — | — |
| 8 | `currency` | 交易使用的幣別，預設為 TWD。 | TEXT | NO | 'TWD' | — | — |
| 9 | `description` | 銀行或商店提供的交易說明。 | TEXT | YES | — | — | — |
| 10 | `counterparty` | 交易對手、商店或收付款方名稱。 | TEXT | YES | — | — | — |
| 11 | `raw_payload` | 連接器回傳的原始或正規化 JSON。 | TEXT | YES | — | — | — |
| 12 | `created_at` | 交易首次寫入的時間。 | TEXT | NO | — | — | — |
| 13 | `updated_at` | 交易最後更新的時間。 | TEXT | NO | — | — | — |
| 14 | `effective_date` | 由 posted_date 優先、authorized_at 備援產生的查詢排序日期。 | TEXT | YES | — | — | virtual |
| 15 | `status` | 交易狀態，目前限制為 pending 或 posted。 | TEXT | NO | 'posted' | — | — |
| 16 | `transfer_peer_id` | 定存衍生活動所配對之活存交易的系統識別碼，供本金轉帳一對一配對；沒有明確配對時為 NULL。 以 NO ACTION FK 參照 bank_transactions.id，刪除被引用交易前須先移轉引用。 | TEXT | YES | — | — | — |
| 17 | `matched_transaction_id` | 授權對應的已入帳交易 ID，一對一；僅隱藏 pending 且已配對的交易，同 ID 入帳可指向自身。 以 NO ACTION FK 參照 bank_transactions.id，允許自我引用，不自動清空或級聯刪除。 | TEXT | YES | — | — | — |
| 18 | `counterparty_bank_code` | 可由來源辨識時的轉帳對方金融機構三碼代碼；無法辨識時為 NULL。 | TEXT | YES | — | — | — |
| 19 | `counterparty_account_suffix` | 轉帳對方帳號末五碼（CHECK 限 4–5 位數字），不保存完整帳號；與 counterparty_bank_code 一起供顯示及自有帳戶比對。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `matched_transaction_id` | `bank_transactions` | `id` | NO ACTION | NO ACTION |
| `transfer_peer_id` | `bank_transactions` | `id` | NO ACTION | NO ACTION |
| `account_id` | `bank_accounts` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_bank_transactions_transfer_peer` | 否 | 否 | `transfer_peer_id` | `CREATE INDEX idx_bank_transactions_transfer_peer ON bank_transactions (transfer_peer_id)` |
| `idx_bank_transactions_account_posted_date` | 否 | 否 | `account_id`, `posted_date` | `CREATE INDEX idx_bank_transactions_account_posted_date<br>  ON bank_transactions (account_id, posted_date)` |
| `idx_bank_transactions_posted_date` | 否 | 否 | `posted_date` | `CREATE INDEX idx_bank_transactions_posted_date<br>  ON bank_transactions (posted_date)` |
| `idx_bank_transactions_effective_updated` | 否 | 否 | `effective_date`, `updated_at`, `id` | `CREATE INDEX idx_bank_transactions_effective_updated<br>  ON bank_transactions (effective_date DESC, updated_at DESC, id DESC)` |
| `idx_bank_transactions_status` | 否 | 否 | `connector_id`, `account_id`, `status` | `CREATE INDEX idx_bank_transactions_status<br>  ON bank_transactions (connector_id, account_id, status)` |
| `idx_bank_transactions_transaction_day` | 否 | 否 | — | `CREATE INDEX idx_bank_transactions_transaction_day<br>  ON bank_transactions (<br>    CASE<br>      WHEN length(authorized_at) > 10<br>        THEN COALESCE(<br>          date(authorized_at, '+8 hours'),<br>          substr(authorized_at, 1, 10)<br>        )<br>      ELSE substr(COALESCE(authorized_at, posted_date), 1, 10)<br>    END<br>  )` |
| `idx_bank_transactions_matched_transaction` | 是 | 是 | `matched_transaction_id` | `CREATE UNIQUE INDEX idx_bank_transactions_matched_transaction<br>  ON bank_transactions(matched_transaction_id)<br>  WHERE matched_transaction_id IS NOT NULL` |

#### DDL

```sql
CREATE TABLE "bank_transactions" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES "bank_accounts" (id),
  source_id TEXT NOT NULL,
  posted_date TEXT,
  authorized_at TEXT,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TWD',
  description TEXT,
  counterparty TEXT,
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  effective_date TEXT AS (COALESCE(posted_date, authorized_at, '')),
  status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('pending', 'posted')),
  transfer_peer_id TEXT REFERENCES "bank_transactions" (id),
  matched_transaction_id TEXT REFERENCES "bank_transactions" (id), counterparty_bank_code TEXT
  CHECK (counterparty_bank_code IS NULL OR counterparty_bank_code GLOB '[0-9][0-9][0-9]'), counterparty_account_suffix TEXT
  CHECK (
    counterparty_account_suffix IS NULL OR (
      length(counterparty_account_suffix) BETWEEN 4 AND 5
      AND counterparty_account_suffix NOT GLOB '*[^0-9]*'
    )
  ),
  UNIQUE (connector_id, account_id, source_id)
)
```

### `budget_merchants`

> 用途：使用者對商家是否為固定支出的判斷，供「本月可花」預留尚未扣款的固定支出與排除年繳。
> 注意：merchant_key 與 merchant_rules 相同（ban:<統編> 或 name:<正規化名稱>），商家來自活動推導，不設 FK。not_fixed 表示使用者確認不是固定支出，不再列入偵測候選。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `merchant_key` | 商家 key（ban:<統編> 或 name:<正規化名稱>）。 | TEXT | NO | — | 1 | — |
| 2 | `kind` | monthly 每月固定、annual 年繳（由年繳準備金支付，不扣本月可花）、not_fixed 不是固定支出。 | TEXT | NO | — | — | — |
| 3 | `display_name` | 確認當時的商家顯示名稱，供設定頁列示。 | TEXT | NO | — | — | — |
| 4 | `expected_amount` | 每月預期金額（TWD）；NULL 時以近 3 個月該商家每月消費的中位數估計。 | REAL | YES | — | — | — |
| 5 | `created_at` | 第一次設定的時間。 | TEXT | NO | — | — | — |
| 6 | `updated_at` | 最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE budget_merchants (
  merchant_key TEXT PRIMARY KEY NOT NULL CHECK (length(merchant_key) BETWEEN 1 AND 200),
  kind TEXT NOT NULL CHECK (kind IN ('monthly', 'annual', 'not_fixed')),
  display_name TEXT NOT NULL CHECK (length(display_name) BETWEEN 1 AND 200),
  expected_amount REAL CHECK (expected_amount IS NULL OR expected_amount >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)
```

### `budget_settings`

> 用途：「本月可花」的設定（單列，id 固定為 default）：每月消費預算、預期月收入與年繳準備金。
> 注意：本月可花 = 每月消費預算 − 本月已花（不含年繳商家）− 每月固定支出尚未扣款的部分；預算為 NULL 時不計算可花。預期收入只用來估計「照預算可存下」（收入 − 預算 − 年繳總額 ÷ 12）。0071 由 0070 的收入扣儲蓄目標改為設定預算，移除 savings_target_* 並保留預期收入與年繳總額。沒有這一列時全部視為預設值。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 固定為 default（CHECK 限制只能有一列）。 | TEXT | NO | — | 1 | — |
| 2 | `monthly_budget` | 每月消費預算（TWD，含每月固定支出、不含年繳）；NULL 表示還沒設定。 | REAL | YES | — | — | — |
| 3 | `expected_income` | 預期月收入（TWD）；NULL 時由近幾個完整月份收入的中位數推算，只用來估計照預算可存下多少。 | REAL | YES | — | — | — |
| 4 | `annual_reserve` | 一年的年繳大額總額（TWD，例如保險、稅、年費）；每月提撥十二分之一。 | REAL | NO | 0 | — | — |
| 5 | `updated_at` | 設定最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE "budget_settings" (
  id TEXT PRIMARY KEY NOT NULL CHECK (id = 'default'),
  monthly_budget REAL CHECK (monthly_budget IS NULL OR monthly_budget >= 0),
  expected_income REAL CHECK (expected_income IS NULL OR expected_income >= 0),
  annual_reserve REAL NOT NULL DEFAULT 0 CHECK (annual_reserve >= 0),
  updated_at TEXT NOT NULL
)
```

### `cash_expenses`

> 用途：使用者手動記的現金支出（金額、分類、日期、說明）。提款仍先以「其他」計入消費，現金支出在讀取時從尚未細分的提款扣，只把提款拆成實際分類。
> 注意：提款分配不落地：讀取活動時先扣同月份分類為「其他」或未分類的提款，不夠再扣上個月的提款，仍不夠的部分照常計入消費。刪除現金支出即還原提款的未細分金額。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 現金支出 id（UUID）。 | TEXT | NO | — | 1 | — |
| 2 | `expense_date` | 消費日期（台北日期 YYYY-MM-DD，必須是實際存在的日期；CHECK 限制）。 | TEXT | NO | — | — | — |
| 3 | `amount` | 新台幣整數金額（儲存型別必須是 integer），1–10,000,000（CHECK 限制）。 | INTEGER | NO | — | — | — |
| 4 | `category_id` | 消費分類，參照 classification_categories.id；API 只接受消費分類（不含收入與未分類）。 | TEXT | NO | — | — | — |
| 5 | `description` | 說明（例如「夜市」），1–100 字；沒有說明為 NULL，列表顯示「現金支出」。 | TEXT | YES | — | — | — |
| 6 | `created_at` | 建立時間。 | TEXT | NO | — | — | — |
| 7 | `updated_at` | 最後更新時間。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `category_id` | `classification_categories` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_cash_expenses_date` | 否 | 否 | `expense_date`, `created_at` | `CREATE INDEX idx_cash_expenses_date ON cash_expenses (expense_date, created_at)` |

#### DDL

```sql
CREATE TABLE cash_expenses (
  id TEXT NOT NULL PRIMARY KEY,
  expense_date TEXT NOT NULL CHECK (
    expense_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'
    AND expense_date IS date(expense_date)
  ),
  amount INTEGER NOT NULL CHECK (
    typeof(amount) = 'integer' AND amount BETWEEN 1 AND 10000000
  ),
  category_id TEXT NOT NULL REFERENCES classification_categories (id),
  description TEXT CHECK (
    description IS NULL
    OR (description = trim(description) AND length(description) BETWEEN 1 AND 100)
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)
```

### `classification_categories`

> 用途：消費分類字典（兩層）與收入子類；id 為穩定契約，須與 packages/core 的 categories.ts 一致。
> 注意：0055 起分類只描述消費（收入另有 income.* 子類）；收入、轉帳、投資與繳卡費由經濟角色表達。`other` 為「未分類」，`misc` 為「其他」。emoji 與顏色由 core 提供，不存於資料庫。使用者自訂分類（user:*）沒有 parent_id，統計時歸入 misc。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 分類的穩定識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `label` | 前端顯示的分類名稱。 | TEXT | NO | — | — | — |
| 3 | `sort_order` | 分類在介面中的排序順序。 | INTEGER | NO | 0 | — | — |
| 4 | `is_system` | 是否為系統內建分類；1 表示不可視為一般使用者資料刪除。 | INTEGER | NO | 1 | — | — |
| 5 | `created_at` | 分類建立的時間。 | TEXT | NO | — | — | — |
| 6 | `updated_at` | 分類最後更新的時間。 | TEXT | NO | — | — | — |
| 7 | `parent_id` | 子類所屬的頂層分類 id；頂層分類與使用者自訂分類為 NULL。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `parent_id` | `classification_categories` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_classification_categories_label_nocase` | 是 | 否 | `label` | `CREATE UNIQUE INDEX idx_classification_categories_label_nocase<br>  ON classification_categories (label COLLATE NOCASE)` |

#### DDL

```sql
CREATE TABLE "classification_categories" (
  id TEXT NOT NULL PRIMARY KEY,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_system INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
, parent_id TEXT REFERENCES classification_categories (id))
```

### `classification_migration_notes`

> 用途：分類遷移（0055、0067、0069）紀錄：id 有變動的個別覆寫與使用者規則、因撞名改名的自訂分類，以及保留下來的使用者系統規則 pattern，保留原分類名稱與原 pattern 供人工處理。
> 注意：只在 migration 寫入，由 GET /api/classification/migration-notes 讀取；needs_attention = 1 表示未知的舊系統分類對應不到新分類而歸入「其他」(misc)。舊分類 transfer、investment 的覆寫改寫成 activity_role_overrides，new_category_id 為 NULL、new_economic_role 為對應角色。自訂分類一律保留，撞名改名時 subject_type = category、new_label 為新名稱。使用者改過 pattern 的系統規則保留原 pattern，legacy_pattern 為保留的 pattern、new_pattern 為未套用的新版預設（被移除的系統規則轉為 user:legacy-* 使用者規則時為 NULL）。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 紀錄識別碼：override:<覆寫 id>、rule:<規則 id>、rule-pattern:<舊系統規則 id> 或 category:<migration 編號>:<分類 id>。 | TEXT | NO | — | 1 | — |
| 2 | `subject_type` | 被遷移的對象種類：override、rule 或 category。 | TEXT | NO | — | — | — |
| 3 | `subject_id` | 被遷移的覆寫、規則或分類 id。 | TEXT | NO | — | — | — |
| 4 | `target_type` | 覆寫的目標種類或規則的 target_type。 | TEXT | YES | — | — | — |
| 5 | `target_id` | 覆寫的目標活動 id；規則為 NULL。 | TEXT | YES | — | — | — |
| 6 | `legacy_category_id` | 遷移前的分類 id。 | TEXT | NO | — | — | — |
| 7 | `legacy_label` | 遷移前的分類名稱。 | TEXT | NO | — | — | — |
| 8 | `new_category_id` | 遷移後的分類 id；改由角色表達時為 NULL。 | TEXT | YES | — | — | — |
| 9 | `new_economic_role` | 遷移後指定的經濟角色；沒有時為 NULL。 | TEXT | YES | — | — | — |
| 10 | `needs_attention` | 1 表示對應不到新分類、已歸入「其他」，建議人工確認。 | INTEGER | NO | 0 | — | — |
| 11 | `created_at` | 遷移紀錄建立的時間。 | TEXT | NO | — | — | — |
| 12 | `new_label` | 自訂分類因撞名改名後的名稱；其他紀錄為 NULL。 | TEXT | YES | — | — | — |
| 13 | `legacy_pattern` | 保留下來的使用者系統規則 pattern；其他紀錄為 NULL。 | TEXT | YES | — | — | — |
| 14 | `new_pattern` | 未套用的新版預設 pattern；其他紀錄或已轉為使用者規則時為 NULL。 | TEXT | YES | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE classification_migration_notes (
  id TEXT NOT NULL PRIMARY KEY,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('override', 'rule', 'category')),
  subject_id TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  legacy_category_id TEXT NOT NULL,
  legacy_label TEXT NOT NULL,
  new_category_id TEXT,
  new_economic_role TEXT CHECK (
    new_economic_role IS NULL
    OR new_economic_role IN ('spending', 'income', 'own_transfer', 'investment', 'card_payment')
  ),
  needs_attention INTEGER NOT NULL DEFAULT 0 CHECK (needs_attention IN (0, 1)),
  created_at TEXT NOT NULL,
  -- subject_type = 'category'：自訂分類因撞名改名後的名稱（legacy_label 為原名）。
  new_label TEXT,
  -- subject_type = 'rule'：保留下來的使用者 pattern 與（未套用的）新版預設 pattern。
  legacy_pattern TEXT,
  new_pattern TEXT
)
```

### `classification_overrides`

> 用途：使用者對單筆目標資料指定的分類覆寫。
> 注意：同一個 target_type 與 target_id 只能有一個覆寫，優先於自動分類規則。 0055 起 target_type 可為 bank_transaction 或 invoice；category_id 使用新分類體系。個別覆寫優先於商家規則與分類規則。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 覆寫記錄的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `target_type` | 被分類資料的類型，例如 bank_transaction。 | TEXT | NO | — | — | — |
| 3 | `target_id` | 被分類資料的識別碼。 | TEXT | NO | — | — | — |
| 4 | `category_id` | 指定的 classification_categories 識別碼。 | TEXT | NO | — | — | — |
| 5 | `created_at` | 覆寫建立的時間。 | TEXT | NO | — | — | — |
| 6 | `updated_at` | 覆寫最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `category_id` | `classification_categories` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_classification_overrides_category` | 否 | 否 | `category_id` | `CREATE INDEX idx_classification_overrides_category<br>  ON classification_overrides (category_id)` |

#### DDL

```sql
CREATE TABLE "classification_overrides" (
  id TEXT NOT NULL PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES "classification_categories" (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (target_type, target_id)
)
```

### `classification_rules`

> 用途：以文字條件自動判斷交易或發票分類、或指定經濟角色的規則。
> 注意：規則依 enabled、target_type 與 priority 套用，第一個符合者為準；system 規則由 migration 提供，user 規則可由使用者管理。category_id 與 economic_role 可只填其一；兩者皆為 NULL 的 system:bank:transfer-keywords 是「轉帳提示」，符合時角色依正負推導並標示待確認。繳卡費、電支儲值等角色規則以固定 id 辨識。target_type 為 NULL 的規則也套用於發票賣方名稱。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 規則的穩定識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `category_id` | 符合規則時套用的分類識別碼；NULL 表示只指定角色或作為轉帳提示。 | TEXT | YES | — | — | — |
| 3 | `economic_role` | 符合時指定的經濟角色（spending、income、own_transfer、investment、card_payment）；NULL 表示不指定。 | TEXT | YES | — | — | — |
| 4 | `target_type` | 規則適用的資料類型；NULL 表示可套用於共用目標。 | TEXT | YES | — | — | — |
| 5 | `field` | 要比對的欄位或欄位集合，例如 any_text。 | TEXT | NO | — | — | — |
| 6 | `operator` | 比對運算子，例如 regex。 | TEXT | NO | — | — | — |
| 7 | `pattern` | 運算子使用的比對模式或關鍵字。 | TEXT | NO | — | — | — |
| 8 | `priority` | 規則套用的優先序。 | INTEGER | NO | 100 | — | — |
| 9 | `enabled` | 規則是否啟用，0 表示停用。 | INTEGER | NO | 1 | — | — |
| 10 | `is_system` | 是否為系統內建規則。 | INTEGER | NO | 0 | — | — |
| 11 | `source` | 規則來源，例如 system 或 user。 | TEXT | NO | 'user' | — | — |
| 12 | `description` | 規則用途的可讀說明。 | TEXT | YES | — | — | — |
| 13 | `created_at` | 規則建立的時間。 | TEXT | NO | — | — | — |
| 14 | `updated_at` | 規則最後更新的時間。 | TEXT | NO | — | — | — |
| 15 | `excluded_from_calculation` | 符合規則的交易是否預設排除於計算，0 表示納入、1 表示排除。 | INTEGER | NO | 0 | — | — |
| 16 | `amount_direction` | 規則適用的金額方向：any、inflow（只套用正數／流入）或 outflow（只套用負數／流出；發票視為流出）。 | TEXT | NO | 'any' | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `category_id` | `classification_categories` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_classification_rules_enabled_priority` | 否 | 否 | `enabled`, `target_type`, `priority` | `CREATE INDEX idx_classification_rules_enabled_priority<br>  ON classification_rules (enabled, target_type, priority)` |
| `idx_classification_rules_category` | 否 | 否 | `category_id` | `CREATE INDEX idx_classification_rules_category<br>  ON classification_rules (category_id)` |

#### DDL

```sql
CREATE TABLE "classification_rules" (
  id TEXT NOT NULL PRIMARY KEY,
  category_id TEXT REFERENCES classification_categories (id),
  economic_role TEXT CHECK (
    economic_role IS NULL
    OR economic_role IN ('spending', 'income', 'own_transfer', 'investment', 'card_payment')
  ),
  target_type TEXT,
  field TEXT NOT NULL,
  operator TEXT NOT NULL,
  pattern TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  enabled INTEGER NOT NULL DEFAULT 1,
  is_system INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'user',
  description TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  excluded_from_calculation INTEGER NOT NULL DEFAULT 0 CHECK (excluded_from_calculation IN (0, 1)),
  amount_direction TEXT NOT NULL DEFAULT 'any' CHECK (amount_direction IN ('any', 'inflow', 'outflow'))
)
```

### `connector_settings`

> 用途：每個外部金融資料連接器的認證設定、公開設定與同步游標。
> 注意：encrypted_config 儲存敏感憑證；public_config 僅供非敏感的連接器設定使用。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 設定記錄的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 連接器的穩定識別碼，每個連接器只有一筆設定。 | TEXT | NO | — | — | — |
| 3 | `encrypted_config` | 使用 Worker 設定的金鑰加密後的認證與私密設定。 | TEXT | NO | — | — | — |
| 4 | `sync_cursor` | 連接器下次增量同步使用的游標或狀態。 | TEXT | YES | — | — | — |
| 5 | `created_at` | 連接器設定首次建立的時間。 | TEXT | NO | — | — | — |
| 6 | `updated_at` | 連接器設定最後更新的時間。 | TEXT | NO | — | — | — |
| 7 | `public_config` | 不含敏感資訊、可供前端或同步流程讀取的 JSON 設定。 | TEXT | YES | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE "connector_settings" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  encrypted_config TEXT NOT NULL,
  sync_cursor TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, public_config TEXT,
  UNIQUE (connector_id)
)
```

### `credit_card_bills`

> 用途：信用卡依帳單週期整理的帳單主檔。
> 注意：此表描述帳單，不是逐筆交易；逐筆刷卡資料仍位於 bank_transactions。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 帳單的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 產生此帳單的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `account_id` | 所屬信用卡帳戶的 bank_accounts 識別碼。 | TEXT | NO | — | — | — |
| 4 | `source_id` | 外部來源系統提供的帳單識別碼。 | TEXT | NO | — | — | — |
| 5 | `billing_period` | 帳單週期，格式通常為 YYYY-MM。 | TEXT | NO | — | — | — |
| 6 | `statement_amount` | 本期帳單總額。 | INTEGER | YES | — | — | — |
| 7 | `minimum_payment` | 本期最低應繳金額。 | INTEGER | YES | — | — | — |
| 8 | `paid_amount` | 目前已繳付的金額。 | INTEGER | YES | — | — | — |
| 9 | `is_paid` | 帳單是否已繳清的旗標。 | INTEGER | YES | — | — | — |
| 10 | `payment_due_date` | 帳單繳款期限。 | TEXT | YES | — | — | — |
| 11 | `statement_closing_date` | 帳單結帳日。 | TEXT | YES | — | — | — |
| 12 | `currency` | 帳單金額使用的幣別，預設為 TWD。 | TEXT | NO | 'TWD' | — | — |
| 13 | `raw_payload` | 連接器回傳的原始或正規化 JSON。 | TEXT | YES | — | — | — |
| 14 | `created_at` | 帳單首次寫入的時間。 | TEXT | NO | — | — | — |
| 15 | `updated_at` | 帳單最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `account_id` | `bank_accounts` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_credit_card_bills_account_period` | 否 | 否 | `account_id`, `billing_period` | `CREATE INDEX idx_credit_card_bills_account_period<br>  ON credit_card_bills (account_id, billing_period)` |
| `idx_credit_card_bills_page` | 否 | 否 | `billing_period`, `account_id`, `id` | `CREATE INDEX idx_credit_card_bills_page<br>  ON credit_card_bills (billing_period DESC, account_id ASC, id ASC)` |

#### DDL

```sql
CREATE TABLE "credit_card_bills" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES "bank_accounts" (id),
  source_id TEXT NOT NULL,
  billing_period TEXT NOT NULL,
  statement_amount INTEGER,
  minimum_payment INTEGER,
  paid_amount INTEGER,
  is_paid INTEGER,
  payment_due_date TEXT,
  statement_closing_date TEXT,
  currency TEXT NOT NULL DEFAULT 'TWD',
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (connector_id, account_id, billing_period)
)
```

### `einvoice_sync_run_items`

> 用途：電子發票持久化同步中，每張發票的明細擷取工作與待寫入資料。
> 注意：同一 run_id 與 invoice_source_id 只保留一筆工作；以租約防止重複處理，全部完成後才將資料寫入正式發票表。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 發票同步項目的識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `run_id` | 所屬 einvoice_sync_runs 執行記錄；刪除執行記錄時一併刪除項目。 | TEXT | NO | — | — | — |
| 3 | `invoice_source_id` | 外部來源的發票識別碼，用於同一輪同步內去重。 | TEXT | NO | — | — | — |
| 4 | `header_json` | 取得發票清單時保存的發票表頭 JSON。 | TEXT | NO | — | — | — |
| 5 | `normalized_invoice_json` | 待寫入正式 invoices 表的正規化發票 JSON。 | TEXT | NO | — | — | — |
| 6 | `detail_key` | 明細擷取工作的識別鍵。 | TEXT | YES | — | — | — |
| 7 | `detail_metadata_json` | 呼叫發票明細 API 所需的工作參數 JSON。 | TEXT | YES | — | — | — |
| 8 | `detail_items_json` | 已擷取、待寫入正式明細表的發票品項 JSON。 | TEXT | YES | — | — | — |
| 9 | `line_item_count` | 此發票已取得的品項明細筆數。 | INTEGER | NO | 0 | — | — |
| 10 | `status` | 工作狀態：pending 待處理、processing 處理中、done 已完成。 | TEXT | NO | — | — | — |
| 11 | `attempt_count` | 此項目被領取處理的累計次數。 | INTEGER | NO | 0 | — | — |
| 12 | `last_error` | 此項目最近一次處理失敗的錯誤訊息。 | TEXT | YES | — | — | — |
| 13 | `lease_token` | 領取此項目的租約識別碼，用於確認完成或重試操作的擁有權。 | TEXT | YES | — | — | — |
| 14 | `lease_expires_at` | 項目租約到期時間，逾期後可重新領取。 | TEXT | YES | — | — | — |
| 15 | `created_at` | 項目首次建立的時間。 | TEXT | NO | — | — | — |
| 16 | `updated_at` | 項目最後更新的時間。 | TEXT | NO | — | — | — |
| 17 | `completed_at` | 項目完成明細擷取的時間。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `run_id` | `einvoice_sync_runs` | `id` | NO ACTION | CASCADE |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_einvoice_sync_run_items_claim` | 否 | 否 | `run_id`, `status`, `lease_expires_at`, `created_at` | `CREATE INDEX idx_einvoice_sync_run_items_claim<br>  ON einvoice_sync_run_items (run_id, status, lease_expires_at, created_at)` |

#### DDL

```sql
CREATE TABLE "einvoice_sync_run_items" (
  id TEXT NOT NULL PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES "einvoice_sync_runs" (id) ON DELETE CASCADE,
  invoice_source_id TEXT NOT NULL,
  header_json TEXT NOT NULL,
  normalized_invoice_json TEXT NOT NULL,
  detail_key TEXT,
  detail_metadata_json TEXT,
  detail_items_json TEXT,
  line_item_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'done')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  lease_token TEXT,
  lease_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  UNIQUE (run_id, invoice_source_id)
)
```

### `einvoice_sync_runs`

> 用途：電子發票跨 Queue invocation 執行的持久化同步記錄。
> 注意：同一連接器同時只允許一筆有效執行；以 chunk 租約協調分批明細擷取，promoted_at 標示正式資料已寫入，讓重送可安全接續結案。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 此次電子發票同步執行的識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 連接器識別碼，固定為 einvoice。 | TEXT | NO | 'einvoice' | — | — |
| 3 | `trigger` | 啟動來源：manual 手動同步或 scheduled 排程同步。 | TEXT | NO | — | — | — |
| 4 | `sync_job_id` | 對應的 sync_jobs 工作；工作刪除時設為 NULL。 | TEXT | YES | — | — | — |
| 5 | `scheduled_batch_id` | 所屬排程同步批次；手動同步或批次刪除時為 NULL。 | TEXT | YES | — | — | — |
| 6 | `settings_version` | 此次執行使用的連接器設定更新時間，用於檢查設定版本是否仍一致。 | TEXT | YES | — | — | — |
| 7 | `status` | 同步狀態：queued、initializing、processing、completed、failed 或 needs_user_action。 | TEXT | NO | — | — | — |
| 8 | `total_item_count` | 此次執行包含的發票工作總數。 | INTEGER | NO | 0 | — | — |
| 9 | `pending_item_count` | 尚待處理的發票工作數。 | INTEGER | NO | 0 | — | — |
| 10 | `processing_item_count` | 已領取且正在處理的發票工作數。 | INTEGER | NO | 0 | — | — |
| 11 | `done_item_count` | 已完成的發票工作數。 | INTEGER | NO | 0 | — | — |
| 12 | `line_item_count` | 已完成發票工作的品項明細總數。 | INTEGER | NO | 0 | — | — |
| 13 | `new_invoice_count` | 寫入正式表時真正新增的發票筆數，不包含更新既有發票。 | INTEGER | NO | 0 | — | — |
| 14 | `session_refresh_count` | 此次執行因 session 失效而重新初始化的累計次數。 | INTEGER | NO | 0 | — | — |
| 15 | `last_error` | 此次執行最近一次失敗或需要使用者處理的錯誤訊息。 | TEXT | YES | — | — | — |
| 16 | `chunk_lease_owner` | 目前取得分批處理租約的執行者識別碼。 | TEXT | YES | — | — | — |
| 17 | `chunk_lease_expires_at` | 分批處理租約到期時間。 | TEXT | YES | — | — | — |
| 18 | `created_at` | 同步執行記錄建立的時間。 | TEXT | NO | — | — | — |
| 19 | `updated_at` | 同步執行記錄最後更新的時間。 | TEXT | NO | — | — | — |
| 20 | `promoted_at` | 暫存發票與明細成功寫入正式表的時間。 | TEXT | YES | — | — | — |
| 21 | `completed_at` | 此次同步成功、失敗或需要使用者處理而結案的時間。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `scheduled_batch_id` | `scheduled_sync_batches` | `id` | NO ACTION | SET NULL |
| `sync_job_id` | `sync_jobs` | `id` | NO ACTION | SET NULL |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_einvoice_sync_runs_one_active` | 是 | 是 | `connector_id` | `CREATE UNIQUE INDEX idx_einvoice_sync_runs_one_active<br>  ON einvoice_sync_runs (connector_id)<br>  WHERE status IN ('queued', 'initializing', 'processing')` |
| `idx_einvoice_sync_runs_completed` | 否 | 否 | `completed_at` | `CREATE INDEX idx_einvoice_sync_runs_completed<br>  ON einvoice_sync_runs (completed_at DESC)` |

#### DDL

```sql
CREATE TABLE "einvoice_sync_runs" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL DEFAULT 'einvoice'
    CHECK (connector_id = 'einvoice'),
  trigger TEXT NOT NULL CHECK (trigger IN ('manual', 'scheduled')),
  sync_job_id TEXT REFERENCES "sync_jobs" (id) ON DELETE SET NULL,
  scheduled_batch_id TEXT REFERENCES "scheduled_sync_batches" (id) ON DELETE SET NULL,
  settings_version TEXT,
  status TEXT NOT NULL CHECK (status IN (
    'queued', 'initializing', 'processing', 'completed', 'failed', 'needs_user_action'
  )),
  total_item_count INTEGER NOT NULL DEFAULT 0,
  pending_item_count INTEGER NOT NULL DEFAULT 0,
  processing_item_count INTEGER NOT NULL DEFAULT 0,
  done_item_count INTEGER NOT NULL DEFAULT 0,
  line_item_count INTEGER NOT NULL DEFAULT 0,
  new_invoice_count INTEGER NOT NULL DEFAULT 0,
  session_refresh_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  chunk_lease_owner TEXT,
  chunk_lease_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  promoted_at TEXT,
  completed_at TEXT
)
```

### `exchange_rates`

> 用途：將外幣換算為新台幣時使用的最新匯率。
> 注意：net_worth 計算會使用 rate_to_twd；找不到非 TWD 匯率時不會硬算。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `currency` | 外幣幣別代碼，也是此表的主鍵。 | TEXT | NO | — | 1 | — |
| 2 | `rate_to_twd` | 一單位該幣別換算成 TWD 的匯率。 | REAL | NO | — | — | — |
| 3 | `updated_at` | 匯率最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE "exchange_rates" (
  currency TEXT NOT NULL PRIMARY KEY,
  rate_to_twd REAL NOT NULL,
  updated_at TEXT NOT NULL
)
```

### `investment_opening_costs`

> 用途：使用者填的期初持股成本：集保最早一筆紀錄之前就有的持股，預設以那天的收盤價估算，這裡可改成實際成本。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `holding_key` | 部位識別「券商代號:帳號:代號」（同一檔分屬不同券商帳戶時各自一筆）。 | TEXT | NO | — | 1 | — |
| 2 | `cost` | 期初持股的總成本（新台幣整數，1–10,000,000,000）。 | INTEGER | NO | — | — | — |
| 3 | `updated_at` | 最後更新時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE investment_opening_costs (
  holding_key TEXT NOT NULL PRIMARY KEY CHECK (length(holding_key) BETWEEN 1 AND 100),
  cost INTEGER NOT NULL CHECK (
    typeof(cost) = 'integer' AND cost BETWEEN 1 AND 10000000000
  ),
  updated_at TEXT NOT NULL
)
```

### `investment_positions`

> 用途：投資帳戶在特定日期的持倉與資產市值快照。
> 注意：同一 connector、source 與日期可有一組持倉；最新持倉與分頁查詢依 as_of_date。集保同一證券可在不同券商帳戶各有一筆持倉，以 broker_no／broker_name 區分，不合併。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 持倉快照的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 產生此持倉的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `source_id` | 外部來源系統提供的持倉識別碼。 | TEXT | NO | — | — | — |
| 4 | `asset_type` | 資產類型，目前限制為 stock、etf 或 fund。 | TEXT | NO | — | — | — |
| 5 | `symbol` | 證券、基金或 ETF 的代號。 | TEXT | YES | — | — | — |
| 6 | `name` | 投資標的名稱。 | TEXT | NO | — | — | — |
| 7 | `quantity` | 持有數量。 | REAL | YES | — | — | — |
| 8 | `market_value` | 持倉的市場價值。 | INTEGER | YES | — | — | — |
| 9 | `cash_balance` | 此投資帳戶或資產項目中的現金餘額。 | INTEGER | YES | — | — | — |
| 10 | `currency` | 市值與現金使用的幣別，預設為 TWD。 | TEXT | NO | 'TWD' | — | — |
| 11 | `as_of_date` | 持倉快照所代表的日期。 | TEXT | NO | — | — | — |
| 12 | `raw_payload` | 連接器回傳的原始或正規化 JSON。 | TEXT | YES | — | — | — |
| 13 | `created_at` | 持倉首次寫入的時間。 | TEXT | NO | — | — | — |
| 14 | `updated_at` | 持倉最後更新的時間。 | TEXT | NO | — | — | — |
| 15 | `broker_no` | 持有此部位的券商或分公司代碼；同一標的分屬不同券商帳戶時用來區分。 | TEXT | YES | — | — | — |
| 16 | `broker_name` | 持有此部位的券商或分公司名稱，供前端標示持倉來源。 | TEXT | YES | — | — | — |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_investment_positions_as_of_date` | 否 | 否 | `as_of_date` | `CREATE INDEX idx_investment_positions_as_of_date<br>  ON investment_positions (as_of_date)` |
| `idx_investment_positions_asset_type` | 否 | 否 | `asset_type` | `CREATE INDEX idx_investment_positions_asset_type<br>  ON investment_positions (asset_type)` |
| `idx_investment_positions_latest_scope` | 否 | 否 | `connector_id`, `asset_type`, `as_of_date` | `CREATE INDEX idx_investment_positions_latest_scope<br>  ON investment_positions (connector_id, asset_type, as_of_date DESC)` |
| `idx_investment_positions_page` | 否 | 否 | `as_of_date`, `asset_type`, `name`, `id` | `CREATE INDEX idx_investment_positions_page<br>  ON investment_positions (as_of_date DESC, asset_type ASC, name ASC, id ASC)` |

#### DDL

```sql
CREATE TABLE "investment_positions" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('stock', 'etf', 'fund')),
  symbol TEXT,
  name TEXT NOT NULL,
  quantity REAL,
  market_value INTEGER,
  cash_balance INTEGER,
  currency TEXT NOT NULL DEFAULT 'TWD',
  as_of_date TEXT NOT NULL,
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, broker_no TEXT, broker_name TEXT,
  UNIQUE (connector_id, source_id, as_of_date)
)
```

### `investment_transactions`

> 用途：投資帳戶的買賣、配息或其他證券交易明細。
> 注意：account_id 是外部投資帳戶識別碼，不直接 FK 到 bank_accounts；effective_date 用於列表排序。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 投資交易的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 產生此交易的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `account_id` | 外部券商或投資帳戶識別碼。 | TEXT | NO | — | — | — |
| 4 | `source_id` | 外部來源系統提供的交易識別碼。 | TEXT | NO | — | — | — |
| 5 | `broker_no` | 券商或分公司代碼。 | TEXT | YES | — | — | — |
| 6 | `broker_account` | 券商帳號或交割帳號。 | TEXT | YES | — | — | — |
| 7 | `broker_name` | 券商或交易機構名稱。 | TEXT | YES | — | — | — |
| 8 | `symbol` | 交易標的代號。 | TEXT | YES | — | — | — |
| 9 | `name` | 交易標的名稱。 | TEXT | YES | — | — | — |
| 10 | `asset_type` | 資產類型，例如 stock、etf、fund、bond 或 unknown。 | TEXT | YES | — | — | — |
| 11 | `trade_date` | 交易發生日期。 | TEXT | YES | — | — | — |
| 12 | `posted_date` | 交易正式入帳日期。 | TEXT | YES | — | — | — |
| 13 | `transaction_code` | 外部系統的交易類型代碼。 | TEXT | YES | — | — | — |
| 14 | `transaction_name` | 外部系統的交易類型名稱。 | TEXT | YES | — | — | — |
| 15 | `quantity` | 交易數量。 | REAL | YES | — | — | — |
| 16 | `price` | 每單位成交或計算價格。 | REAL | YES | — | — | — |
| 17 | `amount` | 交易總金額。 | INTEGER | YES | — | — | — |
| 18 | `currency` | 交易金額使用的幣別，預設為 TWD。 | TEXT | NO | 'TWD' | — | — |
| 19 | `raw_payload` | 連接器回傳的原始或正規化 JSON。 | TEXT | YES | — | — | — |
| 20 | `created_at` | 交易首次寫入的時間。 | TEXT | NO | — | — | — |
| 21 | `updated_at` | 交易最後更新的時間。 | TEXT | NO | — | — | — |
| 22 | `effective_date` | 由 trade_date 優先、posted_date 備援產生的排序日期。 | TEXT | YES | — | — | virtual |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_investment_transactions_trade_date` | 否 | 否 | `trade_date` | `CREATE INDEX idx_investment_transactions_trade_date<br>  ON investment_transactions (trade_date)` |
| `idx_investment_transactions_symbol` | 否 | 否 | `symbol` | `CREATE INDEX idx_investment_transactions_symbol<br>  ON investment_transactions (symbol)` |
| `idx_investment_transactions_effective_updated` | 否 | 否 | `effective_date`, `updated_at`, `id` | `CREATE INDEX idx_investment_transactions_effective_updated<br>  ON investment_transactions (effective_date DESC, updated_at DESC, id DESC)` |

#### DDL

```sql
CREATE TABLE "investment_transactions" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  broker_no TEXT,
  broker_account TEXT,
  broker_name TEXT,
  symbol TEXT,
  name TEXT,
  asset_type TEXT CHECK (asset_type IN ('stock', 'etf', 'fund', 'bond', 'unknown')),
  trade_date TEXT,
  posted_date TEXT,
  transaction_code TEXT,
  transaction_name TEXT,
  quantity REAL,
  price REAL,
  amount INTEGER,
  currency TEXT NOT NULL DEFAULT 'TWD',
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, effective_date TEXT AS (COALESCE(trade_date, posted_date, '')),
  UNIQUE (connector_id, account_id, source_id)
)
```

### `invoice_line_items`

> 用途：電子發票底下的商品或服務明細。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 發票明細的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `invoice_id` | 所屬 invoices 記錄的識別碼。 | TEXT | NO | — | — | — |
| 3 | `connector_id` | 取得此明細的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 4 | `invoice_source_id` | 外部來源發票識別碼，用於同步比對。 | TEXT | NO | — | — | — |
| 5 | `source_id` | 外部來源明細識別碼。 | TEXT | NO | — | — | — |
| 6 | `line_number` | 明細在發票中的順序。 | INTEGER | NO | — | — | — |
| 7 | `description` | 商品或服務描述。 | TEXT | NO | — | — | — |
| 8 | `quantity` | 購買數量。 | REAL | YES | — | — | — |
| 9 | `unit_price` | 單位價格。 | INTEGER | YES | — | — | — |
| 10 | `amount` | 此明細的小計金額。 | INTEGER | NO | — | — | — |
| 11 | `raw_payload` | 連接器回傳的原始或正規化 JSON。 | TEXT | YES | — | — | — |
| 12 | `created_at` | 明細首次寫入的時間。 | TEXT | NO | — | — | — |
| 13 | `updated_at` | 明細最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `invoice_id` | `invoices` | `id` | NO ACTION | CASCADE |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_invoice_line_items_invoice_id` | 否 | 否 | `invoice_id` | `CREATE INDEX idx_invoice_line_items_invoice_id<br>  ON invoice_line_items (invoice_id)` |
| `idx_invoice_line_items_invoice_source` | 否 | 否 | `connector_id`, `invoice_source_id` | `CREATE INDEX idx_invoice_line_items_invoice_source<br>  ON invoice_line_items (connector_id, invoice_source_id)` |

#### DDL

```sql
CREATE TABLE "invoice_line_items" (
  id TEXT NOT NULL PRIMARY KEY,
  invoice_id TEXT NOT NULL,
  connector_id TEXT NOT NULL,
  invoice_source_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  line_number INTEGER NOT NULL,
  description TEXT NOT NULL,
  quantity REAL,
  unit_price INTEGER,
  amount INTEGER NOT NULL,
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (invoice_id) REFERENCES "invoices" (id) ON DELETE CASCADE,
  UNIQUE (connector_id, invoice_source_id, source_id)
)
```

### `invoice_transaction_preferences`

> 用途：使用者對電子發票與銀行交易是否關聯的決策。
> 注意：invoice_id 與非 NULL 的 transaction_id 分別以 FK 參照 invoices、bank_transactions，採 NO ACTION 保留使用者決策；linked 必須指定交易，separate 可為 NULL。0045 不清除孤兒偏好，套用前須先查核並處理。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `invoice_id` | 套用決策的 invoices 記錄識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `transaction_id` | 被關聯的 bank_transactions 識別碼；separate 時為 NULL。 | TEXT | YES | — | — | — |
| 3 | `decision` | 關聯決策，目前限制為 linked 或 separate。 | TEXT | NO | — | — | — |
| 4 | `created_at` | 決策首次建立的時間。 | TEXT | NO | — | — | — |
| 5 | `updated_at` | 決策最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `transaction_id` | `bank_transactions` | `id` | NO ACTION | NO ACTION |
| `invoice_id` | `invoices` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_invoice_transaction_preferences_transaction` | 否 | 否 | `transaction_id` | `CREATE INDEX idx_invoice_transaction_preferences_transaction<br>  ON invoice_transaction_preferences (transaction_id)` |
| `idx_invoice_transaction_preferences_linked_transaction` | 是 | 是 | `transaction_id` | `CREATE UNIQUE INDEX idx_invoice_transaction_preferences_linked_transaction<br>  ON invoice_transaction_preferences (transaction_id)<br>  WHERE decision = 'linked'` |

#### DDL

```sql
CREATE TABLE "invoice_transaction_preferences" (
  invoice_id TEXT NOT NULL PRIMARY KEY REFERENCES invoices (id),
  transaction_id TEXT REFERENCES bank_transactions (id),
  decision TEXT NOT NULL CHECK (decision IN ('linked', 'separate')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (decision = 'linked' AND transaction_id IS NOT NULL)
    OR decision = 'separate'
  )
)
```

### `invoices`

> 用途：電子發票的抬頭與總額主檔。
> 注意：商品明細另存於 invoice_line_items；同一 connector 與 source_id 只保留一張發票。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 發票的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 取得此發票的外部連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `source_id` | 外部來源系統提供的發票識別碼。 | TEXT | NO | — | — | — |
| 4 | `invoice_number` | 發票字軌號碼或發票號碼。 | TEXT | YES | — | — | — |
| 5 | `invoice_date` | 發票開立日期。 | TEXT | NO | — | — | — |
| 6 | `seller_name` | 賣方或開立人名稱。 | TEXT | YES | — | — | — |
| 7 | `amount` | 發票總金額。 | INTEGER | NO | — | — | — |
| 8 | `raw_payload` | 連接器回傳的原始或正規化 JSON。 | TEXT | YES | — | — | — |
| 9 | `created_at` | 發票首次寫入的時間。 | TEXT | NO | — | — | — |
| 10 | `updated_at` | 發票最後更新的時間。 | TEXT | NO | — | — | — |
| 11 | `seller_ban` | 賣方統編（8 碼）；由 raw_payload 的 sellerID／sellerBan 推導的 virtual generated column（0056），不符合 8 碼數字時為 NULL。商家 key 以統編優先（ban:<統編>）。 | TEXT | YES | — | — | virtual |
| 12 | `carrier_type` | 財政部載具類別（載具表頭 cardType），例如 3J0002 手機條碼；歸戶在手機條碼下的載具為其實際類別。0062 之前同步的資料為 NULL，下次同步補上。 | TEXT | YES | — | — | — |
| 13 | `carrier_suffix` | 載具隱碼（載具表頭 cardNo）末 4 碼，不保存完整隱碼；用於比對已同步信用卡的末四碼。 | TEXT | YES | — | — | — |
| 14 | `currency` | 發票幣別；由 raw_payload 的 detail.currency 推導的 virtual generated column（0066），三碼英文字母取大寫，國內發票（沒有此欄）為 TWD。跨境電商的外幣發票 amount 是截斷成整數的原幣，不是新台幣。 | TEXT | YES | — | — | virtual |
| 15 | `original_amount` | 明細的原幣發票總額（含小數，例如 10.98）；由 raw_payload 的 detail.amount 推導的 virtual generated column（0066），缺少或不是數字時為 NULL。讀取時以此（或品項金額加總）為外幣發票的原幣金額。 | REAL | YES | — | — | virtual |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_invoices_invoice_date` | 否 | 否 | `invoice_date` | `CREATE INDEX idx_invoices_invoice_date<br>  ON invoices (invoice_date)` |
| `idx_invoices_page` | 否 | 否 | `invoice_date`, `updated_at`, `id` | `CREATE INDEX idx_invoices_page<br>  ON invoices (invoice_date DESC, updated_at DESC, id DESC)` |

#### DDL

```sql
CREATE TABLE "invoices" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  invoice_number TEXT,
  invoice_date TEXT NOT NULL,
  seller_name TEXT,
  amount INTEGER NOT NULL,
  raw_payload TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, seller_ban TEXT GENERATED ALWAYS AS (
  CASE
    WHEN json_valid(raw_payload)
      AND trim(COALESCE(
        json_extract(raw_payload, '$.invoice.sellerID'),
        json_extract(raw_payload, '$.invoice.sellerBan'),
        json_extract(raw_payload, '$.sellerID'),
        json_extract(raw_payload, '$.sellerBan'),
        json_extract(raw_payload, '$.detail.sellerBan'),
        ''
      )) GLOB '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
    THEN trim(COALESCE(
      json_extract(raw_payload, '$.invoice.sellerID'),
      json_extract(raw_payload, '$.invoice.sellerBan'),
      json_extract(raw_payload, '$.sellerID'),
      json_extract(raw_payload, '$.sellerBan'),
      json_extract(raw_payload, '$.detail.sellerBan')
    ))
  END
) VIRTUAL, carrier_type TEXT, carrier_suffix TEXT
  CHECK (carrier_suffix IS NULL OR length(carrier_suffix) BETWEEN 1 AND 4), currency TEXT GENERATED ALWAYS AS (
  CASE
    WHEN json_valid(raw_payload)
      AND upper(trim(COALESCE(json_extract(raw_payload, '$.detail.currency'), ''))) GLOB '[A-Z][A-Z][A-Z]'
    THEN upper(trim(json_extract(raw_payload, '$.detail.currency')))
    ELSE 'TWD'
  END
) VIRTUAL, original_amount REAL GENERATED ALWAYS AS (
  CASE
    WHEN json_valid(raw_payload)
      AND trim(COALESCE(CAST(json_extract(raw_payload, '$.detail.amount') AS TEXT), '')) GLOB '*[0-9]*'
      AND trim(CAST(json_extract(raw_payload, '$.detail.amount') AS TEXT)) NOT GLOB '*[^0-9.-]*'
    THEN CAST(trim(CAST(json_extract(raw_payload, '$.detail.amount') AS TEXT)) AS REAL)
  END
) VIRTUAL,
  UNIQUE (connector_id, source_id)
)
```

### `manual_assets`

> 用途：使用者手動登錄、無法由銀行或投資連接器同步的資產。
> 注意：資產目前的金額與歷史值存於 net_worth_history，asset_type 對應此表的 id。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 手動資產的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `name` | 前端顯示的資產名稱。 | TEXT | NO | — | — | — |
| 3 | `category` | 資產分類，例如房產、現金或其他。 | TEXT | NO | — | — | — |
| 4 | `note` | 使用者補充的備註。 | TEXT | YES | — | — | — |
| 5 | `created_at` | 手動資產建立的時間。 | TEXT | NO | — | — | — |
| 6 | `currency` | 資產估值使用的幣別，預設為 TWD。 | TEXT | NO | 'TWD' | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE "manual_assets" (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
, currency TEXT NOT NULL DEFAULT 'TWD')
```

### `merchant_aliases`

> 用途：使用者對商家的顯示名稱與商家規則（分類、經濟角色）。
> 注意：merchant_key 由程式在讀取時推導（packages/core 的 merchant.ts）：發票以賣方統編 ban:<統編> 優先，銀行／信用卡以正規化名稱 name:<名稱>；已配對的交易以發票的 key 為準。分類或角色即為商家規則，在讀取時回溯套用到該商家所有活動，不改寫原始交易；個別覆寫仍優先。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `merchant_key` | 商家 key（ban:<8 碼統編> 或 name:<正規化名稱>）。 | TEXT | NO | — | 1 | — |
| 2 | `display_name` | 使用者設定的顯示名稱；NULL 使用清理後的預設名稱。 | TEXT | YES | — | — | — |
| 3 | `category_id` | 商家規則的分類；NULL 表示不指定。 | TEXT | YES | — | — | — |
| 4 | `economic_role` | 商家規則的經濟角色；NULL 表示不指定。 | TEXT | YES | — | — | — |
| 5 | `created_at` | 別名建立的時間。 | TEXT | NO | — | — | — |
| 6 | `updated_at` | 別名最後更新的時間。 | TEXT | NO | — | — | — |
| 7 | `paid_in_cash` | 這家都付現金（0／1，0075）：1 時這家沒有配對到刷卡／銀行交易的台幣發票視為現金付款，讀取時從尚未細分的提款扣，不和提款重複計算；發票本身照常計入消費。 | INTEGER | NO | 0 | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `category_id` | `classification_categories` | `id` | NO ACTION | NO ACTION |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_merchant_aliases_category` | 否 | 否 | `category_id` | `CREATE INDEX idx_merchant_aliases_category ON merchant_aliases (category_id)` |

#### DDL

```sql
CREATE TABLE merchant_aliases (
  merchant_key TEXT NOT NULL PRIMARY KEY CHECK (
    merchant_key GLOB 'ban:[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
    OR (merchant_key GLOB 'name:?*' AND length(merchant_key) <= 125)
  ),
  display_name TEXT CHECK (display_name IS NULL OR length(trim(display_name)) > 0),
  category_id TEXT REFERENCES classification_categories (id),
  economic_role TEXT CHECK (
    economic_role IS NULL
    OR economic_role IN ('spending', 'income', 'own_transfer', 'investment', 'card_payment')
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
, paid_in_cash INTEGER NOT NULL DEFAULT 0 CHECK (paid_in_cash IN (0, 1)))
```

### `net_worth_history`

> 用途：按日期保存的淨資產或資產類別歷史數值，用於圖表與歷史查詢。
> 注意：這是由銀行餘額、投資持倉與手動資產等來源整理出的讀模型，不是單一連接器的原始資料。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 歷史點的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `date` | 此數值所代表的日期。 | TEXT | NO | — | — | — |
| 3 | `net_worth` | 該日期與資產類型的金額；手動資產保留其設定幣別，其餘讀模型通常以 TWD 表示。 | INTEGER | NO | — | — | — |
| 4 | `asset_type` | 資產類型，例如 total、deposit、stock、fund 或手動資產 id。 | TEXT | NO | 'total' | — | — |
| 5 | `source` | 數值來源，例如 bank 或 manual。 | TEXT | NO | — | — | — |
| 6 | `snapshotted_at` | 此歷史點實際建立或重算的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_net_worth_history_date` | 否 | 否 | `date` | `CREATE INDEX idx_net_worth_history_date<br>  ON net_worth_history (date)` |
| `idx_net_worth_history_page` | 否 | 否 | `date`, `source`, `asset_type`, `id` | `CREATE INDEX idx_net_worth_history_page<br>  ON net_worth_history (date DESC, source ASC, asset_type ASC, id ASC)` |

#### DDL

```sql
CREATE TABLE "net_worth_history" (
  id TEXT NOT NULL PRIMARY KEY,
  date TEXT NOT NULL,
  net_worth INTEGER NOT NULL,
  asset_type TEXT NOT NULL DEFAULT 'total',
  source TEXT NOT NULL,
  snapshotted_at TEXT NOT NULL,
  UNIQUE (source, asset_type, date)
)
```

### `notification_preferences`

> 用途：此單一部署的同步推播偏好設定。
> 注意：id 固定為 default；成功通知預設關閉，失敗與需要使用者處理預設開啟。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 設定識別碼，固定為 default。 | TEXT | NO | — | 1 | — |
| 2 | `notify_success` | 是否在排程同步成功時顯示推播。 | INTEGER | NO | 0 | — | — |
| 3 | `notify_failed` | 是否在排程同步失敗時顯示推播。 | INTEGER | NO | 1 | — | — |
| 4 | `notify_needs_user_action` | 是否在同步需要 OTP、CAPTCHA 或重新登入時顯示推播。 | INTEGER | NO | 1 | — | — |
| 5 | `updated_at` | 推播偏好最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE "notification_preferences" (
  id TEXT NOT NULL PRIMARY KEY CHECK (id = 'default'),
  notify_success INTEGER NOT NULL DEFAULT 0,
  notify_failed INTEGER NOT NULL DEFAULT 1,
  notify_needs_user_action INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
)
```

### `own_accounts`

> 用途：使用者在「我的其他帳戶」登記、但無法同步的自有帳戶或信用卡。
> 注意：只保存金融機構代碼與帳號末 4–5 碼，不保存完整帳號；交易的 counterparty_bank_code 相同且 counterparty_account_suffix 以 account_suffix 結尾時視為相符。比對在讀取交易時套用，不改寫 bank_transactions，因此新增或刪除會回溯影響所有月份。同一代碼與末碼只能登記一次。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 自有帳戶的系統識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `kind` | 帳戶種類：own_account 為自己的存款／電子錢包，互轉不計入收支；unsynced_card 為未同步的信用卡，轉入款項仍計入支出並標示為該卡繳卡費。 | TEXT | NO | 'own_account' | — | — |
| 3 | `bank_code` | 金融機構三碼代碼。 | TEXT | NO | — | — | — |
| 4 | `account_suffix` | 帳號末 4–5 碼（CHECK 限數字）。 | TEXT | NO | — | — | — |
| 5 | `label` | 使用者自訂顯示名稱；NULL 時以銀行簡稱與末碼顯示。 | TEXT | YES | — | — | — |
| 6 | `created_at` | 登記建立的時間。 | TEXT | NO | — | — | — |
| 7 | `updated_at` | 登記最後更新的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE own_accounts (
  id TEXT NOT NULL PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'own_account' CHECK (kind IN ('own_account', 'unsynced_card')),
  bank_code TEXT NOT NULL CHECK (bank_code GLOB '[0-9][0-9][0-9]'),
  account_suffix TEXT NOT NULL CHECK (
    length(account_suffix) BETWEEN 4 AND 5
    AND account_suffix NOT GLOB '*[^0-9]*'
  ),
  label TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (bank_code, account_suffix)
)
```

### `push_subscriptions`

> 用途：瀏覽器 Web Push 裝置訂閱資料。
> 注意：訂閱 payload 使用應用程式加密金鑰保存；失效的 push endpoint 會在發送時清理。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 由 push endpoint 雜湊產生的裝置訂閱識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `encrypted_subscription` | 加密保存的 endpoint、p256dh 與 auth 訂閱資料。 | TEXT | NO | — | — | — |
| 3 | `created_at` | 裝置首次登記的時間。 | TEXT | NO | — | — | — |
| 4 | `updated_at` | 裝置訂閱最後更新的時間。 | TEXT | NO | — | — | — |
| 5 | `last_success_at` | 最近一次成功送達 push service 的時間。 | TEXT | YES | — | — | — |
| 6 | `consecutive_failures` | 連續發送失敗次數，用於診斷暫時性問題。 | INTEGER | NO | 0 | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE "push_subscriptions" (
  id TEXT NOT NULL PRIMARY KEY,
  encrypted_subscription TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_success_at TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0
)
```

### `scheduled_sync_batch_results`

> 用途：預設排程同步批次中各工作的完成結果。
> 注意：每個 batch_id 與 job_id 只保存一筆結果；completed_at 為 NULL 表示等待排程執行，status 為 NULL 且已完成表示成員被略過。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `batch_id` | 所屬的預設排程同步批次。 | TEXT | NO | — | 1 | — |
| 2 | `job_id` | 批次成員的同步工作識別碼。 | TEXT | NO | — | 2 | — |
| 3 | `connector_id` | 此次結果所屬的連接器。 | TEXT | NO | — | — | — |
| 4 | `status` | 排程執行結果；等待執行或被略過的成員為 NULL。 | TEXT | YES | — | — | — |
| 5 | `completed_at` | 排程結果或略過決定寫入批次的時間；NULL 表示仍在等待。 | TEXT | YES | — | — | — |
| 6 | `new_invoices` | 此次工作真正新增的電子發票筆數，不包含更新既有發票。 | INTEGER | NO | 0 | — | — |
| 7 | `new_bank_transactions` | 此次工作真正新增的銀行或信用卡交易筆數，不包含更新既有交易。 | INTEGER | NO | 0 | — | — |
| 8 | `new_investment_transactions` | 此次工作真正新增的投資交易筆數，不包含更新既有交易。 | INTEGER | NO | 0 | — | — |
| 9 | `recovered_at` | 後續手動同步成功補救此排程來源的時間；NULL 表示尚未補救。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `batch_id` | `scheduled_sync_batches` | `id` | NO ACTION | CASCADE |

#### Indexes

—

#### DDL

```sql
CREATE TABLE scheduled_sync_batch_results (
  batch_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  connector_id TEXT NOT NULL,
  status TEXT CHECK (status IN ('success', 'failed', 'needs_user_action')),
  completed_at TEXT, new_invoices INTEGER NOT NULL DEFAULT 0, new_bank_transactions INTEGER NOT NULL DEFAULT 0, new_investment_transactions INTEGER NOT NULL DEFAULT 0, recovered_at TEXT,
  PRIMARY KEY (batch_id, job_id),
  FOREIGN KEY (batch_id) REFERENCES scheduled_sync_batches(id) ON DELETE CASCADE
)
```

### `scheduled_sync_batches`

> 用途：追蹤預設排程中需彙總推播的一輪同步工作。
> 注意：同一 schedule_key 同時只保留一個未 claim 批次；建立時固定整輪成員，所有成員完成或略過後只允許一個 scheduler claim 推播。建立新輪次時會清理超過 30 天的已結案批次。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 批次識別碼，由 default 與 UUID 組成。 | TEXT | NO | — | 1 | — |
| 2 | `schedule_key` | 排程類型識別碼，目前固定為 default。 | TEXT | NO | 'default' | — | — |
| 3 | `notification_claimed_at` | 彙總推播被 scheduler 取得發送權的時間。 | TEXT | YES | — | — | — |
| 4 | `created_at` | 批次建立時間。 | TEXT | NO | — | — | — |
| 5 | `completed_at` | 批次所有有效成員結束並完成財務快照的時間。 | TEXT | YES | — | — | — |
| 6 | `is_baseline` | 是否為第一份同步報告；第一份只建立比較基準，不顯示增減。 | INTEGER | NO | 0 | — | — |
| 7 | `assets_before_twd` | 批次開始前以新臺幣換算的資產總額。 | INTEGER | YES | — | — | — |
| 8 | `credit_card_debt_before_twd` | 批次開始前以新臺幣換算的信用卡負債總額。 | INTEGER | YES | — | — | — |
| 9 | `missing_currencies_before` | 批次開始前缺少匯率、以新台幣 0 元計值的幣別 JSON 陣列。 | TEXT | NO | '[]' | — | — |
| 10 | `assets_after_twd` | 批次完成後以新臺幣換算的資產總額。 | INTEGER | YES | — | — | — |
| 11 | `credit_card_debt_after_twd` | 批次完成後以新臺幣換算的信用卡負債總額。 | INTEGER | YES | — | — | — |
| 12 | `missing_currencies_after` | 批次完成後缺少匯率、以新台幣 0 元計值的幣別 JSON 陣列。 | TEXT | NO | '[]' | — | — |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_scheduled_sync_batches_open` | 是 | 是 | `schedule_key` | `CREATE UNIQUE INDEX idx_scheduled_sync_batches_open<br>  ON scheduled_sync_batches (schedule_key)<br>  WHERE notification_claimed_at IS NULL` |
| `idx_scheduled_sync_batches_completed` | 否 | 否 | `completed_at` | `CREATE INDEX idx_scheduled_sync_batches_completed<br>  ON scheduled_sync_batches (completed_at DESC)` |

#### DDL

```sql
CREATE TABLE "scheduled_sync_batches" (
  id TEXT NOT NULL PRIMARY KEY,
  schedule_key TEXT NOT NULL DEFAULT 'default' CHECK (schedule_key = 'default'),
  notification_claimed_at TEXT,
  created_at TEXT NOT NULL
, completed_at TEXT, is_baseline INTEGER NOT NULL DEFAULT 0, assets_before_twd INTEGER, credit_card_debt_before_twd INTEGER, missing_currencies_before TEXT NOT NULL DEFAULT '[]', assets_after_twd INTEGER, credit_card_debt_after_twd INTEGER, missing_currencies_after TEXT NOT NULL DEFAULT '[]')
```

### `security_price_months`

> 用途：每檔每個月的收盤價抓取紀錄，決定哪些月份還要抓。
> 注意：抓取失敗不會覆蓋先前成功的 status 與 final。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `symbol` | 證券代號。 | TEXT | NO | — | 1 | — |
| 2 | `month` | 月份 YYYY-MM。 | TEXT | NO | — | 2 | — |
| 3 | `exchange` | twse 或 tpex。 | TEXT | NO | — | — | — |
| 4 | `status` | ok：有資料；empty：交易所明確回覆該月沒有資料；error：那次沒拿到（被限流、改版、網路錯誤），稍後重試。 | TEXT | NO | — | — | — |
| 5 | `final` | 1 表示抓取時該月已結束，之後不再重抓；0 為尚未結束的月份，每 6 小時重抓一次以補上新交易日。 | INTEGER | NO | 0 | — | — |
| 6 | `fetched_at` | 最後一次抓取時間（失敗也會更新，用於 1 小時的重試間隔）。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE security_price_months (
  symbol TEXT NOT NULL CHECK (length(symbol) BETWEEN 1 AND 20),
  month TEXT NOT NULL CHECK (
    month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'
    AND date(month || '-01') IS NOT NULL
  ),
  exchange TEXT NOT NULL CHECK (exchange IN ('twse', 'tpex')),
  status TEXT NOT NULL CHECK (status IN ('ok', 'empty', 'error')),
  final INTEGER NOT NULL DEFAULT 0 CHECK (final IN (0, 1)),
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (symbol, month)
)
```

### `security_prices`

> 用途：證交所（上市）與櫃買中心（上櫃）的每日收盤價快取，用來推算集保交易的成本與賣出收入。價格為當時的實際成交價（未還原除權息與分割）。
> 注意：由排程（每 10 分鐘的 cron）每次最多抓 6 個月、每次間隔 3 秒補齊；讀取投資績效的 API 只讀這張表，不連外。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `symbol` | 證券代號（例如 0050、00720B）。 | TEXT | NO | — | 1 | — |
| 2 | `trade_date` | 交易日（台北日期 YYYY-MM-DD；CHECK 限制必須是實際存在的日期）。 | TEXT | NO | — | 2 | — |
| 3 | `close` | 當天收盤價（新台幣，大於 0）。 | REAL | NO | — | — | — |
| 4 | `exchange` | 資料來源：twse（證交所）或 tpex（櫃買中心），依集保的上市櫃別決定。 | TEXT | NO | — | — | — |
| 5 | `fetched_at` | 抓取時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE security_prices (
  symbol TEXT NOT NULL CHECK (length(symbol) BETWEEN 1 AND 20),
  trade_date TEXT NOT NULL CHECK (
    trade_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'
    AND trade_date IS date(trade_date)
  ),
  close REAL NOT NULL CHECK (close > 0),
  exchange TEXT NOT NULL CHECK (exchange IN ('twse', 'tpex')),
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (symbol, trade_date)
)
```

### `sync_activity_changes`

> 用途：與金融資料 promotion 同一 transaction 保存的新增紀錄與入帳事件。
> 注意：不保存 raw payload 或憑證。pending 僅為 transaction 內的候選，沒有變動即移除；紀錄 ID 不設金融資料 FK，保留歷史快照。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `run_id` | 所屬同步執行。 | TEXT | NO | — | 1 | — |
| 2 | `entity_type` | invoice、bank_transaction 或 investment_transaction。 | TEXT | NO | — | 2 | — |
| 3 | `record_id` | 同步時的原始紀錄識別碼。 | TEXT | NO | — | 3 | — |
| 4 | `change_kind` | added 新增、posted 入帳；pending 是 transaction 內的暫時候選。 | TEXT | NO | — | — | — |
| 5 | `snapshot` | 標準化活動資料的 JSON 快照，不含 raw payload。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `run_id` | `sync_activity_runs` | `id` | NO ACTION | CASCADE |

#### Indexes

—

#### DDL

```sql
CREATE TABLE sync_activity_changes (
  run_id TEXT NOT NULL REFERENCES sync_activity_runs(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  record_id TEXT NOT NULL,
  change_kind TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  PRIMARY KEY (run_id, entity_type, record_id)
)
```

### `sync_activity_details`

> 用途：報告完成時沿用活動配對規則產生的活動展示快照。
> 注意：同一次執行內同一活動只保存一次；發票配對既有交易時顯示補上發票。後續同步不改寫已完成的快照。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `run_id` | 所屬同步執行，隨報告級聯刪除。 | TEXT | NO | — | 1 | — |
| 2 | `activity_id` | 來源種類及活動 ID，作為執行內的去重鍵。 | TEXT | NO | — | 2 | — |
| 3 | `snapshot` | 供 API 回傳的日期、名稱、原幣金額、變動種類、發票關係與同步時間 JSON 快照。 | TEXT | NO | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `run_id` | `sync_activity_runs` | `id` | NO ACTION | CASCADE |

#### Indexes

—

#### DDL

```sql
CREATE TABLE sync_activity_details (
  run_id TEXT NOT NULL REFERENCES sync_activity_runs(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  PRIMARY KEY (run_id, activity_id)
)
```

### `sync_activity_runs`

> 用途：同步執行與排程報告的明確關聯，涵蓋原始同步及成功的手動補救。
> 注意：published 在結果 CAS 同批次更新；materialized 為 1 才可讀取完整明細。隨報告刪除而級聯清除。一般手動與自訂排程不建立此報告。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 同步鎖所屬的執行 ID；持久化同步使用 durable run ID。 | TEXT | NO | — | 1 | — |
| 2 | `batch_id` | 固定的排程報告批次，不能依時間推測歸屬。 | TEXT | NO | — | — | — |
| 3 | `connector_id` | 此次同步的來源。 | TEXT | NO | — | — | — |
| 4 | `created_at` | 登記此次執行的時間。 | TEXT | NO | — | — | — |
| 5 | `captured_at` | 金融資料與變動快照成功寫入的時間。 | TEXT | YES | — | — | — |
| 6 | `published` | 來源結果或手動補救成功登記後為 1。 | INTEGER | NO | 0 | — | — |
| 7 | `materialized` | 活動配對與展示快照完整保存後為 1。 | INTEGER | NO | 0 | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `batch_id` | `scheduled_sync_batches` | `id` | NO ACTION | CASCADE |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_sync_activity_runs_batch` | 否 | 否 | `batch_id`, `connector_id` | `CREATE INDEX idx_sync_activity_runs_batch ON sync_activity_runs(batch_id, connector_id)` |

#### DDL

```sql
CREATE TABLE sync_activity_runs (
  id TEXT PRIMARY KEY NOT NULL,
  batch_id TEXT NOT NULL REFERENCES scheduled_sync_batches(id) ON DELETE CASCADE,
  connector_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  captured_at TEXT,
  published INTEGER NOT NULL DEFAULT 0,
  materialized INTEGER NOT NULL DEFAULT 0
)
```

### `sync_jobs`

> 用途：每個連接器與同步範圍的排程、鎖定狀態與最近執行結果。
> 注意：Worker Cron 會依 next_run_at 找到工作並取得 lease；locked_* 欄位用來避免同一工作重複執行。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 同步工作的系統識別碼，通常由 connector_id 與 scope 組成。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 要執行同步的連接器識別碼。 | TEXT | NO | — | — | — |
| 3 | `scope` | 同步範圍，例如 all 或特定帳戶範圍。 | TEXT | NO | — | — | — |
| 4 | `enabled` | 是否啟用此同步工作。 | INTEGER | NO | 1 | — | — |
| 5 | `interval_minutes` | 同步間隔，單位為分鐘。 | INTEGER | NO | — | — | — |
| 6 | `next_run_at` | 下一次允許執行的時間。 | TEXT | NO | — | — | — |
| 7 | `locked_until` | 目前 lease 鎖定到期時間。 | TEXT | YES | — | — | — |
| 8 | `locked_by` | 取得 lease 的同步執行識別碼。 | TEXT | YES | — | — | — |
| 9 | `lock_trigger` | 取得鎖定的觸發來源，例如 manual 或 scheduled。 | TEXT | YES | — | — | — |
| 10 | `lock_scope` | 此次執行實際鎖定的細部範圍。 | TEXT | YES | — | — | — |
| 11 | `last_run_at` | 最近一次開始執行的時間。 | TEXT | YES | — | — | — |
| 12 | `last_success_at` | 最近一次成功完成的時間。 | TEXT | YES | — | — | — |
| 13 | `last_status` | 最近一次結果，例如 success、failed 或 needs_user_action。 | TEXT | YES | — | — | — |
| 14 | `last_error` | 最近一次失敗或需要使用者處理的錯誤訊息；last_status 為 success 時則是部分資料未取得的警告，沒有警告時為 NULL。 | TEXT | YES | — | — | — |
| 15 | `created_at` | 同步工作建立的時間。 | TEXT | NO | — | — | — |
| 16 | `updated_at` | 同步工作最後更新的時間。 | TEXT | NO | — | — | — |
| 17 | `schedule_mode` | 排程模式；inherit 使用全域設定，custom 使用工作自己的設定。 | TEXT | NO | 'inherit' | — | — |
| 18 | `preferred_time` | 每日或每週排程偏好的台北時間。 | TEXT | NO | '06:00' | — | — |
| 19 | `preferred_weekday` | 每週排程的星期，0 代表週日、6 代表週六。 | INTEGER | NO | 1 | — | — |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_sync_jobs_due` | 否 | 否 | `enabled`, `next_run_at` | `CREATE INDEX idx_sync_jobs_due<br>  ON sync_jobs (enabled, next_run_at)` |

#### DDL

```sql
CREATE TABLE "sync_jobs" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  interval_minutes INTEGER NOT NULL,
  next_run_at TEXT NOT NULL,
  locked_until TEXT,
  locked_by TEXT,
  lock_trigger TEXT CHECK (lock_trigger IS NULL OR lock_trigger IN ('manual', 'scheduled')),
  lock_scope TEXT,
  last_run_at TEXT,
  last_success_at TEXT,
  last_status TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, schedule_mode TEXT NOT NULL DEFAULT 'inherit'
  CHECK (schedule_mode IN ('inherit', 'custom')), preferred_time TEXT NOT NULL DEFAULT '06:00', preferred_weekday INTEGER NOT NULL DEFAULT 1
  CHECK (preferred_weekday BETWEEN 0 AND 6),
  UNIQUE (connector_id, scope)
)
```

### `sync_schedule_settings`

> 用途：所有使用 inherit 模式之同步工作的全域預設排程。
> 注意：id 固定為 default；修改設定時會同步重算繼承此設定的 sync_jobs。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 設定識別碼，固定為 default。 | TEXT | NO | — | 1 | — |
| 2 | `interval_minutes` | 預設同步間隔，單位為分鐘。 | INTEGER | NO | — | — | — |
| 3 | `preferred_time` | 預設每日或每週執行時間，使用台北時間。 | TEXT | NO | — | — | — |
| 4 | `timezone` | 排程使用的時區，目前為 Asia/Taipei。 | TEXT | NO | — | — | — |
| 5 | `updated_at` | 全域排程最後更新的時間。 | TEXT | NO | — | — | — |
| 6 | `preferred_weekday` | 每週排程的預設星期，0 代表週日、6 代表週六。 | INTEGER | NO | 1 | — | — |

#### Foreign keys

—

#### Indexes

—

#### DDL

```sql
CREATE TABLE "sync_schedule_settings" (
  id TEXT NOT NULL PRIMARY KEY CHECK (id = 'default'),
  interval_minutes INTEGER NOT NULL,
  preferred_time TEXT NOT NULL,
  timezone TEXT NOT NULL,
  updated_at TEXT NOT NULL
, preferred_weekday INTEGER NOT NULL DEFAULT 1
  CHECK (preferred_weekday BETWEEN 0 AND 6))
```

### `sync_write_staging`

> 用途：同步流程寫入正式資料表前的暫存資料。
> 注意：payload 必須是合法 JSON；同步完成或失敗後會清理，避免部分同步結果直接暴露為正式資料。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `run_id` | 此次同步執行的識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `entity_type` | 暫存資料的實體類型，例如 bank_transaction。 | TEXT | NO | — | 2 | — |
| 3 | `record_key` | 該實體在此次同步中的去重與覆寫鍵。 | TEXT | NO | — | 3 | — |
| 4 | `payload` | 待寫入正式表的正規化 JSON 資料。 | TEXT | NO | — | — | — |
| 5 | `created_at` | 暫存資料建立的時間。 | TEXT | NO | — | — | — |

#### Foreign keys

—

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_sync_write_staging_created_at` | 否 | 否 | `created_at` | `CREATE INDEX idx_sync_write_staging_created_at<br>  ON sync_write_staging (created_at)` |

#### DDL

```sql
CREATE TABLE sync_write_staging (
  run_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  created_at TEXT NOT NULL,
  PRIMARY KEY (run_id, entity_type, record_key)
)
```

### `tdcc_sync_run_items`

> 用途：集保持久化同步中，依帳戶、任務與分頁拆分的工作及取得結果。
> 注意：以 run_id、task_type、task_key 與 page_cursor 唯一識別工作；透過項目租約支援 Queue 重送與分頁接續。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 集保同步工作項目的識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `run_id` | 所屬 tdcc_sync_runs 執行記錄；刪除執行記錄時一併刪除項目。 | TEXT | NO | — | — | — |
| 3 | `task_type` | 此項目負責的資料擷取任務類型，目前為 bank_page 或 trade_page。 | TEXT | NO | — | — | — |
| 4 | `task_key` | 同一任務類型內用於區分工作範圍的識別鍵。 | TEXT | NO | '' | — | — |
| 5 | `account_id` | 此項目對應的帳戶識別碼；非帳戶層級工作可為 NULL。 | TEXT | YES | — | — | — |
| 6 | `page_cursor` | 此次分頁請求的游標；未使用游標時為空字串。 | TEXT | NO | '' | — | — |
| 7 | `next_page_cursor` | 外部來源回報的下一頁游標。 | TEXT | YES | — | — | — |
| 8 | `page_number` | 此工作在同一任務分頁中的頁次，從 0 起算。 | INTEGER | NO | 0 | — | — |
| 9 | `task_json` | 執行此項目所需的任務參數 JSON。 | TEXT | NO | '{}' | — | — |
| 10 | `payload_json` | 此項目已取得、供後續彙整與正式寫入使用的結果 JSON。 | TEXT | YES | — | — | — |
| 11 | `status` | 工作狀態：pending 待處理、processing 處理中、done 已完成或 failed 失敗。 | TEXT | NO | 'pending' | — | — |
| 12 | `attempt_count` | 此項目被領取處理的累計次數。 | INTEGER | NO | 0 | — | — |
| 13 | `last_error` | 此項目最近一次處理失敗的錯誤訊息。 | TEXT | YES | — | — | — |
| 14 | `lease_token` | 領取此項目的租約識別碼，用於確認更新操作的擁有權。 | TEXT | YES | — | — | — |
| 15 | `lease_expires_at` | 項目租約到期時間，逾期後可重新領取。 | TEXT | YES | — | — | — |
| 16 | `created_at` | 項目首次建立的時間。 | TEXT | NO | — | — | — |
| 17 | `updated_at` | 項目最後更新的時間。 | TEXT | NO | — | — | — |
| 18 | `completed_at` | 項目完成或失敗結案的時間。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `run_id` | `tdcc_sync_runs` | `id` | NO ACTION | CASCADE |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_tdcc_sync_run_items_claim` | 否 | 否 | `run_id`, `status`, `lease_expires_at`, `created_at` | `CREATE INDEX idx_tdcc_sync_run_items_claim<br>  ON tdcc_sync_run_items (run_id, status, lease_expires_at, created_at)` |
| `idx_tdcc_sync_run_items_account` | 否 | 否 | `run_id`, `account_id`, `task_type`, `page_number` | `CREATE INDEX idx_tdcc_sync_run_items_account<br>  ON tdcc_sync_run_items (run_id, account_id, task_type, page_number)` |

#### DDL

```sql
CREATE TABLE "tdcc_sync_run_items" (
  id TEXT NOT NULL PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES "tdcc_sync_runs" (id) ON DELETE CASCADE,
  task_type TEXT NOT NULL,
  task_key TEXT NOT NULL DEFAULT '',
  account_id TEXT,
  page_cursor TEXT NOT NULL DEFAULT '',
  next_page_cursor TEXT,
  page_number INTEGER NOT NULL DEFAULT 0,
  task_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(task_json)),
  payload_json TEXT CHECK (payload_json IS NULL OR json_valid(payload_json)),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'done', 'failed')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  lease_token TEXT,
  lease_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  UNIQUE (run_id, task_type, task_key, page_cursor)
)
```

### `tdcc_sync_runs`

> 用途：集保 e 存摺跨 Queue invocation 執行的持久化同步記錄與接續狀態。
> 注意：不同同步 scope 共用同一連接器的有效執行限制；敏感認證與 session 分別加密保存，promoted_at 用於避免重送時重複寫入正式資料。

#### Columns

| 順序 | 欄位 | 意義 | SQLite type | 可為 NULL | 預設值 | PK 順序 | Generated |
| ---: | --- | --- | --- | :---: | --- | ---: | --- |
| 1 | `id` | 此次集保同步執行的識別碼。 | TEXT | NO | — | 1 | — |
| 2 | `connector_id` | 連接器識別碼，固定為 tdcc。 | TEXT | NO | 'tdcc' | — | — |
| 3 | `trigger` | 啟動來源：manual 手動同步或 scheduled 排程同步。 | TEXT | NO | — | — | — |
| 4 | `scope` | 同步範圍：all 全部、investments 持倉、bank 銀行資料或 trades 投資交易。 | TEXT | NO | 'all' | — | — |
| 5 | `sync_job_id` | 對應的 sync_jobs 工作；工作刪除時設為 NULL。 | TEXT | YES | — | — | — |
| 6 | `scheduled_batch_id` | 所屬排程同步批次；手動同步或批次刪除時為 NULL。 | TEXT | YES | — | — | — |
| 7 | `settings_version` | 此次執行使用的連接器設定更新時間，用於檢查設定版本是否仍一致。 | TEXT | YES | — | — | — |
| 8 | `phase` | 目前同步階段：initialize、snapshot、positions、bank、investments、trades、promote 或 finalize。 | TEXT | NO | 'initialize' | — | — |
| 9 | `status` | 同步狀態：queued、initializing、processing、promoting、completed、failed 或 needs_user_action。 | TEXT | NO | 'queued' | — | — |
| 10 | `encrypted_config` | 此次執行保存的加密認證設定。 | TEXT | YES | — | — | — |
| 11 | `encrypted_session` | 此次執行保存的加密外部連線 session。 | TEXT | YES | — | — | — |
| 12 | `session_json` | 舊版原型保留的 session JSON 相容欄位；僅在缺少 encrypted_session 時讀取，現行寫入使用 encrypted_session，不保存明文 token。 | TEXT | YES | — | — | — |
| 13 | `total_item_count` | 此次執行已建立的工作項目總數。 | INTEGER | NO | 0 | — | — |
| 14 | `pending_item_count` | 尚待處理的工作項目數。 | INTEGER | NO | 0 | — | — |
| 15 | `processing_item_count` | 已領取且正在處理的工作項目數。 | INTEGER | NO | 0 | — | — |
| 16 | `done_item_count` | 已完成的工作項目數。 | INTEGER | NO | 0 | — | — |
| 17 | `failed_item_count` | 已標記失敗的工作項目數。 | INTEGER | NO | 0 | — | — |
| 18 | `session_refresh_count` | 此次執行重新建立 session 的累計次數。 | INTEGER | NO | 0 | — | — |
| 19 | `last_error` | 此次執行最近一次失敗或需要使用者處理的錯誤訊息。 | TEXT | YES | — | — | — |
| 20 | `lease_owner` | 目前取得同步執行租約的執行者識別碼。 | TEXT | YES | — | — | — |
| 21 | `lease_expires_at` | 同步執行租約到期時間。 | TEXT | YES | — | — | — |
| 22 | `created_at` | 同步執行記錄建立的時間。 | TEXT | NO | — | — | — |
| 23 | `updated_at` | 同步執行記錄最後更新的時間。 | TEXT | NO | — | — | — |
| 24 | `promoted_at` | 暫存結果成功寫入正式金融資料表的時間。 | TEXT | YES | — | — | — |
| 25 | `completed_at` | 此次同步成功、失敗或需要使用者處理而結案的時間。 | TEXT | YES | — | — | — |

#### Foreign keys

| 欄位 | 參照表 | 參照欄位 | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `scheduled_batch_id` | `scheduled_sync_batches` | `id` | NO ACTION | SET NULL |
| `sync_job_id` | `sync_jobs` | `id` | NO ACTION | SET NULL |

#### Indexes

| Index | Unique | Partial | 欄位 | 定義 |
| --- | :---: | :---: | --- | --- |
| `idx_tdcc_sync_runs_one_active` | 是 | 是 | `connector_id` | `CREATE UNIQUE INDEX idx_tdcc_sync_runs_one_active<br>  ON tdcc_sync_runs (connector_id)<br>  WHERE status IN ('queued', 'initializing', 'processing', 'promoting')` |
| `idx_tdcc_sync_runs_completed` | 否 | 否 | `completed_at` | `CREATE INDEX idx_tdcc_sync_runs_completed<br>  ON tdcc_sync_runs (completed_at DESC)` |

#### DDL

```sql
CREATE TABLE "tdcc_sync_runs" (
  id TEXT NOT NULL PRIMARY KEY,
  connector_id TEXT NOT NULL DEFAULT 'tdcc'
    CHECK (connector_id = 'tdcc'),
  trigger TEXT NOT NULL CHECK (trigger IN ('manual', 'scheduled')),
  scope TEXT NOT NULL DEFAULT 'all'
    CHECK (scope IN ('all', 'investments', 'bank', 'trades')),
  sync_job_id TEXT REFERENCES "sync_jobs" (id) ON DELETE SET NULL,
  scheduled_batch_id TEXT REFERENCES "scheduled_sync_batches" (id) ON DELETE SET NULL,
  settings_version TEXT,
  phase TEXT NOT NULL DEFAULT 'initialize'
    CHECK (phase IN (
      'initialize', 'snapshot', 'positions', 'bank', 'investments',
      'trades', 'promote', 'finalize'
    )),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN (
    'queued', 'initializing', 'processing', 'promoting',
    'completed', 'failed', 'needs_user_action'
  )),
  -- The run retains the encrypted provider state it was initialized with.
  -- It is never exposed in an API response or log.
  encrypted_config TEXT,
  encrypted_session TEXT,
  session_json TEXT CHECK (session_json IS NULL OR json_valid(session_json)),
  total_item_count INTEGER NOT NULL DEFAULT 0,
  pending_item_count INTEGER NOT NULL DEFAULT 0,
  processing_item_count INTEGER NOT NULL DEFAULT 0,
  done_item_count INTEGER NOT NULL DEFAULT 0,
  failed_item_count INTEGER NOT NULL DEFAULT 0,
  session_refresh_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  lease_owner TEXT,
  lease_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  promoted_at TEXT,
  completed_at TEXT
)
```

## Other database objects

目前沒有 view 或 trigger。

## Migration history

Migration 是 schema 演進的 source of truth；若要了解某欄位的變更原因，請從對應 migration 檔案與 Git history 追查。

- [`0001_initial.sql`](../apps/worker/migrations/0001_initial.sql)
- [`0002_bank_account_credit.sql`](../apps/worker/migrations/0002_bank_account_credit.sql)
- [`0003_sync_jobs.sql`](../apps/worker/migrations/0003_sync_jobs.sql)
- [`0004_sync_job_defaults.sql`](../apps/worker/migrations/0004_sync_job_defaults.sql)
- [`0005_sinopac_sync_job.sql`](../apps/worker/migrations/0005_sinopac_sync_job.sql)
- [`0006_sinopac_app_json_cleanup.sql`](../apps/worker/migrations/0006_sinopac_app_json_cleanup.sql)
- [`0008_default_sync_schedule.sql`](../apps/worker/migrations/0008_default_sync_schedule.sql)
- [`0009_weekly_sync_weekday.sql`](../apps/worker/migrations/0009_weekly_sync_weekday.sql)
- [`0010_bank_transaction_preferences.sql`](../apps/worker/migrations/0010_bank_transaction_preferences.sql)
- [`0011_classification_rule_actions.sql`](../apps/worker/migrations/0011_classification_rule_actions.sql)
- [`0012_sync_staging_and_query_indexes.sql`](../apps/worker/migrations/0012_sync_staging_and_query_indexes.sql)
- [`0013_invoice_transaction_preferences.sql`](../apps/worker/migrations/0013_invoice_transaction_preferences.sql)
- [`0014_bank_transaction_status.sql`](../apps/worker/migrations/0014_bank_transaction_status.sql)
- [`0015_push_notifications.sql`](../apps/worker/migrations/0015_push_notifications.sql)
- [`0016_scheduled_sync_notification_batches.sql`](../apps/worker/migrations/0016_scheduled_sync_notification_batches.sql)
- [`0017_taishin_sync_job.sql`](../apps/worker/migrations/0017_taishin_sync_job.sql)
- [`0018_esun_credit_transaction_signs.sql`](../apps/worker/migrations/0018_esun_credit_transaction_signs.sql)
- [`0019_rename_other_classification.sql`](../apps/worker/migrations/0019_rename_other_classification.sql)
- [`0020_connector_cursor_secret_cleanup.sql`](../apps/worker/migrations/0020_connector_cursor_secret_cleanup.sql)
- [`0021_ctbc_sync_job.sql`](../apps/worker/migrations/0021_ctbc_sync_job.sql)
- [`0023_disable_unconfigured_sync_jobs.sql`](../apps/worker/migrations/0023_disable_unconfigured_sync_jobs.sql)
- [`0024_manual_asset_currency.sql`](../apps/worker/migrations/0024_manual_asset_currency.sql)
- [`0025_bank_time_deposit.sql`](../apps/worker/migrations/0025_bank_time_deposit.sql)
- [`0026_obank_sync_job.sql`](../apps/worker/migrations/0026_obank_sync_job.sql)
- [`0027_scheduled_sync_reports.sql`](../apps/worker/migrations/0027_scheduled_sync_reports.sql)
- [`0028_einvoice_durable_runs.sql`](../apps/worker/migrations/0028_einvoice_durable_runs.sql)
- [`0029_scheduled_sync_manual_recovery.sql`](../apps/worker/migrations/0029_scheduled_sync_manual_recovery.sql)
- [`0030_hncb_sync_job.sql`](../apps/worker/migrations/0030_hncb_sync_job.sql)
- [`0031_tdcc_durable_runs.sql`](../apps/worker/migrations/0031_tdcc_durable_runs.sql)
- [`0032_tdcc_bank_transaction_identity_cleanup.sql`](../apps/worker/migrations/0032_tdcc_bank_transaction_identity_cleanup.sql)
- [`0033_tdcc_stale_identity_cleanup.sql`](../apps/worker/migrations/0033_tdcc_stale_identity_cleanup.sql)
- [`0034_skbank_sync_job.sql`](../apps/worker/migrations/0034_skbank_sync_job.sql)
- [`0035_tdcc_late_identity_reconciliation.sql`](../apps/worker/migrations/0035_tdcc_late_identity_reconciliation.sql)
- [`0036_firstbank_sync_job.sql`](../apps/worker/migrations/0036_firstbank_sync_job.sql)
- [`0037_activity_time_precision.sql`](../apps/worker/migrations/0037_activity_time_precision.sql)
- [`0038_add_default_classification_categories.sql`](../apps/worker/migrations/0038_add_default_classification_categories.sql)
- [`0039_add_default_classification_rules.sql`](../apps/worker/migrations/0039_add_default_classification_rules.sql)
- [`0040_bank_transaction_day_index.sql`](../apps/worker/migrations/0040_bank_transaction_day_index.sql)
- [`0041_time_deposit_lifecycle.sql`](../apps/worker/migrations/0041_time_deposit_lifecycle.sql)
- [`0042_bank_transaction_lifecycle.sql`](../apps/worker/migrations/0042_bank_transaction_lifecycle.sql)
- [`0043_merge_legacy_invoice_duplicates.sql`](../apps/worker/migrations/0043_merge_legacy_invoice_duplicates.sql)
- [`0044_text_primary_keys_not_null.sql`](../apps/worker/migrations/0044_text_primary_keys_not_null.sql)
- [`0045_preference_foreign_keys.sql`](../apps/worker/migrations/0045_preference_foreign_keys.sql)
- [`0046_transaction_self_foreign_keys.sql`](../apps/worker/migrations/0046_transaction_self_foreign_keys.sql)
- [`0047_sync_activity_details.sql`](../apps/worker/migrations/0047_sync_activity_details.sql)
- [`0048_kgibank_sync_job.sql`](../apps/worker/migrations/0048_kgibank_sync_job.sql)
- [`0049_cathay_credit_card_repairs.sql`](../apps/worker/migrations/0049_cathay_credit_card_repairs.sql)
- [`0049_megabank_sync_job.sql`](../apps/worker/migrations/0049_megabank_sync_job.sql)
- [`0050_ewallet_topup_transfer_rule.sql`](../apps/worker/migrations/0050_ewallet_topup_transfer_rule.sql)
- [`0050_nextbank_sync_job.sql`](../apps/worker/migrations/0050_nextbank_sync_job.sql)
- [`0051_bank_transaction_counterparty_account.sql`](../apps/worker/migrations/0051_bank_transaction_counterparty_account.sql)
- [`0051_rakuten_sync_job.sql`](../apps/worker/migrations/0051_rakuten_sync_job.sql)
- [`0052_own_accounts.sql`](../apps/worker/migrations/0052_own_accounts.sql)
- [`0053_investment_position_broker.sql`](../apps/worker/migrations/0053_investment_position_broker.sql)
- [`0054_activity_role_overrides.sql`](../apps/worker/migrations/0054_activity_role_overrides.sql)
- [`0055_spending_categories.sql`](../apps/worker/migrations/0055_spending_categories.sql)
- [`0056_merchant_aliases.sql`](../apps/worker/migrations/0056_merchant_aliases.sql)
- [`0061_ctbc_credit_card_accounts.sql`](../apps/worker/migrations/0061_ctbc_credit_card_accounts.sql)
- [`0062_invoice_carrier.sql`](../apps/worker/migrations/0062_invoice_carrier.sql)
- [`0063_activity_notes_excluded_role.sql`](../apps/worker/migrations/0063_activity_notes_excluded_role.sql)
- [`0064_ctbc_bill_paid_amount.sql`](../apps/worker/migrations/0064_ctbc_bill_paid_amount.sql)
- [`0066_invoice_currency.sql`](../apps/worker/migrations/0066_invoice_currency.sql)
- [`0067_simplify_spending_categories.sql`](../apps/worker/migrations/0067_simplify_spending_categories.sql)
- [`0068_investment_keywords_exclude_foundation.sql`](../apps/worker/migrations/0068_investment_keywords_exclude_foundation.sql)
- [`0069_donation_category.sql`](../apps/worker/migrations/0069_donation_category.sql)
- [`0070_budget.sql`](../apps/worker/migrations/0070_budget.sql)
- [`0071_budget_monthly_limit.sql`](../apps/worker/migrations/0071_budget_monthly_limit.sql)
- [`0072_ctbc_disable_schedule.sql`](../apps/worker/migrations/0072_ctbc_disable_schedule.sql)
- [`0073_activity_advances.sql`](../apps/worker/migrations/0073_activity_advances.sql)
- [`0074_cash_expenses.sql`](../apps/worker/migrations/0074_cash_expenses.sql)
- [`0075_merchant_paid_in_cash.sql`](../apps/worker/migrations/0075_merchant_paid_in_cash.sql)
- [`0076_investment_performance.sql`](../apps/worker/migrations/0076_investment_performance.sql)
- [`0077_hncb_disable_schedule.sql`](../apps/worker/migrations/0077_hncb_disable_schedule.sql)

## 程式碼導覽

- Feature-specific SQL：`apps/worker/src/features/*/repository.ts`
- 共用 D1 能力：`apps/worker/src/db/`
- 共用資料契約：`shared/`
