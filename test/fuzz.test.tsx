import { describe, it, expect, vi, afterEach } from "vitest";
import { render, renderHook, act, cleanup } from "@testing-library/react";
import {
  isNairaRampError,
  NairaRampError,
  type Ramp,
  type WatchHandlers,
} from "@nairaramp/core";
import {
  StatusTimeline,
  usePayWithNaira,
  useCashOutToNaira,
  getStellarExplorerUrl,
} from "../src/index";
import { ensureNairaRampError, isSafeHttpUrl } from "../src/utils";
import {
  SEP24_DEPOSIT_LIFECYCLE,
  SEP24_WITHDRAWAL_LIFECYCLE,
  SAMPLE_STELLAR_TX_HASH,
} from "./fixtures/sepPayloads";

/** Deterministic PRNG (Mulberry32) so fuzz runs are 100% reproducible in CI. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomString(rng: () => number, alphabet: string, maxLen: number): string {
  const len = Math.floor(rng() * (maxLen + 1));
  let out = "";
  for (let i = 0; i < len; i++) {
    out += alphabet[Math.floor(rng() * alphabet.length)];
  }
  return out;
}

describe("Deterministic property / fuzz tests", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("isSafeHttpUrl rejects hostile schemes and malformed strings across 250 fuzzed inputs", () => {
    const rng = mulberry32(0x5e11a4);
    const hostileSchemes = [
      "javascript:",
      "JAVASCRIPT:",
      "  javascript:",
      "data:text/html,",
      "vbscript:",
      "file:///",
      "ftp://",
      "blob:",
      "mailto:",
      "about:",
      "//evil.example/",
    ];
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789-._~:/?#[]@!$&'()*+,;= %";

    for (let i = 0; i < 150; i++) {
      const scheme = hostileSchemes[i % hostileSchemes.length]!;
      const suffix = randomString(rng, chars, 32);
      expect(isSafeHttpUrl(`${scheme}${suffix}`)).toBe(false);
    }

    // Valid http/https hosts should always be accepted
    const hostChars = "abcdefghijklmnopqrstuvwxyz0123456789";
    for (let i = 0; i < 100; i++) {
      const protocol = i % 2 === 0 ? "https" : "http";
      const label = `a${randomString(rng, hostChars, 10)}`;
      const path = randomString(rng, hostChars, 12);
      expect(isSafeHttpUrl(`${protocol}://${label}.stellar.org/${path}`)).toBe(true);
    }
  });

  it("getStellarExplorerUrl strictly accepts 64-char hex hashes across 200 fuzzed inputs", () => {
    const rng = mulberry32(0x900dc0de);
    const hexChars = "0123456789abcdefABCDEF";
    const broadChars = "0123456789abcdefghijklmnopqrstuvwxyz!@#$%^&*()_+-=/ ";

    for (let i = 0; i < 100; i++) {
      let hash = "";
      for (let j = 0; j < 64; j++) {
        hash += hexChars[Math.floor(rng() * hexChars.length)];
      }
      const net = i % 2 === 0 ? "testnet" : "mainnet";
      const url = getStellarExplorerUrl(hash, net);
      expect(url).toBeDefined();
      expect(isSafeHttpUrl(url!)).toBe(true);
      expect(url).toContain(net === "mainnet" ? "/public/tx/" : "/testnet/tx/");
    }

    for (let i = 0; i < 100; i++) {
      const candidate = randomString(rng, broadChars, 80);
      const isHex64 = /^[0-9a-fA-F]{64}$/.test(candidate);
      const url = getStellarExplorerUrl(candidate);
      if (isHex64) {
        expect(url).toBeDefined();
      } else {
        expect(url).toBeUndefined();
      }
    }
  });

  it("StatusTimeline never throws and preserves ARIA invariants across prototype keys and fuzzed statuses", () => {
    const rng = mulberry32(0x1337c0de);
    const adversarialStatuses = [
      "__proto__",
      "constructor",
      "toString",
      "valueOf",
      "hasOwnProperty",
      "",
      "   ",
      "<script>alert(1)</script>",
      "COMPLETED",
      "pending_stellar_extra",
    ];
    const chars = "abcdefghijklmnopqrstuvwxyz_0123456789<>\"' ";

    const samples = [
      ...adversarialStatuses,
      ...Array.from({ length: 40 }, () => randomString(rng, chars, 24)),
    ];

    for (const status of samples) {
      const { container, unmount } = render(
        <StatusTimeline status={status} message="Anchor detail" />
      );
      const list = container.querySelector("ol");
      const alert = container.querySelector('[role="alert"]');
      // Must render exclusively either the 6-step timeline or the failure alert
      expect(Boolean(list) !== Boolean(alert)).toBe(true);
      if (list) {
        expect(list.querySelectorAll("li")).toHaveLength(6);
        expect(list.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
      }
      unmount();
      cleanup();
    }
  });

  it("ensureNairaRampError always normalizes arbitrary thrown values to NairaRampError", () => {
    const inputs: unknown[] = [
      null,
      undefined,
      0,
      42,
      "",
      "plain string error",
      true,
      { nested: "object" },
      new Error("standard error"),
      new TypeError("type error"),
      new NairaRampError("KYC_REQUIRED", "KYC needed"),
    ];

    for (const input of inputs) {
      const normalized = ensureNairaRampError(input);
      expect(isNairaRampError(normalized)).toBe(true);
      expect(normalized).toBeInstanceOf(NairaRampError);
      expect(typeof normalized.message).toBe("string");
    }
  });
});

describe("SEP-24 regression fixture lifecycle replays", () => {
  it("replays full SEP-24 deposit fixture through usePayWithNaira to completion", async () => {
    let handlers: WatchHandlers | undefined;
    const ramp = {
      deposit: vi.fn().mockResolvedValue({
        id: "sep24-dep-001",
        url: "https://testanchor.stellar.org/sep24/interactive?id=sep24-dep-001",
      }),
      watch: vi.fn((_id: string, h: WatchHandlers) => {
        handlers = h;
        return { stop: vi.fn() };
      }),
    } as unknown as Ramp;

    const { result } = renderHook(() => usePayWithNaira({ ramp, assetCode: "USDC" }));

    await act(async () => {
      await result.current.start("50000");
    });

    for (const tx of SEP24_DEPOSIT_LIFECYCLE) {
      act(() => {
        handlers?.onStatus?.(tx.status, tx);
      });
    }

    expect(result.current.phase).toBe("completed");
    expect(result.current.status).toBe("completed");
    expect(result.current.stellarTransactionId).toBe(SAMPLE_STELLAR_TX_HASH);
    expect(result.current.transaction?.amount_out).toBe("31.25");
  });

  it("replays full SEP-24 withdrawal fixture through useCashOutToNaira with automatic completion", async () => {
    let handlers: WatchHandlers | undefined;
    const completeWithdrawal = vi.fn().mockResolvedValue({
      hash: SAMPLE_STELLAR_TX_HASH,
    });
    const ramp = {
      withdraw: vi.fn().mockResolvedValue({
        id: "sep24-wd-001",
        url: "https://testanchor.stellar.org/sep24/withdraw?id=sep24-wd-001",
      }),
      completeWithdrawal,
      watch: vi.fn((_id: string, h: WatchHandlers) => {
        handlers = h;
        return { stop: vi.fn() };
      }),
    } as unknown as Ramp;

    const { result } = renderHook(() => useCashOutToNaira({ ramp, assetCode: "USDC" }));

    await act(async () => {
      await result.current.start("25");
    });

    for (const tx of SEP24_WITHDRAWAL_LIFECYCLE) {
      await act(async () => {
        handlers?.onStatus?.(tx.status, tx);
      });
    }

    expect(completeWithdrawal).toHaveBeenCalledTimes(1);
    expect(completeWithdrawal).toHaveBeenCalledWith("sep24-wd-001");
    expect(result.current.phase).toBe("completed");
    expect(result.current.txHash).toBe(SAMPLE_STELLAR_TX_HASH);
    expect(result.current.transaction?.amount_out).toBe("39800.00");
  });
});
