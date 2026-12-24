import { describe, expect, it } from "vitest";
import {
  getActionableSyncJobs,
  getConfiguredSyncJobs,
  getHealthySyncJobs,
  getPausedSyncJobs,
  getPendingSyncJobs,
  getSyncSourceStatus,
  getSyncSourceStatusLabel,
  getSyncWarning,
  isActionableSyncJob,
} from "./sync-status";
import type { SyncJobRow } from "./types";

function job(overrides: Partial<SyncJobRow>): SyncJobRow {
  return {
    id: "esun:all",
    connectorId: "esun",
    configured: false,
    scope: "all",
    enabled: false,
    intervalMinutes: 1440,
    nextRunAt: "2026-08-02T00:00:00.000Z",
    scheduleMode: "inherit",
    preferredTime: "06:00",
    preferredWeekday: 1,
    lockedUntil: null,
    lockedBy: null,
    lockTrigger: null,
    lockScope: null,
    lastRunAt: null,
    lastSuccessAt: null,
    lastStatus: null,
    lastError: null,
    updatedAt: "2026-08-01T00:00:00.000Z",
    running: false,
    runId: null,
    phase: null,
    lastProgressAt: null,
    retryAfterSeconds: 0,
    ...overrides,
  };
}

describe("sync source status", () => {
  it("keeps legacy failures on unconfigured connectors in the unconfigured state", () => {
    const unconfigured = job({ lastStatus: "needs_user_action" });

    expect(getSyncSourceStatus(unconfigured)).toBe("unconfigured");
    expect(isActionableSyncJob(unconfigured)).toBe(false);
  });

  it("keeps manual failures on configured connectors actionable", () => {
    const configured = job({ configured: true, lastStatus: "failed" });

    expect(getSyncSourceStatus(configured)).toBe("needs_action");
    expect(isActionableSyncJob(configured)).toBe(true);
  });

  it("separates configured healthy sources from connectors that have not been set up", () => {
    const configured = job({
      configured: true,
      lastSuccessAt: "2026-08-01T00:00:00.000Z",
    });
    const unconfigured = job({ id: "tdcc:all", connectorId: "tdcc" });

    expect(getConfiguredSyncJobs([configured, unconfigured])).toEqual([
      configured,
    ]);
    expect(getSyncSourceStatus(configured)).toBe("healthy");
    expect(getSyncSourceStatus(unconfigured)).toBe("unconfigured");
  });

  it("keeps configured sources without a successful run out of the healthy count", () => {
    const pending = job({ configured: true });
    const healthy = job({
      id: "sinopac:all",
      connectorId: "sinopac",
      configured: true,
      lastSuccessAt: "2026-08-01T00:00:00.000Z",
    });

    expect(getSyncSourceStatus(pending)).toBe("not_synced");
    expect(getSyncSourceStatusLabel("not_synced")).toBe("等待首次同步");
    expect(getHealthySyncJobs([pending, healthy])).toEqual([healthy]);
    expect(getPendingSyncJobs([pending, healthy])).toEqual([pending]);
  });

  it("does not treat an empty source list as a healthy source", () => {
    expect(getHealthySyncJobs([])).toEqual([]);
    expect(getPendingSyncJobs([])).toEqual([]);
  });

  it("exposes a warning only for successful syncs with partial data", () => {
    expect(
      getSyncWarning(
        job({ lastStatus: "success", lastError: " 即時消費暫時無法取得 " }),
      ),
    ).toBe("即時消費暫時無法取得");
    expect(
      getSyncWarning(job({ lastStatus: "success", lastError: null })),
    ).toBeUndefined();
    expect(
      getSyncWarning(job({ lastStatus: "failed", lastError: "連線失敗" })),
    ).toBeUndefined();
    expect(getSyncWarning(undefined)).toBeUndefined();
  });

  it("counts at most the all-scope job for each configured source", () => {
    const source = job({ configured: true, lastStatus: "failed" });
    const nestedScope = job({
      configured: true,
      id: "esun:bank",
      scope: "bank",
      lastStatus: "failed",
    });

    expect(getActionableSyncJobs([source, nestedScope])).toEqual([source]);
  });

  it("does not count a login-paused source as healthy or pending", () => {
    const paused = job({
      configured: true,
      connectorId: "hncb",
      lastStatus: "success",
      lastSuccessAt: "2026-12-01T00:00:00.000Z",
    });
    const never = { ...paused, lastStatus: null, lastSuccessAt: null };
    expect(getHealthySyncJobs([paused, never])).toEqual([]);
    expect(getPendingSyncJobs([paused, never])).toEqual([]);
    expect(getPausedSyncJobs([paused])).toEqual([paused]);
  });
});
