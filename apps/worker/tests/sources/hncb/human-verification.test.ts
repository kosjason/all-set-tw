import { beforeEach, describe, expect, it, vi } from "vitest";
import puppeteer from "@cloudflare/puppeteer";
import {
  createHncbConnector,
  HncbHumanVerificationError,
  prepareHncbCaptcha,
  readHncbLoginState,
} from "../../../src/sources/hncb/connector";

vi.mock("@cloudflare/puppeteer", () => ({
  default: { launch: vi.fn(), limits: vi.fn(), sessions: vi.fn() },
}));

describe("華南登入頁要求人機驗證", () => {
  const type = vi.fn();
  const config = { userId: "test-id", account: "test-user", password: "test" };
  const binding = {
    fetch: vi.fn(async () => new Response(null, { status: 200 })),
  } as unknown as Fetcher;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const page = {
      url: () => "https://netbank.hncb.com.tw/netbank/servlet/TrxDispatcher",
      on: vi.fn(),
      off: vi.fn(),
      setViewport: vi.fn(async () => undefined),
      setUserAgent: vi.fn(async () => undefined),
      setDefaultNavigationTimeout: vi.fn(),
      goto: vi.fn(async () => undefined),
      evaluate: vi.fn(async () => ({})),
      waitForFunction: vi.fn(async () => ({
        jsonValue: async () => "human_verification",
      })),
      type,
    };
    vi.mocked(puppeteer.limits).mockResolvedValue({
      allowedBrowserAcquisitions: 1,
      timeUntilNextAllowedBrowserAcquisition: 0,
      activeSessions: [],
      maxConcurrentSessions: 2,
    });
    vi.mocked(puppeteer.launch).mockImplementation(
      async () =>
        ({
          sessionId: () => "session",
          pages: async () => [page],
          close: vi.fn(async () => undefined),
          disconnect: vi.fn(async () => undefined),
          once: vi.fn(),
        }) as never,
    );
  });

  it.each([
    [
      "自動同步",
      () => createHncbConnector(binding, async () => "1234").sync(config),
    ],
    ["人工驗證碼", () => prepareHncbCaptcha(binding, config)],
  ])("%s不填帳密、不重試，並說明原因", async (_name, run) => {
    const error = await run().then(
      () => undefined,
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(HncbHumanVerificationError);
    expect((error as Error).message).toMatch(
      /人機驗證.*並非帳密錯誤.*無法再同步/,
    );
    expect(type).not.toHaveBeenCalled();
    expect(puppeteer.launch).toHaveBeenCalledOnce();
  });
});

describe("readHncbLoginState", () => {
  const read = (selectors: string[], readyState = "complete") => {
    vi.stubGlobal("document", {
      readyState,
      querySelector: (selector: string) =>
        selectors.includes(selector) ? {} : null,
      getElementById: (id: string) => (id === "USERIDTEXT" ? {} : null),
    });
    vi.stubGlobal("window", { doSubmit: () => undefined });
    try {
      return readHncbLoginState();
    } finally {
      vi.unstubAllGlobals();
    }
  };
  const turnstile = ".cf-turnstile";
  const captcha = '#code_Cap, img[src*="CaptchaImage"]';

  it("只有人機驗證、沒有圖形驗證碼時才停止", () => {
    expect(read([turnstile])).toBe("human_verification");
    expect(read([turnstile, captcha])).toBe("ready");
    expect(read([captcha])).toBe("ready");
    expect(read([turnstile], "loading")).toBe(false);
    expect(read([])).toBe(false);
  });
});
