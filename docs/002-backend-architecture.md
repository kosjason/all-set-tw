# 後端架構與維護約定

後端執行於 Cloudflare Workers，使用 Hono 提供 API，並透過 Cloudflare D1、Browser Rendering、Workers AI、Cron Triggers 與 Queues 完成資料儲存、銀行登入、驗證碼辨識及排程同步。

目前後端採用 **feature-oriented Vertical Slice Architecture**。程式依業務功能分組，而不是將所有 Controller、Service、Repository 分別集中在全域目錄。

`apps/worker/src/index.ts` 是 Composition Root，只負責：

- 建立 Hono application。
- 註冊全域 middleware。
- 組裝各 feature routes。
- 設定統一錯誤處理。
- 提供前端靜態資源。
- 接收 Cloudflare scheduled event 與 Queue message batch。

入口檔不得放置 SQL、connector 實作或具體商業流程。

## 整體結構

```text
apps/
├── web/
└── worker/
    ├── src/
    │   ├── index.ts
    │   ├── features/
    │   │   ├── activity/
    │   │   ├── activity-notes/
    │   │   ├── activity-roles/
    │   │   ├── advances/
    │   │   ├── bank/
    │   │   ├── cards/
    │   │   ├── classification/
    │   │   ├── connectors/
    │   │   ├── dashboard/
    │   │   ├── exchange-rates/
    │   │   ├── inbox/
    │   │   ├── investments/
    │   │   ├── invoices/
    │   │   ├── manual-assets/
    │   │   ├── merchants/
    │   │   ├── net-worth/
    │   │   ├── notifications/
    │   │   ├── ocr/
    │   │   ├── own-accounts/
    │   │   └── sync/
    │   │       ├── manual-sync.ts
    │   │       ├── scheduling/
    │   │       └── reports/
    │   ├── sources/
    │   │   ├── types.ts
    │   │   ├── config-registry.ts
    │   │   ├── browser.ts
    │   │   └── <connectorId>/
    │   ├── db/
    │   │   └── schema/
    │   ├── middleware/
    │   └── platform/
    ├── migrations/
    ├── schema-metadata.json
    ├── seeds/
    └── tests/
        ├── sources/
        ├── db/
        ├── features/
        ├── helpers/
        ├── middleware/
        └── platform/

shared/
├── package.json
├── tsconfig.json
├── index.ts
├── financial-types.ts
├── api-types.ts
├── bank-api.ts
├── connector-catalog.ts
└── activity-*.ts
```

npm workspaces 僅保留 Web、Worker 與根目錄的 `shared/`。`shared/` 以 `@taiwan-fin-hub/shared` 提供跨前後端共用的型別、契約與純邏輯。資料庫與連接器是 Worker 內部模組，共用相依宣告與型別檢查；透過目錄維持資料存取、外部協定與平台 adapter 的責任分工。

## 相依方向

```mermaid
flowchart TD
    Index["apps/worker/src/index.ts"]
    Middleware["middleware"]
    FeatureRoute["feature/route.ts"]
    FeatureService["feature/service.ts"]
    FeatureRepository["feature/repository.ts"]
    SourceSync["sources/<connectorId>/sync.ts"]
    WorkerConnector["sources/<connectorId>/connector.ts"]
    SyncPersistence["features/sync/persistence.ts"]
    Platform["platform"]
    Shared["@taiwan-fin-hub/shared"]
    Connectors["sources/<connectorId>/protocol.ts / client"]
    DB["apps/worker/src/db"]
    D1["Cloudflare D1"]
    Browser["Browser Rendering / Workers AI"]

    Index --> Middleware
    Index --> FeatureRoute

    Middleware --> Platform
    FeatureRoute --> Platform
    FeatureRoute --> FeatureService
    FeatureService --> FeatureRepository
    FeatureService --> SourceSync
    FeatureService --> DB

    FeatureRepository --> DB
    FeatureRepository --> D1
    DB --> D1
    SourceSync --> WorkerConnector
    SourceSync --> Connectors
    SourceSync --> SyncPersistence
    SourceSync --> FeatureRepository
    SyncPersistence --> D1
    WorkerConnector --> Browser
    WorkerConnector --> Connectors

    FeatureRoute --> Shared
    FeatureService --> Shared
    WorkerConnector --> Shared
    Connectors --> Shared
```

基本原則：

- `route.ts` 不直接撰寫 SQL。
- `repository.ts` 不處理 HTTP request、status code 或 Hono `Context`。
- `service.ts` 不回傳 Hono `Response`。
- feature 不得依賴其他 feature 的 `route.ts`。
- 跨 feature 的 service 呼叫應保持明確，避免形成循環相依。
- 不為了符合形式而建立空的 Service 或 Repository。
- 不建立通用 `BaseRepository` 或過度抽象的資料存取層。

## Feature 內部結構

複雜 feature 通常採用以下結構：

```text
features/<feature>/
├── route.ts
├── service.ts
├── repository.ts
└── 其他只屬於此 feature 的檔案
```

不是每個 feature 都必須包含全部三個檔案。簡單查詢可以只有 `route.ts` 與 `service.ts`；沒有資料庫操作時不需要建立 `repository.ts`。

### `route.ts`

HTTP adapter，負責：

- 宣告 API path 與 HTTP method。
- 定義 request schema。
- 使用 Zod 驗證 body、query 與 path parameters。
- 從 Hono `Context` 取得 binding、parameter 與已驗證資料。
- 呼叫 service。
- 將預期的 service error 轉換成 HTTP status 與穩定 error code。
- 組裝 response 與 pagination headers。

不應負責：

- 直接執行 SQL。
- 實作分類、計算或同步流程。
- 處理 connector protocol。
- 執行大型資料轉換。

### `service.ts`

Use case 與商業流程層，負責：

- 組合一個完整 use case。
- 執行商業驗證與計算。
- 協調 repository、connector 與其他 service。
- 控制資料同步流程。
- 定義可預期且可由 route mapping 的 error class。
- 將 repository row 轉換成 API 所需資料。
- 管理時間、ID、加密、cursor 與同步狀態。

Service 可以直接接受 `D1Database` 或 `Env`，不需要額外建立 Dependency Injection container。

若程式只是單純資料查詢，應維持簡單，不需要套用 DDD Aggregate、Value Object 或 Command Bus。

### `repository.ts`

Feature 專用的 D1 存取層，負責：

- 集中該 feature 使用的資料存取。
- 一般 CRUD 與查詢組合預設使用 `apps/worker/src/db` 的 Drizzle schema／client。
- 執行 query、insert、update、delete 與 upsert。
- 回傳 database row、affected row count 或存在性結果。
- 在仍需原生 statement 時，建立供 service 組合的 `D1PreparedStatement`。

過渡期 repository／service 仍接受 `D1Database`，在 repository 內呼叫 `createDrizzle(binding)`，不另建 DI container，也不建立跨 request／Queue invocation 的全域 client。TypeScript property 使用 camelCase，並明確對應既有 snake_case 欄位；回傳給 service／API 的 shape 由 selection 或 mapper 維持，不把 `$inferSelect` 當成 runtime validation。

複雜 expression、CTE、條件 upsert、跨檔案組成的原生 D1 batch，或轉換後無法保留語意的路徑，可繼續使用參數化 raw SQL，並在呼叫處註明原因。同一 batch 不得混用不相容的 Drizzle query object 與 `D1PreparedStatement`。

Repository 不應：

- 接收 Hono `Context`。
- 回傳 HTTP response。
- 決定 HTTP status code。
- 呼叫外部銀行或政府 API。
- 包含與資料存取無關的商業流程。

SQL 應放在使用它的 feature 附近。只有確實被多個 feature 共用的資料存取能力，才放入 `apps/worker/src/db`。

## 共用目錄責任

### `apps/worker/src/platform/`

Cloudflare Worker 與 HTTP 平台層，目前包含：

- Worker bindings 與 Hono binding types。
- Hono factory。
- API error response。
- Demo 唯讀模式。
- Cursor pagination 工具。
- Zod validation hook。
- Cloudflare Access JWT 驗證。
- 設定與加密工具。

`platform` 不得依賴任何具體 feature。

### `apps/worker/src/middleware/`

跨 route 的 HTTP middleware：

- `accessMiddleware`：驗證 Cloudflare Access 身分；Demo 模式略過登入。
- `demoReadOnlyMiddleware`：Demo 模式只允許安全的唯讀 method。
- `connectorContextMiddleware`：驗證 connector ID，並寫入 Hono variables。

Middleware 應只處理跨功能的 request concern，不應承擔 feature 商業邏輯。

### `apps/worker/src/sources/`

各銀行、集保與電子發票以資料來源為目錄歸屬。維護一家銀行時，在 `sources/<connectorId>/` 查找它的同步、登入、API client、解析與資料修復；依實際需要保留檔案，不要求每個來源有同一套檔案。

- `sync.ts`：讀取及解密設定、處理 challenge、呼叫 connector，組合共用 persistence 與來源 repository。
- `connector.ts`：需要 Browser Rendering、Puppeteer 或 Worker binding 的外部取資料 adapter；可以使用 `BROWSER` 或 `AI`，不直接讀寫 D1。
- `protocol.ts` 與 API client：設定 schema、外部協定、signing／encryption、parser、response normalization，以及不需要 Worker binding 的 connector。
- `repository.ts`、`authorizations.ts` 等：來源專用的資料修復、交易配對與存款生命週期。
- `run-repository.ts`：電子發票與集保的 durable run／item、進度、session 與處理 lease。

實體目錄集中不改變相依邊界：`sync.ts` 可依賴 connector、protocol、client、repository 與明確的共用 service；protocol／client 不得依賴 Hono、D1、Worker `Env`、adapter 或同步流程，也不得直接寫入資料庫。來源之間不引用彼此的內部實作。

`sources` 根目錄只保留跨來源使用的能力：`browser.ts` 管 browser acquisition、capacity 錯誤、登入前頁面停滯復原與有期限的 session 清理，`types.ts` 定義後端 `Connector`／`SyncResult`，`sync-window.ts` 與 `credit-card-status.ts` 提供共同 policy／判斷。`config-registry.ts` 直接引用各來源的純 schema，供設定 feature 使用；同步 handler 仍由 `features/sync/registry.ts` 組裝。Worker 與測試直接引用來源檔案，不建立跨來源的實作匯出入口。

Browser 登入前復原最多三次嘗試，只包住頁面與驗證碼準備；OCR、送出登入與資料查詢留在來源 adapter，政策細節見 `docs/004-connector-development.md`。

### `shared/`

前端、Worker 與 connector 共用的穩定契約及純邏輯，包括：

- 金融資料型別。
- `ConnectorId` 與支援清單。
- API success/error contract。
- 銀行與信用卡帳單 API response contract。
- 活動配對、去重、排序與資料組裝。

不得將 Hono `Context`、D1 row 或 Puppeteer object 放入共用契約。

`index.ts` 只提供匯出；金融正規化資料、API 型別與 connector catalog 分別維護於 `financial-types.ts`、`api-types.ts`／`bank-api.ts` 與 `connector-catalog.ts`。銀行 route 的帳單回傳以 `satisfies` 檢查共用 response 契約；此契約描述現有 JSON 的 nullable 欄位與帳單數值 flag，與 connector 的正規化資料及 repository row 各自獨立。fork 的 `/api/bank` 交易另帶經濟角色、商家、對方帳戶與卡片末四碼等欄位，前端型別仍定義於 `apps/web/src/data/bank/types.ts`，`/api/bank` 尚未以 `BankDataResponse` 檢查；收斂前兩處欄位要同步維護。

### `apps/worker/src/db/`

真正跨 feature 使用的 D1 基礎能力，目前主要包括：

- `createDrizzle(binding)`：以當次 request／Queue 的 D1 binding 包成 Drizzle client，關閉 query／parameter logging。不是連線池或 DbContext。
- `schema/`：依業務領域描述現有業務表；SQL migrations 仍是 schema 權威。
- Connector settings（Drizzle CRUD，保留既有 ID、建立時間與 sync cursor）。
- `sanitizeDatabaseError(error)`：在設定存取、API 與通知 log 邊界移除 Drizzle query error 的 SQL、綁定參數及 cause。
- 加密設定與 sync cursor 狀態。
- Sync job、schedule 與 lock。

Drizzle 型別只留在 DB 與 Worker repository 層。`shared`、前端及來源的 protocol／client／connector 不依賴 ORM。日期維持既有 TEXT string，金額與 JSON／flag 語意不因導入而改寫。

Feature-specific 查詢應放在 feature 的 `repository.ts`，而不是持續擴大 `apps/worker/src/db/index.ts`。一般 repository 以 Drizzle 為預設寫法；sync job、run／item、排程、通知批次及報告的一般讀取，以及同步 lease 與獨立 run 狀態更新已使用 Drizzle。selection 維持既有 row shape、排序與 LEFT JOIN null；staging promotion 與 durable item 寫入的 statement composition 保留整組原生 D1 batch。

分類 repository 已轉換為 Drizzle；規則重排維持單一 batch，保留 NOCASE 分類唯一性、系統規則保護與 override conflict target。invoices、investments 與 bank 的一般列表／明細查詢已轉換為 Drizzle，保留游標分頁、LEFT JOIN null、pending／posted 可見性與 TEXT 日期邊界；銀行交易日條件維持可使用 `idx_bank_transactions_transaction_day`。dashboard、net-worth、activity 與 bank calculation／search 聚合已轉換為 Drizzle，保留計算值、跨來源去重、TEXT 日期與 activity search CTE；同步 lease／run 狀態更新以 Drizzle 保留單次條件 UPDATE 與 affected rows 判斷；staging promotion 保留原生 batch 的順序、計數 offset、finalize／cursor／cleanup 原子邊界。保留 SQL 的範圍與測試見下方維護約定。

資料庫 schema 與預設資料必須透過：

```text
apps/worker/migrations/
```

管理，不得由 `GET` API 在執行期間自動建立，也不得對正式環境使用 `drizzle-kit push`。隔離 D1 整合測試以 Miniflare／workerd binding 按順序重播 migrations，不連線正式資料庫。

Schema 文件語意維護於 `apps/worker/schema-metadata.json`，以 `npm run db:schema:docs` 重新產生 `docs/database-schema.md`；Demo 種子資料位於 `apps/worker/seeds/demo.sql`。資料庫測試位於 `apps/worker/tests/db/`，由 `npm run test:backend` 一併執行。

### Drizzle 與原生 SQL 維護約定

一般 CRUD、篩選與 JOIN 優先使用 Drizzle；不為統一語法重寫已有測試的穩定 SQL。
複雜 CTE、window function、set-based upsert 或跨檔案組合的 D1 batch，
以可讀性與保留原子性為準，保留原生 SQL 並註明理由。

| 保留範圍                                            | 原因與驗證重點                                                                                                                                                              |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| staging JSON upsert、promotion 與 lifecycle 合併    | cursor／finalize／cleanup 必須在同一 batch。`persistence.test.ts`、`preference-fk-reconciliation.test.ts`、`drizzle-runtime.test.ts` 以隔離 D1 驗證去重、使用者決定與回滾。 |
| einvoice／TDCC durable item 寫入與 create-or-get    | 保留 item claim、JSON merge、計數、設定版本 CAS 及 partial unique conflict 處理。以共用 lease 與發票 promotion 核心案例驗證並行與重送。                                     |
| schedule／notification batch／report 寫入及財務 CTE | 保留固定成員快照、notification claim、報告修復及跨資產最新值／缺幣計算；不因統一語法改變這些行為。                                                                          |

Lease acquisition／renewal 維持單次條件 UPDATE 與 affected rows 判斷，
不得拆成 SELECT 後 UPDATE；不得用循序 await 或 Promise.all 取代原子 batch。
查詢調整須保留 expression index 的可用性；涉及查詢效能時以 EXPLAIN QUERY PLAN 確認。

SQL migrations 是 schema 權威，由 Wrangler 管理套用與 migration ledger；
不導入 Drizzle Kit 生成／套用 migration 流程；fork 保留 `apps/worker/tests/db/schema.test.ts` 的 Drizzle schema parity 測試（以 `drizzle-kit/api` 比對 migration 後的結構與 Drizzle schema），新增或修改 schema 時兩邊要一致。
Schema 修改時依實際影響驗證 migration 與 FK、CHECK、generated column、unique 等約束。

Drizzle repository 整合測試使用 `apps/worker/tests/helpers/d1.ts` 的 Miniflare／workerd D1，
聚焦資料完整性、安全與 batch 回滾，不為一般 CRUD、row shape 或排序逐項建檔。
直接 import Drizzle 的 workspace 應自行宣告相依，不依賴 npm hoisting。

### 交易與發票偏好的參照完整性

`bank_transaction_preferences.transaction_id` 與
`invoice_transaction_preferences` 的 `invoice_id`／`transaction_id` 使用 FK，
刪除策略為 `NO ACTION`。合併資料須在同一 batch 先移轉或明確處理偏好，再刪除舊資料；
不得以 CASCADE 或自動清空交易 ID 抹除 linked／separate 決策。
玉山 lifecycle shadow、永豐及華南 legacy 比對與台新即時消費取代共用 `transaction-merge.ts`：
僅合併雙向唯一對應且發票配對、計算偏好、分類覆寫、經濟角色覆寫（`economic_role`）不衝突的交易。
在同一 promotion batch 移轉偏好、角色覆寫與交易引用後才刪除舊交易，保留決策及時間；
兩端相同的計算／分類／角色偏好保留新版既有資料；兩筆互標為重複的角色覆寫在合併後清除重複標記。
候選 SQL 內含銀行資料時以 bindings 傳入，不拼接字串。無對應、配對歧義或偏好衝突時，
保留原交易及設定；華南亦不再直接清除沒有對應的 legacy 資料。

0045 套用前須唯讀查核以下三種孤兒引用（包含 separate 的非 NULL transaction_id）：

```sql
SELECT 'bank_transaction_preferences.transaction_id' AS reference, COUNT(*) AS orphan_count
FROM bank_transaction_preferences p
WHERE NOT EXISTS (SELECT 1 FROM bank_transactions t WHERE t.id = p.transaction_id)
UNION ALL
SELECT 'invoice_transaction_preferences.invoice_id', COUNT(*)
FROM invoice_transaction_preferences p
WHERE NOT EXISTS (SELECT 1 FROM invoices i WHERE i.id = p.invoice_id)
UNION ALL
SELECT 'invoice_transaction_preferences.transaction_id', COUNT(*)
FROM invoice_transaction_preferences p
WHERE p.transaction_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bank_transactions t WHERE t.id = p.transaction_id);
```

有孤兒引用時先檢視來源與使用者決策，不自動刪除或補造父資料。
0045 以完整複製保留偏好及時間；有違規時 migration transaction 失敗回滾。
遠端套用前另確認 0044 的 NULL PK 前置條件、備份及隔離升級驗證。

### 交易自關聯

0046 為 `bank_transactions.transfer_peer_id` 與 `matched_transaction_id` 新增
指向同表 `id` 的 `NO ACTION` FK，並新增 transfer peer 索引；matched transaction
原有 partial unique index 保留。允許 NULL 與自我引用，不使用 CASCADE／SET NULL，
避免刪除父交易時改變 pending 可見性或定存計算排除。

Migration 在同一 transaction 暫存並重建兩張引用交易的 preferences 表，
保留所有交易、偏好、時間、generated column 及原有索引。孤兒引用會使升級回滾，
不自動補造父交易或清空配對。套用前備份並唯讀查核：

```sql
SELECT 'transfer_peer_id' AS reference, COUNT(*) AS orphan_count
FROM bank_transactions t
WHERE t.transfer_peer_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bank_transactions p WHERE p.id = t.transfer_peer_id)
UNION ALL
SELECT 'matched_transaction_id', COUNT(*)
FROM bank_transactions t
WHERE t.matched_transaction_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bank_transactions p WHERE p.id = t.matched_transaction_id);
```

一般 transaction promotion 以同一 statement 寫入交易及 transfer peer；永豐在
promotion 後更新授權配對，中信刪除副本前處理 matched reference，共用合併流程先移轉
兩種引用。未來若將相依交易拆成不同 statements，須先寫入被引用交易，
或在同一 batch 明確延後 FK 檢查並驗證回滾；同一 batch 本身不保證可任意排列。

### 交易對手帳戶與「我的其他帳戶」

`bank_transactions.counterparty_bank_code`／`counterparty_account_suffix` 保存來源可辨識的
轉帳對方（三碼代碼與帳號末五碼，CHECK 限制不得存完整帳號），由 connector 的
`counterpartyAccount` 經 record mapper 與 staged persistence 寫入；0049 以相同規則回填
國泰世華既有交易。代碼表與推導、遮罩、比對工具集中在 `shared/` 的 `taiwan-banks.ts`。

`features/own-accounts/` 提供 `GET/POST /api/own-accounts` 與
`PUT/DELETE /api/own-accounts/:id`，只接受三碼代碼、末 4–5 碼、種類與選填名稱；
重複的代碼＋末碼回傳 `409 OWN_ACCOUNT_EXISTS`，不存在回傳 `404 OWN_ACCOUNT_NOT_FOUND`。

比對在 `bank/service.ts` 的 `presentBankTransactions` 讀取時套用，不改寫交易或偏好，
所以新增、修改或刪除自有帳戶會回溯影響所有月份的活動、搜尋與收支統計。
同代碼且交易末五碼以登記末碼結尾才相符（信用卡帳戶的交易不比對），多筆相符取末碼較長者。
計算優先順序為：個別交易計算偏好（`bank_transaction_preferences`）→ 自有帳戶種類 →
分類規則的排除設定 → 預設卡費排除。`own_account` 一律排除收支，分類在沒有
個別覆寫、商家規則或使用者規則時標示為「轉帳」（`source = own_account`，`categoryId = other`）；
`unsynced_card` 代表看不到消費明細的卡片，轉入款項一律計入支出，分類標示為「繳卡費（名稱）」、
轉出為「卡片退款（名稱）」（`source = unsynced_card`，`categoryId = other`）。
帳戶互轉與年費減免的自動配對仍優先於自有帳戶分類。只有銀行名稱沒有帳號的轉帳
（如「轉帳 台新銀行 轉存款」）不做推測比對，需以分類規則或個別交易排除。

### 活動經濟角色與月收支 summary

每筆銀行／信用卡交易與電子發票都有讀取時推導的經濟角色，推導函式集中在
`shared/` 的 `economic-role.ts`（純函式）。與自有帳戶比對相同，角色不改寫交易或發票，
規則、分類或自有帳戶變動後過去月份自動重算；只有使用者 override 存在
`activity_role_overrides`（0054）。

- `economicRole`：`spending`（消費，信用卡退款以正數沖減）、`income`、`own_transfer`
  （自有帳戶互轉、電支儲值，以及被排除計算且沒有其他角色依據者）、`investment`、
  `card_payment`（繳已同步信用卡：銀行端扣款與卡片端繳款入帳）、`excluded`（「不計入」：
  沒有實際付款、已退款作廢、測試等；0063 起）、`advance`（代墊：幫別人付、等對方還）與
  `reimbursement`（收回代墊：對方還的錢；0073 起）。`excluded` 只來自使用者 override 或作廢發票；
  `advance`／`reimbursement` 只來自使用者 override，且必須帶 `counterparty`（對象，API 以
  `normalizeAdvanceCounterparty` 正規化為 NFKC、去頭尾空白、合併連續空白，1–40 字；其他角色帶
  對象回 400 `INVALID_COUNTERPARTY`）。這三個角色分類規則與商家規則都不能指定
  （`RULE_ECONOMIC_ROLES`，API 回 400）。
- 代墊與收回代墊不計入收入、消費、本月可花與週回顧；月 summary 在重複判斷之後另計
  `advanceAmount`／`advanceCount`（付出為正、代墊退款沖減）與 `reimbursementAmount`／
  `reimbursementCount`。套用 override 後活動帶 `advanceCounterparty`。
  `features/advances`（`GET /api/activity/advances`）以 `summarizeAdvances` 依對象（不分大小寫）
  彙總全期間（自最早一筆代墊的前一個月起，最多 36 個月）的待收回餘額：
  `receivableDelta = −帶正負號金額`，依幣別分開不換匯，負數表示對方多給。沿用
  `loadRoleActivities` 的發票配對與即時消費去重，口徑與月 summary 一致。
- 代墊仍是一筆實際付款：發票自動配對接受角色為 `advance` 的交易（含舊的排除計算設定），
  避免發票被當成另一筆消費；使用者先在發票上設代墊、之後配對到刷卡時，
  `carryInvoiceAdvancesToTransactions` 在讀取時把代墊與對象帶到該交易（月份與搜尋兩條路徑都套用；
  只帶 `advance`；交易自己有 override 時以交易為準）。帶過去的交易 `roleReason = invoice_override`，
  從交易「恢復自動判斷」時前端刪除的是發票上的設定（`matchedInvoiceId`）；已配對但自己有
  override 的發票仍可修改或恢復；商家規則不會覆蓋。有歧義的發票判斷同樣把
  代墊刷卡視為候選。信用卡未出帳與帳單推估把 `advance` 與 `spending` 一起計入（卡費仍要繳）。
  匯出的活動帶 `advanceCounterparty`（遮蔽長數字）。
- 即時消費入帳時，使用者在舊交易上的角色（含代墊對象）與備註會搬到新交易：共用的
  `transaction-merge.ts` 合併欄位清單含 `counterparty`，兩邊都有角色時角色與對象都相同才合併；
  永豐、玉山（未入帳搬到已入帳）與中信（已入帳那筆刪除、搬到保留的那筆）以
  `carryRoleOverrideAndNoteStatements` 搬移：兩邊都有角色時以 `updated_at` 較新者為準、備註不同時
  合併；中信刪除已入帳那筆前，也把其他 override 指向它的 `duplicate_of` 改指保留的那筆。
  共用合併以不分大小寫比對兩邊的對象。
- 現金支出（`cash_expenses`，0074；`features/cash-expenses`：`POST /api/cash-expenses`、
  `PUT`／`DELETE /api/cash-expenses/:id`）是使用者手動記的現金消費：台北日期（不晚於今天）、
  1–1,000 萬的整數新台幣、消費分類（系統頂層消費分類或已存在的 `user:*`，收入與未分類回 400
  `INVALID_CATEGORY`）與選填說明（NFKC、合併空白，1–100 字）。錯誤訊息直接顯示在記帳對話框，因此用中文。
  `GET /api/cash-expenses/frequent` 是記帳對話框的「常用」：最近 90 天（台北日期）有說明的現金支出，
  依說明、金額與分類合併，記過越多次越前面、同次數時最近的在前，最多 8 個（`FrequentCashExpense`）。
  `loadRoleActivities` 以 `cashExpenseActivityItem` 把現金支出列為 `source = cash` 的活動（一律為已確認的
  消費，`roleReason = cash_expense`，分類即使用者指定的分類，沒有商家、備註與角色 override）。
- 提款仍先計入消費：`shared/cash-expenses.ts` 的 `isCashWithdrawalPool` 認定銀行帳戶（非信用卡）的台幣
  提款（文字符合 `CASH_WITHDRAWAL_PATTERN`，不含手續費）、角色為消費、不是重複、分類為「其他」或未分類者為可細分的
  提款；使用者把提款歸到具體分類、改成代墊或轉帳時不細分。`allocateCashExpenses` 在讀取時把現金支出
  分配到提款：先扣同月份的提款（由早到晚），不夠再扣上個月剩下的（由晚到早），仍不夠的部分照常計入消費；
  分配不落地。可細分的提款帶 `cashWithdrawal: { allocated, remaining }`，月 summary 與
  `activitySpendingEntries`（本月可花、週回顧）只把 `remaining` 計入消費（全部細分後不再列入消費明細），
  現金支出依自己的分類計入：扣同月份的提款時該月消費總額不變；扣到上個月的提款時，上個月的「其他」
  減少、這個月照常計入（兩個月合計不變，已過去月份的數字會事後變動）。每月的提款只會被當月與下個月的現金支出扣，
  `loadRoleActivities` 在下個月有現金支出、或有任何商家勾選「這家都付現金」時多載入下個月的活動再分配，
  輸出仍只保留指定月份。
  匯出的活動列出 `source = cash`（帳戶「現金」）並在提款上附 `cashWithdrawal`。全歷史搜尋與
  「銀行／信用卡／發票」原始紀錄分頁不含現金支出。
- 商家規則「這家都付現金」（`merchant_aliases.paid_in_cash`，0075；`PUT /api/merchants/:merchantKey`
  帶 `paidInCash`，其他規則欄位保留）：annotate 在該商家的發票上標 `merchantPaidInCash`；
  `isCashPaidInvoice` 認定沒有配對到交易（`matchStatus = unmatched`，含使用者選分開記錄）、角色為消費、
  不是重複的台幣發票視為現金付款，在 `allocateCashExpenses` 中與手記的現金支出一樣從提款扣。
  發票本身照常依分類計入消費，因此同一筆現金不會在提款與發票各算一次。等待刷卡、有歧義或已配對的
  發票不扣；匯出的這類發票帶 `paidInCash: true`。
- `reviewStatus`：`auto`／`confirmed`（使用者 override、個別計算設定、發票配對決策）／
  `needs_review`。與角色正交。
- `duplicateOf`：`{ kind: "bank_transaction" | "invoice", id }` 或 `null`；重複的活動仍列出，
  但不計入任何金額。
- `investmentEventKind`：`buy`／`sell`／`dividend`／`null`。銀行端只以文字判斷股利；
  投資交易明細以交易名稱判斷；無法可靠判斷時為 `null`。
- `roleReason`：判定依據（`override`、`calculation_preference`、`own_account`、`unsynced_card`、
  `auto_transfer`、`card_payment`、`possible_unsynced_card`、`ewallet_topup`、`merchant_rule`、`rule`、
  `category`、`excluded`、`sign`、`invoice`、`invoice_matched`、`invoice_learned`、`invoice_ambiguous`、`invoice_awaiting_card`、
  `invoice_voided`、`trade`），只供說明與除錯。`roleReason = excluded` 是舊的「不計入收支」設定
  （角色為 `own_transfer`），與 `excluded` 角色無關。

銀行／信用卡交易的推導順序（先符合者為準）：

| 順序 | 條件                                                                               | 角色                                                             | reviewStatus                                   |
| ---: | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------- |
|    1 | 使用者 override                                                                    | override 指定                                                    | `confirmed`                                    |
|    2 | 個別交易設為「不計入」                                                             | 繳卡費文字或信用卡繳費規則 → `card_payment`，其餘 `own_transfer` | `confirmed`                                    |
|    2 | 個別交易設為「計入」                                                               | 規則角色 `investment` → `investment`，其餘依正負                 | `confirmed`                                    |
|    3 | 對方為「我的其他帳戶」`own_account`                                                | `own_transfer`                                                   | `auto`                                         |
|    3 | 對方為 `unsynced_card`                                                             | `spending`（看不到該卡明細，繳款即消費）                         | `auto`                                         |
|  3.5 | 商家規則（`merchant_aliases.economic_role`）                                       | 商家規則指定（`roleReason = merchant_rule`）                     | `confirmed`                                    |
|    4 | 帳戶互轉自動配對（`auto_transfer`）                                                | `own_transfer`                                                   | `auto`                                         |
|    4 | 信用卡端正數且為繳款文字（非退款／回饋）                                           | `card_payment`                                                   | `auto`                                         |
|    4 | 存款端 `system:bank:creditcard-payment` 或預設繳卡費文字，發卡銀行有已同步的信用卡 | `card_payment`                                                   | `auto`                                         |
|    4 | 存款端繳卡費，推不出發卡銀行或該行沒有已同步的信用卡                               | `card_payment`（`roleReason = possible_unsynced_card`）          | `needs_review`                                 |
|    4 | `system:bank:ewallet-topup`                                                        | `own_transfer`                                                   | `auto`                                         |
|    4 | 規則角色 `investment`（如 `system:bank:investment-keywords`）                      | `investment`                                                     | `auto`                                         |
|    4 | 規則角色 `income` 或收入子類分類（`income.*`，如薪資）                             | `income`                                                         | `auto`                                         |
|    4 | 其他規則角色（`own_transfer`、`spending`）                                         | 規則指定（`roleReason = rule`）                                  | `auto`                                         |
|    5 | 其他 `excludedFromCalculation`（定存互轉、分類規則排除、年費減免配對等）           | `own_transfer`                                                   | `auto`                                         |
|    6 | 其餘：存款正數 `income`；負數與信用卡正數（退款）`spending`                        | 依正負                                                           | 符合轉帳提示規則時 `needs_review`，否則 `auto` |

存款端繳卡費的發卡銀行先取交易對手銀行代碼，否則從描述與對方名稱找唯一提到的銀行
（`taiwanBankCodeFromText`，含「國泰」「中信」等俗稱；提到多家視為無法判斷）。已同步的發卡銀行
取自仍在同步的信用卡帳戶：`bank_code`、連接器對應代碼（`CONNECTOR_BANK_CODES`）或機構名稱。
已在「我的其他帳戶」登記為 `unsynced_card` 的對方仍依順序 3 算 `spending`。

已配對發票的商家規則角色在活動層合併到交易（以發票的商家 key 為準），順位與 3.5 相同。

電子發票：已與交易配對者 `duplicateOf` 指向該交易（金額以交易為準，使用者手動連結時
`confirmed`）；使用者選「分開記錄」者為 `spending`／`confirmed`；其餘未配對發票為 `spending`。
候選分數差距不足（`ambiguous`），或 ±3 天內有同金額、仍計為消費且未配對的 TWD 支出時，
標為 `needs_review`（`invoice_ambiguous`）。fork：發票金額至少 NT$100 時，刷卡早於發票 0–7 天
（發票晚開）也算，只載入當日的搜尋不延伸。依學過的晚開商家自動配對者原因為 `invoice_learned`
（規則見前端文件「發票配對」第 5 步）。信用卡載具發票等待刷卡交易時為
`invoice_awaiting_card`，超過 10 天才 `needs_review`。電支儲值是移轉、國外交易服務費不是消費本體，
都不作為發票的重複候選。同一筆消費重複開立的外幣發票（見下節「重複開立」），沒對到付款的那幾張
`duplicateOf` 指向代表這筆消費的發票（`kind = invoice`）、`needs_review`（`invoice_repeat`），不計入金額。
override 沒有指定 `duplicateOf` 時保留推導出的重複關係（重複開立亦同，override 只確認角色）；
要讓已配對或重複開立的發票單獨計算，使用發票配對的「分開記錄」。配對規則見下節。

作廢發票：`invoices` 讀取時由 raw 取出財政部狀態 `invoiceStatus`（`$.detail.invStatus`，其次
`$.invStatus`、`$.invoice.invStatus`）。`isVoidedInvoiceStatus` 判定：沒有狀態視為有效；含「作廢」
「註銷」「撤銷」「退回」（或 void／cancel）者，以及不含「開立」「確認」「正常」這類有效字樣的狀態，視為作廢。
作廢發票自動為 `excluded`（`roleReason = invoice_voided`、`reviewStatus = auto`、`matchStatus = unmatched`），
不參與配對與歧義判斷（不會吃掉同額的刷卡交易）；使用者 override 仍可改回其他角色。

### 發票與刷卡／銀行交易去重

同一筆消費可能同時出現在信用卡（或存款帳戶）與電子發票；summary 只能算一次。配對在讀取時
推導（`shared/` 的 `activity-matching.ts` `matchInvoicesToTransactions` 與
`invoice-dedupe.ts` `resolveInvoiceDedupe`），不寫入資料庫，刷卡交易晚到時下次讀取自然合併。

候選：手動連結與「分開記錄」優先；其餘只考慮仍計為消費（`economicRole` 為 `spending` 或未推導）、
未排除計算的 TWD 交易，排除電支儲值與國外交易服務費。同日完全同額可用任何消費（含信用卡未入帳的
正數授權）；跨日與非同額只接受負數支出。一般視窗 ±3 天（搜尋 0 天）。

評分（原始分數最高 1.3，回報的 `matchScore` 除以 1.3 正規化為 0–1；常數 `INVOICE_MATCH_SCORE`）：

| 項目 | 條件                                                                                                                                     | 分數             |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 金額 | 完全相同                                                                                                                                 | 0.5              |
| 金額 | 國外商家匯差（信用卡、差額 ≤ max(NT$30, 5%)、拉丁品牌相符）                                                                              | 0.3              |
| 金額 | 點數折抵：實付 < 發票、實付 ≥ 發票 80%、差額 ≤ NT$500，且商家強相符或信用卡載具                                                          | 0.3              |
| 日差 | 同日／1 天／2 天／3 天以上                                                                                                               | 0.3／0.2／0.1／0 |
| 商家 | `merchant-similarity.ts`：統編出現在描述、拉丁品牌（含別名）相符或中文名稱互相包含／共同子字串 ≥ 4 字為強；≥ 2 字且佔較短名稱 40% 為部分 | 0.2／0.1         |
| 載具 | 發票載具是這筆交易的已同步信用卡                                                                                                         | 0.3              |

外幣發票（`invoices.currency` 不是 TWD，見「外幣發票」）另走 `scoreForeignCurrencyEdge`，不適用上表的
完全同額與國外商家匯差：只與信用卡支出配對，刷卡日在發票日（台北時間）−1～+5 天
（`FOREIGN_INVOICE_DAYS_BEFORE`／`_AFTER`，搜尋 0 天），商家須相似（`merchant-similarity.ts`，例如
`Cloudflare Inc.` ↔ `CLOUDFLAREA3906`，none 不配），且

- 台幣刷卡：發票原幣以 `exchange_rates` 換算後，與刷卡金額相差 ≤ max(5%, NT$1)
  （`FOREIGN_INVOICE_AMOUNT_RATIO`，涵蓋匯率時間差與發卡行匯率；國外交易服務費另列一筆）；
  缺該幣別匯率時不自動配對；
- 同幣別的外幣刷卡：直接比原幣，相差 ≤ 1%（`SAME_CURRENCY_AMOUNT_RATIO`）。

金額以近似計 0.3，加上日差、商家與載具分數，沿用下述一對一指派。

重複開立：跨境電商偶爾對同一筆消費開出多張相同發票、只扣款一次。`invoiceRepeatGroups` 把同一賣方
（統編，否則正規化名稱）、同品項描述（`itemsKey`，raw `detail.details[].description` 依序串接、
NFKC／小寫／空白正規化）、同幣別與原幣金額、且在該組第一張 24 小時內（`INVOICE_REPEAT_WINDOW_HOURS`）的
外幣發票分成一組。只看外幣發票：國內發票常有同一家店隔天買同樣東西（每天一杯相同的飲料），不能視為
重複開立。選「分開記錄」的發票不入組。每組先只讓第一張參與配對，配到後才讓下一張找下一筆付款
（真的付了兩次時都配得到）。其餘發票的配對結果為 `repeat`：`matchStatus = ambiguous`（前端顯示
「疑似重複」）、`roleReason = invoice_repeat`、`duplicateOf` 指向已配對的那張（沒有付款紀錄時指向第一張，
第一張照常計入消費），summary 計入 `duplicateExcluded`，收件匣列為 `duplicate_ambiguous`。

一對一指派：每輪只看最高分且差距小於 `INVOICE_MATCH_MIN_MARGIN`（0.1）的候選邊，兩端都唯一者配對。
同日、完全同額、分數相同且為完全二分圖的一群（描述也無從區分）依 id 順序配對，因任何配法金額都相同；
其他衝突兩端都保留未配對，發票為 `ambiguous`。結果與輸入順序無關。

信用卡載具：發票的 `carrier_type` 不是手機條碼／自然人憑證／悠遊卡／一卡通（`NON_CARD_CARRIER_TYPES`），
且 `carrier_suffix` 為 4 位數字並等於某張已同步信用卡帳戶的 `account_last4` 時，該發票只與這張卡的交易配對，
日差視窗放寬到 5 天（入帳日可能晚於消費日）。因此載入範圍前後各多 `INVOICE_MATCH_CONTEXT_DAYS`（14）天（fork：學過的晚開發票與晚開提醒看刷卡早 0–7 天）。

`matchStatus`（`InvoiceMatchInfo`，另帶 `matchedTransactionId`、`matchScore`、`carrierCardSuffix`、`awaitingOverdue`）：

| matchStatus     | 意義                                                                                     | 金額                           |
| --------------- | ---------------------------------------------------------------------------------------- | ------------------------------ |
| `matched_card`  | 與信用卡交易合併（含手動連結）                                                           | 以刷卡為準，發票 `duplicateOf` |
| `matched_bank`  | 與存款帳戶交易合併                                                                       | 以交易為準，發票 `duplicateOf` |
| `awaiting_card` | 信用卡載具，但該卡交易尚未出現；超過 10 天（`INVOICE_AWAITING_CARD_DAYS`）`needs_review` | 暫時計入消費                   |
| `unmatched`     | 沒有候選（現金、未同步的付款方式），或使用者選「分開記錄」                               | 計入消費                       |
| `ambiguous`     | 有候選但無法唯一決定，`needs_review`                                                     | 暫時計入消費                   |
| `ambiguous`     | 重複開立（`invoice_repeat`）：同一筆消費的另一張發票已代表付款，`needs_review`           | 不計入，發票 `duplicateOf`     |

刷卡／銀行交易以 `matchedInvoiceId` 指回發票。`awaiting_card` 逾期以台北時間今天計算。

外幣發票：財政部明細對跨境電商發票帶 `detail.currency`（例如 USD），`invoices.amount` 與清單 API 金額是
截斷成整數的原幣（US$10.98 存成 10）。0066 以 virtual generated column 推導 `invoices.currency`（三碼
英文字母，其餘為 TWD）與 `invoices.original_amount`（`detail.amount`）。`invoices/service.ts` 以
`preciseInvoiceAmount` 決定原幣金額：明細總額有小數時採用（含品項外的稅額，例如品項 US$5、總額 US$5.25）；
明細總額也是整數時，品項金額加總有小數且截斷後一致者採用加總；其餘沿用總額或 `amount`。發票 DTO 帶
`currency`、原幣 `amount` 與 `itemsKey`。活動項目的外幣發票 `amount`／`currency` 為原幣，另帶
`amountTwd`（`exchange_rates` 換算、四捨五入到分，缺匯率為 `null`；銀行／信用卡項目也帶，TWD 等於
`amount`）；已配對外幣發票的刷卡項目以換算後台幣填 `invoiceAmount`，另帶 `invoiceCurrency` 與
`invoiceOriginalAmount`。summary、分類排行、匯出以台幣換算值計算，缺匯率時列入 `missingCurrencies`
（重複項目不計入金額，缺匯率也不影響完整性）；收件匣與商家列表的金額以 `amountTwd` 換算。

國外交易服務費的歸屬（`foreign-fee.ts` `attributeForeignTransactionFees`，活動層推導、不合併交易也不改
金額）：費用列（「國外交易服務費－479.00」「國外交易手續費」）找同一張卡、日期相差 ≤ 2 天的台幣支出：
描述帶原交易金額時金額須相等；沒有金額時以 1.5% 推算，四捨五入後相差 ≤ NT$1。多筆候選只留描述沒有
中文者；唯一時費用列帶 `foreignFeeOf`（原消費交易 id），並沿用原消費的分類（`categorySource = rule`）。
使用者或商家規則指定的分類、原消費未分類，以及找不到或有歧義時，費用維持原分類（手續費）。

`features/activity-roles/` 提供 override API：`GET /api/activity/role-overrides`、
`PUT /api/activity/role-overrides/:targetKind/:targetId`（body：
`{ "economicRole": "own_transfer", "duplicateOf": { "kind": "bank_transaction", "id": "…" } | null, "note"?: string | null }`）與
`DELETE` 同路徑。`economicRole` 可為 `excluded`（`activity_role_overrides` 的 CHECK 於 0063 以重建表放寬，
保留既有資料）。`note` 一併寫入活動備註（空字串或 `null` 刪除、省略不變更），回應另帶寫入後的 `note`。`targetKind` 只接受 `bank_transaction`／`invoice`；活動或 `duplicateOf` 不存在回傳
`404 ACTIVITY_NOT_FOUND`／`404 DUPLICATE_ACTIVITY_NOT_FOUND`，指向自己回傳 `400`，刪除不存在的
override 回傳 `404 ACTIVITY_ROLE_OVERRIDE_NOT_FOUND`。

`bank/service.ts` 的 `presentBankTransactions` 在每筆交易加上角色欄位（含 override），所以
`GET /api/bank` 與以它建構的活動列表都帶角色；`GET /api/activity/search` 的發票也套用推導與
override（搜尋只載入命中的日子，發票歧義判斷與配對一樣限同日，已配對發票仍併入交易顯示）。

`activity/summary-service.ts` 提供：

- `GET /api/activity/summary?month=YYYY-MM`、`?from=YYYY-MM&to=YYYY-MM`（最多 12 個月）或
  `?months=N`（1–12，以台北時間本月為終點）；未帶參數時為本月。回傳 `{ months: ActivityMonthSummary[] }`。
- `GET /api/activity/items?month=YYYY-MM`：該月活動（含角色；已配對發票以 `duplicateOf`
  列為獨立項目；投資交易明細為 `investment`）與該月 summary。發票項目帶 `matchStatus`、
  `matchedTransactionId`、`matchScore`；銀行／信用卡項目帶 `matchedInvoiceId`、`matchScore`。
  交易頁「總帳」分頁使用此 API。
- `GET /api/activity/sources?month=YYYY-MM&source=bank|card|invoice`：交易頁「銀行／信用卡／發票」
  分頁。回傳 `{ month, source, records, sourceCounts, dedupe, complete, incompleteReasons }`；
  `records` 為該來源的活動項目（`ActivitySourceRecord`，發票另帶 `carrierType`、`carrierSuffix`、
  `carrierCardSuffix`、`awaitingOverdue`），已合併的發票也列出；`sourceCounts` 為三個來源的筆數。
- `GET /api/activity/export?from=YYYY-MM&to=YYYY-MM`（最多 12 個月，`export-service.ts`）：給 LLM 分析用的
  精簡 JSON `{ from, to, currency, generatedAt, months, items }`。`months` 為每月 `ActivityMonthSummary`；
  `items` 每筆為 `{ date, source, amountTwd（帶正負號，缺匯率為 null）, currency, originalAmount?,
displayName, categoryId, categoryLabel, categorySource, economicRole, reviewStatus, note, itemsPreview,
account }`。不含內部 id、帳號、卡號與 raw：`account` 只由機構與帳戶名稱組成，分段卡號與 5 碼以上的
  連續數字改為「…末四碼」（「末五碼 12345」改為「末四碼 2345」）。已配對發票的重複項目與投資交易明細不列。

summary 只計入銀行、信用卡與發票；投資交易明細（集保、券商）只列示，金流以銀行端交割為準。
載入範圍前後各多 `INVOICE_MATCH_CONTEXT_DAYS` 天以完整配對跨月邊界的發票，月份以台北日期歸屬。
各欄位以 TWD 計：`income`、`spending`（消費淨額）、`investment`（投資淨流出）、`ownTransfer` 與
`cardPayment`（流出總額，流入不另計）、`saved = income − spending`、`needsReview`（筆數與絕對金額，
仍計入其角色欄位）、`duplicateExcluded`（重複而不計入的絕對金額）、`excludedAmount`／`excludedCount`
（`excluded` 角色的絕對金額與筆數；這些活動不計入任何其他欄位，包含 `needsReview`、`duplicateExcluded`、
`activityCount`、`dedupe` 與缺匯率判斷，但列表仍回傳）、`spendingByCategory`（頂層消費分類
id → 消費淨額，未分類為 `other`、使用者自訂分類歸入 `misc`）、`spendingBySubcategory`（指定的分類 id，
子類或只分到頂層時的頂層 id → 消費淨額）、`activityCount`，以及 `dedupe`（依發票日期歸月的
`invoicesMerged`、`invoicesUnmatched`、`invoicesAwaitingCard`、`invoicesAmbiguous`；沒有 `matchStatus`
的舊項目以 `duplicateOf`／`needs_review` 推得）。外幣以 `exchange_rates` 換算，缺匯率時該筆不計入並列出
`missingCurrencies`。`incompleteReasons` 列出不完整的原因，有任何原因時 `complete = false`：
`missing_exchange_rates`（缺匯率）、`classification_unavailable`（分類規則載入失敗，角色只能依正負）、
`role_overrides_unavailable`（override 載入失敗，未套用）、`own_accounts_unavailable`（自有帳戶載入
失敗）、`partial_sources`（有資料來源從月中以後才有資料）。資料載入問題套用到該次查詢的所有月份；
`partial_sources` 則逐月判斷：各來源的資料起點取最早一筆銀行／信用卡交易或電子發票的日期
（`listSourceCoverage`），起點晚於當月第 7 天（`SOURCE_COVERAGE_GRACE_DAYS`，存款帳戶月初可能沒有交易）
的來源列在該月的 `partialSources`。資料會一直累積，所以不是「最近幾個月才完整」，而是看較晚接上的
來源之前的月份。summary、單月活動、來源分頁與匯出都套用（`summarizeMonthsWithCoverage`），
前端不顯示這個原因（使用者選擇照常看已有的金額），匯出給 LLM 時仍看得到；
`bank/service.ts` 的 `loadBankRange` 回報這些問題，
`GET /api/bank` 維持原本的回應形狀。沒有角色欄位的舊項目沿用既有口徑（不計入者視為移轉，
其餘依正負）。淨流入不作為主要數字，也不計算預算。

### 活動備註

`activity_notes`（0063）保存使用者對單筆活動（`bank_transaction`／`invoice`）的備註，讓自己與 LLM 知道
原因（例如「跟朋友A買人民幣，存富邦華一」「GoDaddy SSL 自動續約，實際未扣款」）。與 override 相同是多型參照、
不設 FK，備註不影響任何金額。`features/activity-notes/` 提供：

- `PUT /api/activity/notes/:targetKind/:targetId`，body `{ "note": string }`：前後空白去除、換行統一為 `\n`，
  最多 1000 字；空字串刪除並回傳 `{ targetKind, targetId, note: null }`。活動不存在回 `404 ACTIVITY_NOT_FOUND`，
  超過字數或 `targetKind` 不合法回 `400 INVALID_REQUEST`。
- `DELETE` 同路徑：不存在回 `404 ACTIVITY_NOTE_NOT_FOUND`。
- `GET /api/activity/notes?month=YYYY-MM`：該月活動的備註（帶活動的台北日期 `date`）；省略 `month` 列出全部。

活動列表（`/api/activity/items`、`/api/activity/search`、`/api/activity/sources`、`/api/bank` 的交易）由
`merchants/annotate.ts` 批次載入備註，每筆帶 `note`（沒有為 `null`）與 `noteTarget`（備註實際存放的活動）。
已配對的交易與發票共用備註：自身沒有時沿用另一方；編輯時仍以活動自身為目標。活動搜尋的候選日 SQL 與
`activitySearchHaystack` 都比對備註文字。

### 商家模型與消費分類

分類只描述「錢花在哪」：收入、轉到自己帳戶、投資與繳卡費由經濟角色表達，不是分類。
分類 id、名稱、emoji 與顏色的正本在 `shared/` 的 `categories.ts`，資料庫
`classification_categories` 以相同 id 供 FK 參照（0055）。

- 消費分類只有 9 個頂層、沒有子類（0067 併成 9 類，2026-09 使用者回饋「分類太多太細，不知道選哪個」，並依使用者要求加入「捐款」）：
  `food` 🍜 餐飲（餐廳、便當、飲料、咖啡、超市、超商）、`transport` 🚇 交通（大眾運輸、計程車／叫車、油資、停車）、
  `housing` 🏠 居住（房租房貸、水電瓦斯、電信網路）、`shopping` 🛍️ 購物（日用品、服飾、網購）、
  `tech` 💻 3C 數位（3C 硬體、AI 訂閱、SaaS、雲端、網域、軟體）、`entertainment` 🎬 娛樂（電影、遊戲含 Steam、
  影音串流訂閱、旅遊）、`health` 🩺 醫療保險（醫療、藥局、保險）、`donation` 🙏 捐款（基金會、慈濟、家扶、世界展望會等）、`misc` 📌 其他（人情紅包、稅、手續費、
  學習進修、現金提領與其他無法歸類）。頂層本身就是完整的分類。收入子類 `income.salary`、`income.investment`、
  `income.other` 保留，只在收入角色使用，不出現在消費分類選單。`other` 是「未分類」（沿用舊 id），不是「其他」。
- 顏色依實體固定、不依排名：8 個有色分類依序使用已驗證類別色板的 8 色（`validate_palette`：淺色相鄰
  CVD ΔE 9.1、深色 8.4，皆通過），`misc`、`other` 與收入使用中性灰（`color.neutral = true`），圖例與排行必須
  有文字標籤。
- 0067 遷移：舊 id 全部對到 9 類——`food.*`→`food`、`transport.*`→`transport`、`housing.*`→`housing`、
  `shopping.*`→`shopping`、`tech.*`→`tech`、`lifestyle` 與 `lifestyle.subscriptions`、`lifestyle.entertainment`、`lifestyle.travel`→
  `entertainment`、`lifestyle.education`→`misc`、`health.*`→`health`、`social.donations`→`donation`、
  `social`／`social.gifts`、`fees*`、`misc.*`→`misc`，
  0055 以前遺留的 `education`／`fee`／`tax`→`misc`、`software`→`tech`、`insurance`→`health`、`utilities`→`housing`。
  `donation` 在 0067 建立（舊捐款引用直接落在 `donation`）；0069 只做冪等補齊（與「捐款」撞名的自訂分類
  改名並留紀錄、`donation` upsert、`misc` 排序），不改動任何商家規則或覆寫，使用者選「其他」的商家維持不變。
  涵蓋 `classification_overrides`、`classification_rules`（含系統規則）、`merchant_aliases` 與
  `classification_migration_notes.new_category_id`，再刪除舊分類列。
  summary 的 `spendingBySubcategory` 保留（指定的分類 id → 消費淨額），系統分類沒有子類後與
  `spendingByCategory` 相同，只有使用者自訂分類（`user:*`，在 `spendingByCategory` 歸入 `misc`）會分開列出。
- 0055 遷移：舊 `salary` → `income.salary`、`software` → `tech.software`；`transfer`／`investment` 的個別覆寫改寫成
  `activity_role_overrides`（`own_transfer`／`investment`，既有角色覆寫優先），使用者規則改為
  `economic_role` 規則；其餘舊系統分類對應到新 id 後刪除（未知的舊系統分類歸入 `misc`，`needs_attention = 1`）。
- 自訂分類（`is_system = 0`）在 0055、0067、0069 一律保留 id、名稱與所有引用（覆寫、規則、商家規則），
  成為自訂消費分類；只有與新系統分類撞名（NOCASE）者加註「（自訂）」（仍撞名再附 id），
  並寫入 `subject_type = 'category'` 的紀錄（`legacy_label` 原名、`new_label` 新名）。
- 系統規則在 0055 換成新版預設時保留使用者的調整：`enabled = 0` 沿用到同 id 與接替的拆分規則
  （例如 `system:bank:food-keywords` → `system:shared:drinks-keywords`／`dining-keywords`），`priority`
  與上游預設不同者保留；pattern 不是任何歷史上游預設者視為使用者改過，同 id 規則保留使用者的
  pattern（連同 field／operator），被移除的規則轉為使用者規則 `user:legacy-<舊 id 去掉 system:>`；
  兩者都寫入 `rule-pattern:<舊 id>` 紀錄（`legacy_pattern` 為保留的 pattern，`new_pattern` 為未套用的新版預設）。
- 以上紀錄都在 `classification_migration_notes`（`needs_attention = 1` 為需人工處理），
  由 `GET /api/classification/migration-notes` 讀取。
- 規則：`classification_rules.category_id` 與 `economic_role` 可只填其一，`amount_direction`
  限制只套用流入或流出。繳卡費（`system:bank:creditcard-payment`）、電支儲值
  （`system:bank:ewallet-topup`）與投資為角色規則；`system:bank:transfer-keywords` 沒有分類也沒有角色，
  作為「轉帳提示」。`target_type` 為 NULL 的規則也套用於發票賣方名稱；覆寫的 `target_type` 可為
  `bank_transaction` 或 `invoice`。

商家 key 由 `shared/` 的 `merchant.ts` 在讀取時推導：

- 發票有賣方統編時為 `ban:<8 碼統編>`（`invoices.seller_ban` 為 0056 由 raw payload 推導的
  virtual generated column，同步流程不變），否則為 `name:<正規化名稱>`。
- 銀行／信用卡：對方名稱優先，描述只有「信用卡消費」等通路字樣時改用另一欄。正規化包含 NFKC
  （全形轉半形）、去除「電支交易」與電支序號、6 位以上數字、「股份有限公司／有限公司／(股)」之後的
  分公司與門市字樣、尾端「門市／分店／店」（店種如「咖啡店」「早餐店」保留）與空白後的地名；
  英文刷卡描述只保留「BRAND *第一個明細字」；最後轉小寫並移除空白與標點。LINE Pay
  「連支＊X」「連加＊X」取 X 為商家並標記 `merchantPaymentMethod = line_pay`（街口、全支付同理）。
- 已配對的交易以發票的 key 為準（活動層計算）；交易自身的 key 仍用於別名與規則的次要比對。

`merchant_aliases`（0056）保存使用者的顯示名稱與商家規則。分類與角色即為商家規則，與角色推導相同，
在讀取時回溯套用到該商家所有活動，不改寫交易。分類優先序：個別覆寫 → 商家規則 → 使用者規則 →
系統規則 → 未分類；已配對的交易與其發票各自解析後取可信度較高者（同分時以發票賣方為準，個別覆寫
仍以交易為準），發票重複項目沿用交易的最終分類。

`features/merchants/` 提供：

- `GET /api/merchants?query=&months=3`：以活動列表同一套 key 彙總近 N 個月（1–12，預設 3）的
  筆數、TWD 消費淨額、最常見分類、付款方式與別名；另列出有別名但近期沒有活動的商家。
- `GET`／`PUT`／`DELETE /api/merchants/:merchantKey`（key 須 URL 編碼）。`PUT` body：
  `{ "displayName"?: string | null, "categoryId"?: string | null, "economicRole"?: role | null }`，
  省略的欄位保留原值；分類不存在回傳 `404 CATEGORY_NOT_FOUND`，刪除不存在者回傳 `404 MERCHANT_NOT_FOUND`。
- `POST /api/activity/categorize`：`{ targets: [{ kind, id, categoryId?, merchantKey? }], categoryId?,
applyToMerchant? }`，同一 D1 batch 寫入。`applyToMerchant = false` 寫入個別覆寫（`categoryId = null`
  移除覆寫）；`true` 時寫入商家規則並移除這些活動的個別覆寫。活動不存在回傳 `404 ACTIVITY_NOT_FOUND`。

活動列表（`/api/activity/items`、`/api/activity/search`、`/api/bank` 的交易）由
`merchants/annotate.ts` 以批次查詢（別名、品項、發票分類、覆寫歷史各一次）加上：
`merchantKey`、`displayName`（別名，否則清理後名稱）、`merchantName`（清理後名稱）、
`merchantPaymentMethod`、`itemsPreview`（發票或已配對發票前 3 個品項，去除條碼、數量與單位、折扣行）、
`categoryId`（新體系）、`categorySource`、`suggestedCategoryId`、`suggestionSource`、`note` 與 `noteTarget`。
`/api/bank` 為此載入交易日期前後 6 天的發票完成配對。

分類建議只提供給未分類（或只分到有子類的系統頂層分類，建議其子類；0067 起只有收入有子類）的消費與收入，重複、互轉、
自有帳戶與未同步卡片不提供。來源優先序：`merchant_history`（同商家個別覆寫最多的分類）→
`merchant_keywords`（`category-suggestions.ts` 的台灣常見商家關鍵字）→ `item_keywords`（品項關鍵字，
依金額加權、需占 40% 以上）→ 需依品項細分的商家（超商、百貨）的預設分類。`ai` 保留為來源值，
本版未實作。

`merchant_history`、`merchant_keywords`、`item_keywords` 的建議在讀取時直接成為 `categoryId`
（`AUTO_APPLY_SUGGESTION_SOURCES`），`suggestedCategoryId`／`suggestionSource` 仍保留作為說明。
`categorySource` 表示最終分類的來源：`user`（個別覆寫，含已配對發票的覆寫）→ `merchant_rule` →
`rule`（使用者規則與系統規則）→ `auto_suggestion`（自動套用的建議，前端標「自動」）→ `none`（未分類）。
個別覆寫、商家規則與使用者規則在建議之前決定分類，因此不會被自動建議取代。發票重複項目沿用交易的 `categorySource`。
summary 的 `spendingByCategory` 以套用後的分類計算。

商家關鍵字（皆對到 8 類）另涵蓋：飲品、飲料、茶飲、手搖、咖啡、豆花、冰（排除冰箱、冰櫃）、食堂、小吃、麵、飯、餐、
便當、早餐、鍋、燒肉、壽司、拉麵、牛排（排除牛排刀）、麥當勞、肯德基、摩斯、漢堡王、Popeyes、Subway、星巴克、路易莎、
cama、85度C → `food`（排除餐具、餐桌、餐椅、餐券、飯店、電鍋／電子鍋、鍋具、麵粉）；全家、7-ELEVEN、萊爾富、OK
等超商依品項判斷，判斷不出時為 `food`。付款平台排在所有品牌之前：Apple.com/bill、App Store、Google Play、
TradingView、Trend Micro／趨勢科技 → `tech`；LINE禮物 → `misc`（人情）。Steam 等遊戲平台 → `entertainment`。
無卡提款、ATM 提款、跨行提款與「提款」（不含提款卡、提款機）→ `misc`（現金提領，錢的去向未知；
使用者記的現金支出會從這類提款扣，見「經濟角色」的現金支出）。

活動搜尋（`GET /api/activity/search?q=`）比對原始文字、商家別名（別名對應的統編與名稱）、發票品項
名稱，並支援金額語法：`125`（金額等於或文字包含）、`>1000`、`>=`、`<`、`<=`、`=`、`100-200`，
可與文字並用（如 `咖啡 >100`），金額以絕對值比較。解析在 `shared/` 的 `activity-search.ts`，
候選日期的 SQL 與前端篩選共用同一語法。

### 信用卡帳單與繳款狀態

`features/cards/` 提供信用卡頁 API，契約型別在 `shared/` 的 `cards.ts`。帳單與繳款狀態都在
讀取時由 `credit_card_bills`、最新餘額快照與交易角色推導，不寫入任何資料。

- `GET /api/cards/summary`：依發卡行（信用卡帳戶的 `connector_id`，例如 `cathaybk`）分組。
  每組回傳本期帳單 `currentBill`（`billingPeriod`、`statementBalance`、`minimumPayment`、
  `paymentDueDate`、`statementClosingDate`、`paidAmount`、`remainingAmount`、`paymentStatus`、
  `minimumPaid`、`payments`、`daysUntilDue`）、未出帳 `unbilled`（`since`、`amount`、
  `pendingAmount`、`transactionCount`、`missingCurrencies`）、本期刷卡區間 `statementPeriod`、本期缺匯率外幣 `statementMissingCurrencies`、各卡 `cards`
  （含未出帳與本期帳單 `statementAmount`／`statementTransactionCount`）、資料來源 `source`
  （`mode = sync | manual_import`、最近成功時間與狀態）、`lastUpdatedAt`，以及
  `estimated`／`estimatedReasons`。頂層另有 `totals`（TWD 本期應繳、尚未繳、未出帳）與最近一個
  未繳清的截止日 `nextDue`。
- `GET /api/cards/:issuer/bills`：該發卡行近 12 期帳單（新到舊），每期同樣帶繳款狀態。
  `issuer` 不符格式回傳 `400 INVALID_REQUEST`，沒有該發卡行的信用卡回傳 `404 CARD_ISSUER_NOT_FOUND`。

帳單合併：同一發卡行同一期以 TWD 帳單為主（中信另有外幣帳單），多個帳戶的同期帳單金額相加。
國泰多卡共用一張帳單，帳單與繳款掛在摘要帳戶 `credit:cathaybk:main`，消費掛在各實體卡帳戶；
台新、中信多卡共用一個帳戶，依帳戶 raw 的卡片清單（`cardLast4s`、`cards`）列卡，交易以 raw 的
`cardLast4` 歸卡。應繳金額依序取帳單總額 → 同一結帳日的餘額快照應繳 → 上期結帳日之後到本期
結帳日的刷卡淨額（標示 `statement_from_transactions` 推估）。

繳款配對：結帳日之後（歷史帳單到下一期結帳日為止）`economicRole = card_payment` 的交易，
信用卡端為發卡行帳戶上的正數繳款入帳，存款端為負數扣款且由對方銀行代碼或描述推得的發卡銀行
（`cardPaymentIssuerCode`）與發卡行相同。存款端扣款與卡片端入帳是同一筆錢，兩端分別加總後取
較大者，再與來源提供的已繳金額取較大者，不相加。

| 狀態      | 條件                                                                                      |
| --------- | ----------------------------------------------------------------------------------------- |
| `paid`    | 應繳 ≤ 0、來源標示已繳清（`is_paid = 1` 或結帳後快照 `no_payment_needed`）、或已繳 ≥ 應繳 |
| `partial` | 已繳 > 0 但小於應繳                                                                       |
| `unpaid`  | 看得到應繳金額，結帳日之後沒有任何繳款                                                    |
| `unknown` | 應繳金額不明且來源沒有已繳旗標                                                            |

中信帳單的已繳金額取自「下一期」摘要的 `pmtAmt`（本期間繳掉的上期帳單），應繳以 `currPmtAmt` 優先；
0064 把舊版解析器寫入的資料位移成相同結果（每期 `paid_amount` ＝ 同帳戶同幣別下一期的舊值，
最新一期為 NULL，`statement_amount` 以 raw 的 `currPmtAmt` 修正），0061 拆分帳戶時把指向舊
`credit:ctbc:<幣別>` 的 `canonical_account_id` 改指同幣別摘要帳戶（防禦性退回台幣摘要帳戶，
都不存在時維持原值並保留舊帳戶）。

`is_paid = 0` 不視為未繳證據（國泰最新一期以「本期不需繳款」表示）。未出帳為上期結帳日隔天起、
信用卡帳戶上 `economicRole = spending` 的交易淨額（退款沖減、含待入帳），已入帳交易以入帳日
歸期；不知道結帳日時自本月 1 日起算（`closing_date_unknown`）。中信只能半自動匯入，一律標示
`manual_import` 推估。`excluded` 角色的交易不計入未出帳、推估帳單與繳款（這些計算只看 `spending`／
`card_payment`）。各卡 `activityFilter`（帳戶名稱、`source=card`、未出帳起日）供前端組成
交易頁連結；一張卡一個帳戶，或多卡共用帳戶但已知末四碼時 `activityFilterExact = true`。

各卡本期帳單：銀行只開合併帳單，應繳與額度只記在合併帳單帳戶，各卡在帳單中的金額由刷卡明細推得。
`statementPeriod` 為緊鄰上一期帳單的結帳日隔天～本期結帳日（上一期沒有帳單或沒有結帳日時，以本期
結帳日往前一個月推算，前一個月沒有同一天時取該月最後一天；本期結帳日不明時為 null；交易載入範圍
涵蓋此區間），各卡 `statementAmount` 為區間內 `spending` 交易淨額（退款沖減、以入帳日
歸期），不含前期餘額、利息與費用，因此加總不一定等於應繳。

`statementMissingCurrencies` 列出本期區間內缺匯率而未計入各卡本期金額的外幣（未出帳另有
`unbilled.missingCurrencies`）。

交易 API 的 `cardLast4`：信用卡交易取 raw `cardLast4`（國泰、台新、中信）；舊版國泰資料只有遮罩後的
raw `cardNo`，取其末四碼相容。只輸出 4 位數字字串，非信用卡為 NULL；多卡共用帳戶的交易頁以此篩到
單張卡。交易頁的卡片篩選只比對末四碼，不同發卡行剛好有相同末四碼的卡會一起列出。

### 本月可花與週回顧

`features/budget` 提供「本月可花」與週回顧。消費口徑與月收支 summary 相同：core 的
`activitySpendingEntries` 取出銀行、信用卡與發票中經濟角色為消費、未重複、未「不計入」的活動（TWD，
spending 角色的退款為負數沖減；逐筆四捨五入到分，加總與 summary 的 `spending` 可能有分以下差異）。
計算都在 core `budget.ts` 的純函式。

- `GET /api/budget`：本月（台北日期）可花。
  - 公式：使用者設定的每月消費預算（`monthly_budget`）− 本月已花（不含年繳商家）− 每月固定支出尚未扣款
    的部分（`available`；還沒設定預算時為 null，不以收入推算，避免把收入全部當成可花）；`dailyAllowance`
    為剩餘天數平均（超支時為 0）。
  - `typicalSpending`：採用月份每月消費（一律排除標成年繳的商家）的中位數，供設定預算參考；
    `historicalIncome`：採用月份收入的中位數（不論是否有設定收入），供設定頁預覽。
  - `expectedSavings`：照預算可存下 = 預期月收入 − 預算 − 年繳準備金（`annual_reserve ÷ 12`）；收入或
    預算不明時為 null。
  - 信用卡以刷卡日認列消費，繳卡費不是消費，不會重複扣。
  - 預期月收入：`budget_settings.expected_income`，NULL 時為採用月份收入（大於 0 者）的中位數；只用於
    `expectedSavings`。0071 由 0070 的「收入扣儲蓄目標」改為設定預算，移除儲蓄目標欄位。
  - 採用月份 `historyMonths`：近 3 個完整月份中，活動筆數達最多那個月一半的月份（同步起點落在月中的
    月份不採用）。
  - 固定支出：`budget_merchants` 的 `monthly` 商家每月預期金額（使用者設定，否則為採用月份中位數），
    本月已扣的部分不再預留；`annual` 商家本月的消費列為 `spentFromReserve`，不扣本月可花。
  - 固定支出候選 `candidates`：採用的每個月份都有消費、每月至少 100、每月最多 2 筆、金額穩定
    （最大 ≤ 最小 × 1.5），且使用者尚未判斷過的商家（依 `merchantKey`）。每月固定商家的推算金額只看
    該商家有消費紀錄的月份。
  - `largeMerchants`：本月消費 ≥ 1,000、尚未判斷且不是候選的商家（年繳一年只出現一次，由此標成年繳）；
    `excludedMerchants`：標為 `not_fixed` 的商家，可移除判斷復原。
  - 年繳準備金為 0 時（`annualWithoutReserve`），年繳商家的消費照常計入本月已花，避免這筆錢哪裡都沒扣。
  - `incompleteReasons`：本月 summary 的不完整原因（缺匯率、分類或 override 載入失敗等）。
- `PUT /api/budget/settings`：`monthlyBudget`（null 為還沒設定）、`expectedIncome`（null 為推算）、
  `annualReserve`，皆為 0 以上。
- `PUT /api/budget/merchants/:merchantKey`：`kind`（`monthly`／`annual`／`not_fixed`）、`displayName`、
  `expectedAmount`（null 為推算）；`merchantKey` 須為 `ban:` 或 `name:` 開頭。
  `DELETE` 移除判斷，不存在時回傳 `404 BUDGET_MERCHANT_NOT_FOUND`。
- `GET /api/budget/week?start=<週一>`：一週的消費回顧（未帶 `start` 為本週；不是週一或在未來回傳 400）。
  - 與過去 8 週「同一段天數」的中位數比較：已結束的週比整週，進行中的週只比週一到今天，不拿半週比整週。
    資料起點取資料庫中最早一筆銀行／信用卡交易日；資料在該週第二天之後才開始的週不列入基準；可比的週少於 2 週時不比較，也不列新商家與分類增幅。
  - 內容：各日金額、待入帳金額、比平均多花最多的 3 個分類、最大 5 筆、8 週內沒出現過的商家。
  - `possiblyIncompleteFrom`：今天往前 2 天起（不早於週一）落在這週時，標示信用卡可能尚未入帳完；
    週一看上週時也會標出週末。
  - `sources` 為已設定、會產生消費資料（銀行交易、信用卡帳單或發票）的來源最後成功同步時間，超過 2 天標
    `stale`；`incompleteReasons` 為涵蓋月份 summary 的不完整原因。

### 待處理收件匣

`features/inbox/` 提供 `GET /api/inbox`，契約型別在 `shared/` 的 `inbox.ts`。回傳
`{ counts: { blocking, tidy }, months, items, unavailable }`；每項為
`{ id, kind, severity, title, detail, target: { view, query? }, createdAt, action?, amount?, currency?, count? }`，
blocking 在前，同級依 kind 與時間排序。`id` 在資料未變動前保持穩定，供前端記住已讀或略過。

| kind                          | severity | 條件                                                                            |
| ----------------------------- | -------- | ------------------------------------------------------------------------------- |
| `connector_needs_user_action` | blocking | 已設定來源的同步工作 `last_status = needs_user_action`（驗證碼、OTP、裝置驗證） |
| `connector_error`             | blocking | 已設定來源的同步工作 `last_status = failed`；同一來源多個 scope 取最近一筆      |
| `card_due_unpaid`             | blocking | 信用卡本期帳單未繳或部分繳，且 7 天內到期（逾期 31 天內仍列出）                 |
| `ctbc_import_stale`           | blocking | 中信已設定或已有帳戶，`ctbc` 同步工作超過 7 天沒有成功（或從未成功）            |
| `needs_review`                | tidy     | 本月與上月 `reviewStatus = needs_review` 的活動（發票歧義除外），逐筆列出       |
| `duplicate_ambiguous`         | tidy     | 本月與上月 `roleReason = invoice_ambiguous` 的發票，逐筆列出                    |
| `uncategorized`               | tidy     | 本月與上月 `categorySource = none` 的銀行／信用卡消費，彙總成一項並帶 `count`   |

計數與活動類項目只看台北時間本月與上月，避免舊資料永遠清不掉。`excluded` 角色的活動不列入任何活動類
項目；自動套用分類建議的消費不算未分類。`target.view` 為前端 hash 路由名稱
（`data-sources`、`cards`、`activity`），`target.query` 為該頁可理解的 hash query（例如
`{ connector }`、`{ issuer }`、`{ month, uncategorized: "1" }`、`{ month, activity: "bank:<id>" }`）。
同步、信用卡或活動任一來源載入失敗時，其餘項目仍回傳，失敗來源列在 `unavailable`。

### 淨資產歷史與存款每日推算

`features/net-worth/` 維護 `net_worth_history` 的銀行存款列（`source = 'bank'`、`asset_type = 'deposit'`，
每日一列）。某日的值為每個存款帳戶（排除信用卡與 `canonical_account_id` 已合併帳戶）取
`substr(as_of_at, 1, 10) ≤ 該日` 的最新 `bank_balance_snapshots` 加總，外幣以目前匯率換算、
沒有匯率的外幣略過。重算時一次載入快照並在記憶體內逐日計算（`computeBankDepositSeries`），
結果與 `calculateBankDepositValue` 相同；整段範圍只需一次查詢加分批 upsert。

第一次同步前沒有快照，因此由交易明細推算每日日終餘額（`backfill.ts` 為純計算、repository 負責寫入）：

- 錨點為帳戶最早一筆真實快照；推算區間從「所有可推算帳戶中最早的交易日」到錨點前一日（台北日期），
  不早於錨點往前 `BANK_SYNC_MONTHS` 個月與開戶日。錨點之後的交易不影響推算，錨點當天只有日期的交易視為發生在錨點之前。
- 交易 raw 帶交易後餘額（`balance`、`balanceAfter`、`balanceAmt`、`Balance`、`acctBal`）且每筆都有時，
  取當日鏈終點的餘額（`running_balance`），沒有交易的日子延續前一日，第一筆交易之前用其交易前餘額。
- 否則以錨點倒推（`reverse_sum`）：`balance(D) = 錨點 − Σ(D 之後、錨點之前的交易)`；沒有任何交易的帳戶即為錨點值。
- 兩者都能算時逐日交叉驗證，差額超過 1（原幣最小單位）的日子改用倒推值，並以
  `net_worth_backfill_cross_check_mismatch` 記錄帳戶末四碼與日期（不記金額）。
- 只推算明細完整的連接器：`esun`、`cathaybk`、`obank`、`kgibank`、`skbank`、`firstbank` 同步會抓存款明細，
  沒有交易即代表餘額未變動。`ctbc`（網銀匯入可能取不到存款明細，且沒有逐帳戶保存明細是否完整）
  與其他只抓總覽或信用卡的連接器（例如 `hncb`）一律跳過；交易幣別與快照不同的帳戶也跳過。
  跳過的帳戶自第一次真實快照起才計入總額。

推算值寫成 `bank_balance_snapshots`：`source_id = derived-balance:YYYY-MM-DD`、
`as_of_at = YYYY-MM-DDT15:59:59.000Z`（台北 23:59:59）、raw 為 `{ derived: true, method }`。
推算日期一律早於錨點，所有「最新快照」查詢都不受影響；upsert 只更新推算列，並刪除不在新區間內的舊推算列，
重跑冪等，真實快照永遠優先且不會被覆蓋或刪除。

觸發點：

- 每次同步寫入餘額後（`refreshBankDepositHistory`）：先推算，再把存款歷史從最早快照日重算到今天（台北日期），
  沒有同步的日子延續最後已知餘額。推算失敗只記錄 `net_worth_backfill_failed`，仍會重算歷史。
- `POST /api/history/net-worth/backfill`：手動執行同一流程，回傳各帳戶末四碼、狀態、區間、天數、方法與交叉驗證結果，不含金額。
  `POST /api/history/net-worth/rebuild-bank` 保留，未指定 `to` 時同樣算到今天。
- Cron 每次觸發（`ensureScheduledBankDepositHistory`）：今天還沒有存款歷史點時，從最後一點隔天補到今天；
  已有今天的點只花一次查詢，demo 模式不執行。

`GET /api/history/net-worth/chart` 的存款列若日期不晚於最後一個推算日，帶 `derived: true`，
前端據此標示「M/D 以前的存款餘額由交易明細推算」。走勢目前只有存款、集保回傳的股票／基金歷史與手動資產；
不以集保交易紀錄加現價反推過去的投資部位（會把目前價格套到過去，造成誤導）。

### 投資績效（本金、損益與配息）

`GET /api/investments/performance` 由 `features/investments/performance-service.ts` 讀集保交易、持股快照、
銀行扣款與配息入帳、收盤價快取與期初成本，交給純計算 `performance.ts`。只讀 D1，不連外。

- 部位以「券商代號:帳號:代號」區分；持股快照的帳戶取自 `source_id`（`<帳戶>:<代號>:<日期>`）。
- 集保每筆紀錄的異動後餘額（`txnPBBal`）逐筆核對，借貸別（`dbCRCode`）決定增減；第一天的餘額推出期初股數。
  股數對不起來、有無法辨識的異動或分割配對不到的部位不給本金（`issues` 說明原因），避免顯示錯誤的數字。
- 成本採移動平均。買進：當天有銀行「證券定期」扣款時用實際金額，同一天多檔依收盤價 × 股數分攤，與估算相差超過 3%
  就不採用；其他買進為收盤價 × 股數加手續費（0.1425%，整股最低 20 元、零股最低 1 元）。期初持股以集保最早一筆
  紀錄當天的收盤價估算，或用 `investment_opening_costs` 的使用者成本。
- 賣出：收盤價 × 股數扣手續費與證交稅（股票 0.3%、ETF 0.1%、債券 ETF 免稅）為收入，減去平均成本為已實現損益。
- 分割：同帳戶同一天的「分割轉出」（1G5）與「分割轉入」（1F5）依代號前綴配對，成本整筆移轉
  （0050 → 0050O → 0050）。收盤價未還原，分割前的股數乘當時價格即為當時金額。
- 配息：銀行入帳說明含「配息／收益分配／股息／股利」時，依代號（如「0056FUND」）或名稱片段（如「科技優息」）
  對回部位；對不到的列在 `unattributedDividends`。複委託不計。
- 估算與銀行實際扣款的比對結果放在 `estimateCheck`（樣本數與平均誤差）。

收盤價：`security_prices` 快取證交所 `STOCK_DAY` 與櫃買中心 `tradingStock` 的月資料，依集保上市櫃別（`stockExcg`）選來源。
每次 Cron（`refreshScheduledSecurityPrices`）以「全部查不到」的價格簿跑一次計算收集需要的日期，最多抓 6 個月、間隔 3 秒；
`security_price_months` 記錄每月狀態，只補抓還缺價日期所在的月份：已結束的月份抓過就不再重抓，本月還缺價時每 6 小時重抓。
回應異常（限流、格式改版、缺欄位）不當成沒有資料，這次補抓也停止：第一次就失敗的月份記為 `error`，1 小時後重試並排在
其他月份之後；先前成功過的月份保留原狀態，只更新抓取時間。往前找價跨到上個月時補抓上個月。Demo 模式不抓。
淨資產與月收支不受影響：投資照常以市值計入淨資產。

`PUT／DELETE /api/investments/opening-costs/:key` 設定或清除期初成本（key 為 URL 編碼的部位 key）。

## HTTP Request 流程

所有 API 掛載在 `/api`：

```text
Request
  → Cloudflare Access middleware
  → Demo read-only middleware
  → Connector context middleware（適用時）
  → Feature route
  → Feature service
  → Repository / Connector
  → JSON response
```

非 `/api` 路徑交由 `ASSETS` binding 提供前端靜態檔案。

## Request 驗證

外部輸入應優先使用 Zod 4 驗證：

```ts
api.post(
  "/example",
  zValidator(
    "json",
    requestSchema,
    validationHook("INVALID_REQUEST", "Request data is invalid."),
  ),
  async (c) => {
    const input = c.req.valid("json");
    return c.json(await executeUseCase(c.env.DB, input));
  },
);
```

約定：

- JSON body 使用 `zValidator("json", ...)`。
- Query string 使用 `zValidator("query", ...)`，或共用 pagination parser。
- 有固定集合或格式限制的 path parameter 使用 `zValidator("param", ...)`。
- 不得將未驗證的 request body 直接傳入 service 或 SQL。
- Client 不應依賴 Zod 的原始錯誤文字；API 應回傳穩定 error code。

## API 錯誤格式

API error 統一為：

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message."
  }
}
```

錯誤處理分為兩類：

### 預期錯誤

例如：

- Resource not found。
- Duplicate resource。
- Connector 尚未設定。
- OTP 或 CAPTCHA 需要人工處理。
- 同一 connector 已有同步工作執行中。
- 外部 connector 暫時無法使用。

Service 應使用明確的 error class 表示，route 再映射成固定 HTTP status 與 error code。

### 未預期錯誤

未被 route 處理的錯誤交由全域 `api.onError`：

- 在 Worker log 記錄完整錯誤。
- Client 固定收到 `INTERNAL_ERROR`。
- 不得回傳原始 exception、stack trace、SQL 或敏感 connector response。
- 帳號、Cookie、token、OTP 與解密後 config 不得寫入 log。

只有已知且確認不包含敏感資料的 connector 錯誤，才可將經整理的 message 回傳給 client。

## Pagination

大型且持續新增的資料列表使用 cursor-based keyset pagination：

```http
GET /api/activity?limit=50&cursor=<opaque-cursor>
```

規則：

- `limit` 預設通常為 50。
- `limit` 最大值為 100。
- `cursor` 是不透明值，前端不得解析或自行產生。
- 查詢必須使用穩定且唯一的排序欄位組合。
- 不再為新 API 增加 `offset` pagination。

回應維持既有 JSON 資料格式，並使用 headers：

```http
X-Has-More: true
X-Next-Cursor: <opaque-cursor>
```

只有 `X-Has-More` 為 `true` 時，才需要回傳 `X-Next-Cursor`。

## Connector 同步架構

共用同步管理位於 `features/sync`，各來源實作位於 Worker 根層的 `sources`：

```text
apps/worker/src/features/sync/
apps/worker/src/sources/
```

目錄依同步管理與資料來源分組：

```text
sync/
├── route.ts                   # 手動同步與 challenge API
├── manual-sync.ts             # 手動同步的鎖、結果狀態與報告修復
├── registry.ts                # 來源 dispatch 與 scope 驗證
├── types.ts
├── config.ts
├── connector-state.ts
├── connector-repository.ts
├── lock.ts
├── errors.ts
├── record-mapper.ts
├── persistence.ts
├── transaction-merge.ts
├── card-reconciliation.ts
├── scheduling/
│   ├── route.ts               # 排程設定與工作狀態 API
│   ├── service.ts             # 排程設定 use case
│   ├── repository.ts          # 排程設定與 sync jobs 存取
│   ├── scheduler.ts           # 到期工作選取與執行
│   ├── queue.ts               # Queue producer／consumer 與重試
│   └── batch-repository.ts    # 預設排程一輪的固定成員與結案
└── reports/
    ├── route.ts               # 最近報告與活動明細 API
    ├── repository.ts          # 金融快照、報告查詢與修復
    ├── activity-capture.ts    # 寫入前後的活動變化 journal
    ├── activity-detail-service.ts
    └── activity-detail-repository.ts

sources/
├── browser.ts
├── types.ts
├── config-registry.ts
├── sync-window.ts
├── credit-card-status.ts
├── esun/
│   ├── sync.ts                # 玉山同步 use case
│   ├── connector.ts           # 銀行登入、session 與資料擷取
│   ├── protocol.ts            # 純設定 schema
│   ├── portal.ts              # 銀行頁面擷取與解析
│   ├── authorizations.ts      # 待入帳／已入帳銜接
│   └── repository.ts          # 玉山專用舊資料修復
├── sinopac/
│   ├── sync.ts
│   ├── connector.ts
│   ├── protocol.ts
│   ├── deposit-protocol.ts
│   ├── authorizations.ts
│   ├── matching.ts
│   └── repository.ts
├── taishin/
│   ├── sync.ts
│   ├── connector.ts
│   ├── protocol.ts            # 信用卡與設定協定
│   ├── deposit-protocol.ts    # 臺外幣活存查詢與正規化
│   └── authorizations.ts      # 跨次授權配對與舊版已入帳 ID 相容
├── einvoice/
│   ├── sync.ts                # 電子發票 Queue 分段同步
│   ├── protocol.ts
│   ├── api.ts
│   ├── v2-client.ts
│   ├── invoice-data.ts
│   └── run-repository.ts      # durable run／item 與處理 lease
├── tdcc/
│   ├── sync.ts                # 集保 Queue 分段同步
│   ├── protocol.ts
│   ├── epassbook-client.ts
│   └── run-repository.ts
└── <其他銀行>/
    ├── sync.ts
    ├── protocol.ts
    └── 來源專用 connector／client／輔助檔案
```

根目錄共用檔案的責任如下：

| 檔案                                             | 責任                                                                                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `route.ts`                                       | 手動同步 API、request validation 與 connector-specific 錯誤 mapping。                                                                      |
| `manual-sync.ts`                                 | 一般銀行手動同步的 lock、狀態更新與已結案排程報告修復協調。                                                                                |
| `registry.ts`                                    | 從共用 catalog 驗證 scope，dispatch 單次同步與 challenge handler；電子發票與集保的 `run` 明確拒絕單次同步，入口必須使用各自的 Queue 流程。 |
| `types.ts`                                       | 同步 scope、scope 常數與 outcome 型別。                                                                                                    |
| `config.ts`、`connector-state.ts`                | 取得設定、加密敏感欄位，區分公開偏好、敏感 session 與安全 cursor。                                                                         |
| `connector-repository.ts`                        | 共用設定／cursor 寫入、設定版本 guard 與跨來源帳戶關聯；銀行專用修復放在來源目錄。                                                         |
| `lock.ts`、`errors.ts`                           | 共用 lease／heartbeat、使用者操作判定與錯誤訊息／log 脫敏。                                                                                |
| `execution.ts`、`run-state.ts`                   | 每次同步的期限、失鎖取消、D1 owner guard，以及 durable run 的停滯／重試狀態。                                                              |
| `record-mapper.ts`、`persistence.ts`             | 將 connector result 轉成 write record，透過 staging table 與 D1 batch 寫入正式資料表。                                                     |
| `transaction-merge.ts`、`card-reconciliation.ts` | 共用舊交易合併與單卡摘要帳戶修復；保留使用者偏好、分類與發票關聯。                                                                         |

Worker 的 `sources/<connectorId>/sync.ts` 負責設定解密、connector 呼叫與同步資料寫入；單次銀行流程也處理互動式 challenge，override 型別與來源 colocate。`ctbc/authorizations.ts` 管信用卡授權合併，`hncb/repository.ts` 管華南舊交易／帳戶修復，`nextbank/deposits.ts` 與 `obank/time-deposits.ts` 管存款生命週期。共用同步管理留在 `features/sync`，來源之間共用的外部取資料工具留在 `sources` 根目錄。

台新由 `deposit-protocol.ts` 查詢臺外幣活存，與信用卡完整授權／未出帳／帳單合併後交給共用 mapper。`taishin/authorizations.ts` 只配對同卡、同幣別同額的雙向唯一授權與入帳關係（同日店名相符優先；fork 另放寬店名寫法不同、國外商家差一天與清單無店名三種情況，規則見連接器文件），`taishin/repository.ts` 合併遮罩前後識別碼不同的同一筆入帳；原 pending 列持續保存，以共用可見性規則排除重複計算。來源 `sync.ts` 將配對、偏好與發票移轉、canonical 帳戶關聯、金融資料 promotion 及 cursor 放在同一 D1 batch，並以既有同步鎖及原憑證版本保護。銀行協定與真實帳戶驗收限制見連接器文件。

各來源直接引用同一來源目錄的 protocol／adapter，以及 `features/sync` 的共用 record mapper、persistence，不經由 `manual-sync.ts` 匯出，也不互相依賴其他來源。電子發票與集保的 `sync.ts`／`run-repository.ts` 管理 durable Queue 流程，集保不再保留另一套單次同步實作。目錄調整不改變驗證、session、cursor 與 D1 promotion／finalize 的原子邊界。

閱讀一般銀行手動流程時，依序看 `features/sync/route.ts` → `manual-sync.ts` → `registry.ts` → `sources/<connectorId>/sync.ts`，再查看同一來源的 connector／protocol 與共用 `features/sync/persistence.ts`。排程流程從 `features/sync/scheduling/queue.ts` → `scheduler.ts` 開始；電子發票與集保則直接看來源的 `sync.ts` 和 `run-repository.ts`。來源專用測試與 fixtures 位於 `apps/worker/tests/sources/<connectorId>`；跨來源的同步資料完整性測試留在 `tests/features/sync`。

fork 另有以下同步檔案，放在 `features/sync/`：

- `ctbc-write.ts`：中信自動同步與網銀半自動匯入共用的寫入路徑（授權配對、promote、
  canonical 帳戶連結與存款歷史重建）；`sources/ctbc/sync.ts` 也走這條路徑。
- `ctbc-import.ts`：`POST /api/connectors/ctbc/import` 的 use case，以 `parseCtbcData`
  解析使用者自行登入網銀後取得的回應，在手動同步 lock 下寫入；不讀寫帳密與 cursor。
  `registry.ts` 的中信同步（手動與排程）一律丟 `CtbcAutoSyncPausedError`（回
  `409 CTBC_AUTO_SYNC_PAUSED`、排程記為需要處理），不再嘗試中信登入；`syncCtbc` 保留供
  寫入路徑測試比對。`PATCH /api/sync-jobs/ctbc/all` 拒絕 `enabled: true`（`409
SYNC_SCHEDULE_UNSUPPORTED`）；migration `0072` 關閉既有的中信排程，並把先前自動同步
  留下的失敗或需要處理狀態清回上次成功（保留 `last_success_at`）。
- `ctbc-web-import-trigger.ts`：`GET`／`POST /api/connectors/ctbc/web-import` 轉給自架主機上
  只監聽本機的匯入觸發器（`CTBC_IMPORT_TRIGGER_URL`／`CTBC_IMPORT_TRIGGER_TOKEN`），查詢或
  啟動在螢幕開網銀視窗的匯入工作；未設定時狀態回 `{ available: false }`、啟動回
  `404 CTBC_WEB_IMPORT_NOT_CONFIGURED`，觸發器連不上或失敗回 `502 CTBC_WEB_IMPORT_UNAVAILABLE`。
  Worker 不碰帳密，匯入結果仍由 `POST /api/connectors/ctbc/import` 寫入。觸發器網址只接受本機
  http 位址，不跟隨轉址；啟動會在螢幕開視窗並推通知，以 `platform/http.ts` 的
  `isSameOriginJsonRequest` 拒絕跨站觸發（`403 CROSS_SITE_REQUEST`）：要求
  `Content-Type: application/json`，且 `Sec-Fetch-Site` 不得為跨站。Access cookie 預設
  `SameSite=None`，不能單靠它擋 CSRF。
- `browser-check.ts`：`POST /api/sync/browser-check` 是同步用瀏覽器的自我檢查：以
  `launchBrowserWithRetry` 透過 `BROWSER` binding 啟動瀏覽器、開空白頁、關閉工作階段，不連任何
  銀行；成功回 `{ ok, version, elapsedMs }`，失敗回 `502 BROWSER_CHECK_FAILED`（啟動、開頁或
  120 秒逾時，或無法確認工作階段已關閉），同樣以 `isSameOriginJsonRequest` 拒絕跨站呼叫。自架主機每天 05:30（排程同步前）
  由主機上的檢查腳本呼叫：本機 Browser Rendering 的 Chrome 快取被清掉後，同步時的重新下載可能
  只解壓一半，之後每次同步都在啟動瀏覽器時逾時；腳本先修復 Chrome 檔案，必要時重啟伺服器。
- `sync-warning.ts`：把 `SyncOutcome.warnings` 合併成寫入 `sync_jobs.last_error` 的單一訊息；
  手動與排程同步成功時都會寫入，沒有警告時清除。
- 銀行同步寫入快照後以 `net-worth/service.ts` 的 `refreshBankDepositHistory` 先由交易回補
  存款快照再重建存款歷史。
- 同步 lease 與執行上限見下方「目前同步 lock」。

同步資料流：

```mermaid
sequenceDiagram
    participant Trigger as Manual API / Cron
    participant Service as Sync Service
    participant Lock as Sync Job Lock
    participant Connector
    participant Mapper as Record Mapper
    participant Staging as Sync Staging
    participant Tables as Financial Tables

    Trigger->>Service: Start sync
    Service->>Lock: Acquire connector lock
    Lock-->>Service: Acquired
    Service->>Connector: Sync config + cursor
    Connector-->>Service: Normalized SyncResult
    Service->>Mapper: Convert records
    Mapper-->>Service: SyncWriteRecord[]
    Service->>Staging: Stage records
    Staging->>Tables: Promote with D1 batch
    Service->>Lock: Update status and release
```

Connector 可在 `SyncResult.warnings` 回報「同步成功但部分資料未取得」（例如來源暫時
忙碌而略過的明細）。一般同步將其帶入 `SyncOutcome.warnings`，手動與排程成功時由
`sync-warning.ts` 合併後寫入 `sync_jobs.last_error`，`last_status` 仍為 `success`；
沒有警告的成功同步會清除該欄位。

## 同步鎖與排程

同一個 connector 的不同同步 scope 共用 canonical connector lock，避免以下工作重疊：

- 手動同步與排程同步。
- 全部同步與部分同步。
- CAPTCHA preparation 與正式同步。

目前同步 lock：

- 一般同步與 durable run 的 connector lease 為 10 分鐘；CAPTCHA preparation 維持 3 分鐘。
- 執行期間每 2 分鐘續租（10 分鐘 lease 內至少續租四次）。
- 一般同步自執行開始最多 10 分鐘；電子發票與集保自 run 建立起最多 10 分鐘，包含 Queue 等待與所有分段，heartbeat 不延長整體期限。CAPTCHA preparation 最多 3 分鐘，來源既有的較短期限仍適用。
- 續租只允許未過期的 owner。續租失敗或達到期限會透過 AbortSignal 停止等待，關閉仍連線的 Browser session，並中止電子發票／集保 HTTP 請求；未支援取消的外部請求即使遲到完成，也不能寫入 D1。
- `execution.ts` 為本次 invocation 包裝 D1 binding，所有 prepared write 與 batch 都在同一 transaction 前置 canonical owner／有效期限 guard；durable chunk 另核對 chunk owner。正式金融資料、設定／cursor、同步結果與報告皆使用受保護的 binding。失鎖時整個 batch 回滾，不能只在寫入前單獨查鎖。
- 一般同步工作完成或失敗後必須在 `finally` 釋放。durable run 的 connector lock 跨 invocation 維持，由成功寫入或失敗結案流程釋放；每段另有 owner-scoped run lease。
- Lock acquisition 失敗時回傳或記錄「已有同步執行中」，不得平行執行同一 connector。

每次 10 分鐘 Cron kick 先恢復停滯的電子發票／集保 run：沒有有效 chunk lease 且 3 分鐘未更新者補送 continuation，超過整體期限者先以 owner guard 結案。有效 chunk lease 不會被 Cron 中止；該 invocation 自行受執行期限限制。一般同步的過期殘留鎖會標記失敗並清除，保留最後成功時間。單一 run 的恢復失敗只記錄 log，不阻擋其他 run 與 scheduler kick；20 秒的 scheduler 串接不重複執行恢復。

Cron trigger 向 `SYNC_QUEUE` 送出 scheduler 啟動訊息。Queue consumer
每次 invocation 最多處理一個 connector，完成後若確實處理了工作便以 20 秒延遲送出下一個訊息，
避免連續啟動 Browser session 時撞上 Browser Run 的 acquisition rate limit；下一次 consumer
invocation 因此不必等待下一個 10 分鐘 Cron，且擁有獨立的 Worker CPU、subrequest 與執行時間額度。
初始 Cron kick 不延遲。Queue consumer 使用 batch size 1 與 concurrency 1，維持 connector
逐一執行。是否到期仍由 D1 sync job 狀態判斷；沒有可執行工作時 consumer 不再送出訊息，
結束本次串接。

Demo 模式（`DEMO_MODE`）不執行背景同步：Cron 不送出 scheduler 啟動訊息，Queue consumer
不處理任何訊息，避免啟用 Demo 前殘留的訊息繼續以已儲存的憑證登入外部服務。scheduler 啟動訊息
直接 ack；電子發票與集保分段訊息則以 1 小時延遲重新送出以保留 continuation，關閉 Demo 後會
重新檢查進行中的 durable run；已超過整體期限者結案，需要重新啟動同步。若期間 session 過期或設定變更，仍可能需要重新驗證。

電子發票不在單一 connector invocation 內擷取所有品項明細。它使用
`einvoice_sync_runs` / `einvoice_sync_run_items` 作為 durable work queue：手動或排程
建立 run 後 enqueue `run-einvoice-chunk`，每個 Queue invocation 最多 claim 並取得 35
張發票明細，並以 set-based D1 寫入完成整批；仍有 pending work 時再 enqueue continuation。品項明細一律同步，並非
`public_config`、HTTP request 或 catalog 可選的 `fetchDetails` 偏好。

電子發票 run 與 item 都以 owner-scoped rolling lease 防止 Queue delivery 重送時平行處理。
每次 delivery 使用獨立 UUID 作為 chunk owner；3 分鐘 chunk lease 每分鐘續租，明細處理也每五張續租，續租不更新業務進度時間。
只有全部 item 成功後，service 才把 durable run items 當作 staging source，以固定五個
set-based D1 statements promotion 至正式表並更新 cursor；這個 batch 以設定版本 CAS 防止
憑證更新競態。後續 finalize path 更新 `sync_jobs`、排程批次結果與通知；`promoted_at` 讓
promotion 前後的重送皆可冪等。
暫時錯誤由 Queue retry，session 失效會清除 session 後重新初始化；需要使用者操作或重試
耗盡才將 run 結案為 `needs_user_action` 或 `failed`，不寫入部分完成的明細。
建立 run 後的初始狀態寫入或首次 Queue enqueue 失敗會補償結案並清鎖；重試既有 run 會重新 enqueue，不會只回傳 202 而沒有 continuation。手動重試可補送既有排程 run，保留原 trigger 與批次。逾時且無有效 chunk lease 的舊 run 先結案，再建立新 run。成功／失敗 finalize 同時核對 canonical owner 與 chunk owner／無有效 chunk lease，並在同一 batch 更新結果與釋放鎖。

### 集保分段同步

集保的手動 API 與排程由 `startTdccSyncRun` 建立／取得 active run，再 enqueue
`run-tdcc-chunk`。`tdcc_sync_runs` 保存 scope、設定版本、加密認證與 session；
`tdcc_sync_run_items` 保存銀行與投資交易的分頁工作及結果。同一 connector 的
`all`、`investments`、`bank`、`trades` 共用 active run 限制與 canonical lock。

手動啟動會先初始化登入以回報 OTP 等互動需求；排程由 Queue 初始化且不主動寄送
OTP。API 的排入同步回應不代表全部資料已完成，前端須追蹤 sync job lifecycle。
手動初始化也取得獨立 run lease，避免同一 run 的 Queue delivery 同時登入。
每個 chunk 取得 owner-scoped run lease、更新 connector lock，最多 claim 一個
分頁 item；仍有 pending 或 processing work 時 enqueue 下一段。item 更新使用
claim token，chunk 的 `finally` 只釋放該 owner 的 run lease。
3 分鐘 run lease 每分鐘續租；既有 run 重試會補送 continuation，逾時 run 與停滯恢復沿用電子發票的判斷。

分頁結果完成後彙整並透過 `sync_write_staging` 與 staged persistence 寫入正式表，
寫入前檢查設定版本，並在 promotion batch 更新 connector 狀態、cursor 與 sync job。
後續處理排程結果、手動報告修復與 run 結案；`promoting`、`promoted_at` 用於辨識
promotion 與 finalize 的進度。暫時錯誤使用 Queue retry，需要互動或重試耗盡時結案。
connector lock 保留到報告結果寫入及 run 成功結案；失敗的 run transition、sync job、排程結果、staging 清理與清鎖使用同一個 owner／idle lease guard batch。

`GET /api/sync-jobs` 統一以有效 connector lock 或電子發票／集保 active run 判斷 `running`，並提供 `runId`、`phase`、`lastProgressAt`、`retryAfterSeconds`。durable run 的 `phase = stalled` 表示可補送；有效 chunk lease 的剩餘時間是最短重試等待，不是預估完成時間。一般同步的 `lastProgressAt` 沿用 job 狀態更新時間，可能來自 heartbeat；durable run 則不將 lease renewal 當成進度。

## 同步結果通知

同步結果通知位於 `apps/worker/src/features/notifications/`，不放入 sync repository。

- `route.ts`：推播設定、裝置 subscription、偏好與測試通知 API。
- `service.ts`：VAPID 設定、subscription 加密、通知派送與失效 endpoint 清理。
- `repository.ts`：`push_subscriptions` 與 `notification_preferences` 的 D1 存取。
- `payload.ts`：將 sync status 轉成不含金融明細的安全通知內容。

排程同步更新 `sync_jobs` 後才呼叫通知 service。通知是 best-effort；發送失敗只記錄 log，不得將成功同步改成失敗。瀏覽器 subscription payload 使用既有設定加密金鑰保存。

使用預設排程（`schedule_mode = inherit`）的工作採「一輪一批次」。沒有進行中的批次且至少一個繼承工作到期時，scheduler 會以單一 D1 batch transaction 建立 header，並固定快照當下所有啟用且不需使用者處理的繼承工作。批次進行期間，每次 Queue consumer invocation 只從尚未完成的固定成員中挑選一個目前未鎖定且不需使用者處理的工作；已完成的成員不會在同一輪再次執行，新啟用的工作則等下一輪。排程結果會在釋放 connector lock 前直接寫入成員，避免重複 Queue 訊息遺漏結果；停用、改為自訂排程或進入 `needs_user_action` 的非執行中成員會被略過。只有所有固定成員都有結果或被略過時，scheduler 才以條件式更新取得一次推播發送權並關閉批次，下一輪才能建立。建立新輪次時會清理超過 30 天的已結案批次。手動同步不完成或改寫進行中的批次成員；自訂排程維持逐工作推播。

手動完整同步成功後，可修復最近一筆已結案預設排程報告中同一 connector 的
`failed` 或 `needs_user_action` 來源。修復保留原排程完成時間，另記錄
`recovered_at`，並一次性累加新增筆數、更新報告的 after-snapshot。同步式手動流程
會在開始前固定可修復的批次，避免誤改執行期間才結案的新輪次；集保部分 scope
同步不修復 `all` 的批次結果。

每次 Queue scheduler invocation：

- 最多處理 1 個到期工作，讓每個 connector 使用獨立的 Worker invocation 與 subrequest 額度。
- 每個工作使用獨立 run ID。
- 成功後更新下次執行時間。
- 需要 OTP、CAPTCHA 或重新登入時記錄為 `needs_user_action`。
- 其他錯誤記錄為 `failed`。
- Log 使用結構化 JSON，包含 connector、scope、trigger、status 與 duration。

## 同步資料寫入

Connector 不得直接寫入金融資料表。

銀行確認沒有信用卡時，connector 仍以正常 `SyncResult` 完成同步：支援存款者回傳存款，信用卡專用來源可回傳空結果。空結果仍執行設定／cursor 的 finalize statements，排程記為成功；不刪除既有信用卡歷史，也不建立新的零餘額快照。無卡判斷留在 connector，不能在共用 service 將未知信用卡錯誤改成成功。各行判斷依據見 [Connector 開發規範](004-connector-development.md#無信用卡情境)。

同步 service 應先：

1. 將 connector response 正規化成共用契約。
2. 使用 `record-mapper.ts` 產生 `SyncWriteRecord`。
3. 將 records 分批寫入 `sync_write_staging`。
4. 使用單一 D1 batch 將 staging records promote 至正式資料表。
5. 在同一批次執行必要的 lifecycle reconciliation、cursor 更新與 staging cleanup。

這樣可避免部分資料已更新、cursor 卻未更新，或 cursor 已更新但資料尚未完整寫入。

永豐信用卡取得 `LatestTx.Items` 與 `OutstandingDetail.Detail` 後，在 `bank_transactions`
原表保存授權，以 `matched_transaction_id` 記錄已入帳關係，不另設授權表或停用欄位。
配對僅限同卡、同消費日，不跨日；排除手續費、服務費、不同金額方向與卡片識別不足的資料。
既有相同 sourceId 優先，其次同幣別同金額，再以正規化店名相似度及目前匯率金額接近度
計分；同組採最大總分的一對一分配，無合理候選則不配對。跨幣別不要求人工確認。
已配對關係不重新分配；已入帳保留正式金額、幣別、入帳日與原始 payload，繼承授權時刻。
配對後優先沿用待入帳名稱作為 description 與 counterparty，供顯示、搜尋及規則分類；
空白或預設「永豐信用卡消費」名稱不覆蓋正式名稱。每次同步也修復既有配對，即使銀行
不再回傳該交易；同 ID 入帳沿用已保存名稱。舊版已覆蓋且來源不再提供的名稱無法復原。
在同一 D1 batch upsert 交易、保存配對、補入時刻，並於首次配對移轉原授權的個別分類、
計算偏好（已入帳既有設定優先）及發票關係。原授權與設定持續保存。
活動、搜尋、發票配對候選與收支統計僅排除 `status = 'pending'` 且
`matched_transaction_id IS NOT NULL` 的授權；同 ID 升為已入帳仍正常顯示。
不處理來源消失：未配對授權即使來源不再回傳，仍保留並顯示；空清單不刪除或隱藏資料。
缺少清單或解析失敗不寫入；無有效卡與舊版解析不執行授權配對。
已在舊版永久刪除的授權，若來源不再回傳，無法從此變更復原。

新增同步 entity 時，必須同時更新：

- `SyncEntityType`。
- Entity promotion order。
- Table、columns 與 conflict columns。
- Record mapper。
- D1 migration。
- 涉及四類核心風險時擴充既有測試。

## 排程同步活動明細

資料來源頁的「最近一次排程同步」沿用預設排程報告。展開各資料來源後才載入本次新增活動、
已入帳與補上發票的明細；一般手動同步及自訂排程沒有獨立報告。

- `sync_activity_runs` 在取得同步鎖後登記 run ID 與固定批次。手動完整同步在開始時
  固定可補救報告；只有補救 CAS 成功才發佈明細，不會混入後來完成的新批次。
- `activity-capture.ts` 與 staging promotion 共用原生 D1 batch，在寫入前辨識新增紀錄
  及既有未配對授權，於 lifecycle reconciliation 後保存已入帳關係與標準化快照。
  不以 `updated_at` 判斷內容變化；沒有變化的授權候選在同一 transaction 移除。
- 電子發票 durable promotion 使用相同 settings-version guard 保存新發票快照；
  集保使用既有 promotion 與鎖的 run ID。結果發佈與來源結果更新共用 CAS transaction。
- `reports/activity-detail-service.ts` 在報告結案及手動補救後，以完整同日候選與既有活動配對
  規則建立展示快照；載入範圍另含前後 `INVOICE_MATCH_CONTEXT_DAYS`（14 天，晚開發票視窗 7 天的兩倍），讓唯一性判斷
  看得到所有競爭候選。活動搜尋依命中日期分批載入，缺少鄰近日期，因此只做同日配對
  （`dayWindow: 0`），不做跨日容差配對。交易與發票在來源明細中合併，同批新增資料與活動筆數可不同；
  已配對授權與已入帳交易只呈現一次。跨來源列仍各自說明各來源的變動。
- 快照不含 raw payload／憑證。名稱、金額與配對展示在明細完成後不受後續同步影響。
  明細整理失敗不將成功的金融同步標成失敗；scheduler 下次 invocation 會重試未完成報告。
  投影寫入在同一 batch 檢查 materialized 狀態，較晚完成的重試不會向已凍結快照補入資料。
- `GET /api/sync-reports/:batchId/activities` 一次回傳該報告所有來源的完整明細。
  後端以各來源 `recoveredAt ?? completedAt` 固定版本，避免稍後補救混入已完成報告。
  只有完整 materialized 明細可見；舊報告回傳 legacy，尚未整理完成回傳 pending，
  不存在的報告回傳 404。報告 30 天清理會級聯清除明細。

新增資料筆數保留現有定義；此版不追蹤任意欄位修改歷史，也不新增活動頁同步排序。

## 新增一般功能

新增 feature 時：

1. 建立 `apps/worker/src/features/<feature>/`。
2. 在 `route.ts` 宣告 HTTP API 與 Zod schema。
3. 有商業流程時建立 `service.ts`。
4. 有 SQL 時建立 `repository.ts`。
5. 在 `apps/worker/src/index.ts` 註冊 feature routes。
6. Schema 有變更時新增 D1 migration。
7. 判斷是否引入下方四類核心風險，必要時擴充既有測試；不要求每個 feature 各自建立測試。

不要先建立抽象 interface，再尋找使用情境。只有出現實際重複或替換需求時才抽象。

## 新增 Connector

新增 connector 必須遵循 [`docs/004-connector-development.md`](004-connector-development.md)。核心步驟包括：

1. 在 `connectorCatalog` 宣告 ID、連接模式、scope、資料能力與設定欄位分類。
2. 在 `apps/worker/src/sources/<connectorId>` 建立 `protocol.ts`、必要的 client 與 parser，並在 `sources/config-registry.ts` 的 `connectorConfigSchemas` 註冊 config schema。
3. 需要 Worker binding 時，在同一來源目錄建立 `connector.ts` adapter。
4. 在同一來源目錄的 `sync.ts` 組合共用 record mapping 與 staged persistence 寫入；來源專用的配對與修復放在相鄰檔案。
5. 在 `connectorRuntimeRegistry` 註冊手動／排程同步與 challenge handler。
6. 前端使用受 `ConnectorFormFieldKey` 約束的欄位，不得重複維護 connector 顯示 metadata。
7. 透過 migration 建立預設停用的 `all` sync job。
8. 依四類核心風險完成必要驗證，不逐層建立相同行為的模擬測試。

Route 與 scheduler 應透過 runtime registry dispatch，不再新增 connector-specific switch。

Connector 回傳的 `raw` 資料只供診斷與未來 migration 使用，不得讓主要功能依賴未標準化的 raw response 結構。

## 測試與驗證

提交前從 repo root 依 `AGENTS.md` 執行格式、型別與此次變更適用的核心測試：

```bash
npm run format:check
npm run typecheck
npm run test:backend
npm run test:unit
```

影響前端主要流程時執行 `npm run test:e2e`；建置設定或相依變更時執行 `npm run build`。

新增測試以四類核心保障為優先（本 fork 另保留既有的 connector parser、session、元件與 schema parity 回歸測試，不跟隨上游精簡）：

| 保障         | 主要驗證                                                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 金融數字     | 已確認來源語意的 parser fixture，以及前端金額計算；欠款／溢繳符號、幣別、未知值、配對去重。                                                            |
| 資料完整性   | 隔離 D1 的同步重送、pending → posted、使用者決定保留、失敗回滾與 cursor 原子更新。                                                                     |
| 憑證與授權   | 真實加密與 JWT 驗章、公開資料與錯誤不含秘密、設定變更清除 session、舊同步不能覆蓋新憑證或資料；保留部署 secrets 與上游同步不覆蓋使用者變更的少量案例。 |
| 主要操作流程 | Web E2E 的資產、銀行驗證、活動排除、發票配對與失敗重試；每個流程選一個 viewport。                                                                      |

`test:backend` 執行 Worker 測試（含 connector parser 與 DB 測試）、部署／Git 安全案例與中信網銀匯入工具測試；parser 測試由 Worker 的 Vitest 執行，不另維護獨立 self-check 腳本。Web unit 含金融計算與元件測試，主要 UI 流程以 E2E 驗證。

新增測試前先說明錯誤的使用者結果與獨立預期來源；優先擴充現有核心案例。同一行為選一個主要驗證層，不追求 coverage、測試數量、每個函式或每個分支都有測試。
一般 CRUD、轉送、固定文字／樣式、銀行 DOM 與事件順序、已完成歷史 migration 不另建立回歸套件。型別檢查、建置與適用的實際操作仍須完成；核心測試通過不等同所有銀行登入與帳務都已驗證。

## 維護原則

- 優先讓程式靠近其業務 feature。
- Composition Root 保持精簡。
- Route 保持薄，Service 表達 use case，Repository 集中 SQL。
- 避免為小型專案引入不必要的 DDD 或 Clean Architecture ceremony。
- 前後端共用契約與純邏輯放在根目錄的 `shared/`；後端跨 feature 的資料存取基礎能力、Worker／HTTP 平台工具與 middleware，分別放在 `apps/worker/src/db`、`apps/worker/src/platform` 與 `apps/worker/src/middleware`。不因跨 feature 使用就新增獨立套件。
- 外部系統資料先正規化，再進入主要資料模型。
- 所有敏感設定必須加密後儲存。
- 所有未知錯誤必須在 API 邊界被消毒。
- 資料庫 schema 與預設資料只能透過 migration 管理。
- 文件與實際程式不一致時，以程式與測試為準，並在同一個變更中更新本文件。
