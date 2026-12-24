-- 華南網銀登入自 2026 年 12 月 22 日起改為人機驗證，無法自動登入，排程只會每天失敗一次。
-- 關閉既有的華南排程；畫面同時暫停華南的同步操作，銀行恢復圖形驗證碼後再一併開放。
UPDATE sync_jobs SET enabled = 0 WHERE connector_id = 'hncb';

-- 清除登入改版造成的失敗狀態，避免收件匣一直顯示無法處理的待辦；
-- 保留 last_success_at，資料來源頁以此標示資料停在何時。
UPDATE sync_jobs
SET
  last_status = CASE WHEN last_success_at IS NOT NULL THEN 'success' ELSE NULL END,
  last_error = NULL
WHERE connector_id = 'hncb'
  AND last_status IN ('failed', 'needs_user_action');
