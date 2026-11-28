import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  NairaRampError,
  type AnchorTransaction,
  type NairaRampErrorCode,
  type Ramp,
  type WatchHandlers,
} from "@nairaramp/core";
import {
  useAnchors,
  ERROR_MESSAGES,
  getErrorMessage,
  getStellarExplorerUrl,
  usePayWithNaira,
  useCashOutToNaira,
} from "../src/index";

const VALID_TX_HASH =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

const ALL_ERROR_CODES: readonly NairaRampErrorCode[] = [
  "AUTH_FAILED",
  "ANCHOR_UNREACHABLE",
  "ANCHOR_NOT_FOUND",
  "KYC_REQUIRED",
  "QUOTE_EXPIRED",
  "QUOTE_UNAVAILABLE",
  "UNSUPPORTED_ASSET",
  "SIGNER_REJECTED",
  "TRANSACTION_FAILED",
  "MAINNET_NOT_ALLOWED",
  "ANCHOR_NOT_VERIFIED",
];

describe("useAnchors", () => {
  it("lists registered anchors from @nairaramp/core and resolves by id", () => {
    const { result } = renderHook(() => useAnchors());

    expect(result.current.anchors.length).toBeGreaterThan(0);
    const sdf = result.current.getAnchorById("sdf-testanchor");
    expect(sdf).toBeDefined();
    expect(sdf?.homeDomain).toBe("testanchor.stellar.org");
    expect(sdf?.network).toBe("testnet");
    expect(result.current.getAnchorById("non-existent-anchor")).toBeUndefined();
  });

  it("filters anchors by network, assetCode (case-insensitive), sep, and country", () => {
    const { result: testnetUsdc } = renderHook(() =>
      useAnchors({ network: "testnet", assetCode: "usdc", sep: "sep24" })
    );
    expect(testnetUsdc.current.anchors.map((a) => a.id)).toContain("sdf-testanchor");

    const { result: missingAsset } = renderHook(() =>
      useAnchors({ network: "testnet", assetCode: "NO_SUCH_ASSET" })
    );
    expect(missingAsset.current.anchors).toHaveLength(0);

    const { result: mainnet } = renderHook(() =>
      useAnchors({ network: "mainnet" })
    );
    expect(mainnet.current.anchors.every((a) => a.network === "mainnet")).toBe(true);

    const { result: countryFilter } = renderHook(() =>
      useAnchors({ country: "ZZ" })
    );
    expect(countryFilter.current.anchors).toHaveLength(0);
  });
});

describe("ERROR_MESSAGES and getErrorMessage", () => {
  it("maps every NairaRampErrorCode to a non-empty user-facing message", () => {
    for (const code of ALL_ERROR_CODES) {
      const err = new NairaRampError(code, "raw detail");
      const msg = getErrorMessage(err);
      expect(msg).toBe(ERROR_MESSAGES[code]);
      expect(msg && msg.length > 10).toBe(true);
    }
  });

  it("supports undefined error, per-code overrides, and unknown runtime codes", () => {
    expect(getErrorMessage(undefined)).toBeUndefined();

    const rejected = new NairaRampError("SIGNER_REJECTED", "User clicked cancel");
    expect(
      getErrorMessage(rejected, { SIGNER_REJECTED: "Please approve in Freighter." })
    ).toBe("Please approve in Freighter.");

    // Override object without matching key falls back to ERROR_MESSAGES
    expect(
      getErrorMessage(rejected, { AUTH_FAILED: "Custom auth msg" })
    ).toBe(ERROR_MESSAGES.SIGNER_REJECTED);

    // Unknown runtime error code falls back to error.message
    const weird = new NairaRampError(
      "FUTURE_CODE" as NairaRampErrorCode,
      "Fallback raw message"
    );
    expect(getErrorMessage(weird)).toBe("Fallback raw message");
  });
});

describe("getStellarExplorerUrl", () => {
  it("builds testnet and mainnet Stellar Expert links for valid 64-char hex hashes", () => {
    expect(getStellarExplorerUrl(VALID_TX_HASH)).toBe(
      `https://stellar.expert/explorer/testnet/tx/${VALID_TX_HASH}`
    );
    expect(getStellarExplorerUrl(VALID_TX_HASH, "mainnet")).toBe(
      `https://stellar.expert/explorer/public/tx/${VALID_TX_HASH}`
    );
  });

  it("returns undefined for empty or malformed hashes", () => {
    expect(getStellarExplorerUrl(undefined)).toBeUndefined();
    expect(getStellarExplorerUrl("")).toBeUndefined();
    expect(getStellarExplorerUrl("not-a-hash")).toBeUndefined();
    expect(getStellarExplorerUrl(`${VALID_TX_HASH}0`)).toBeUndefined();
    expect(getStellarExplorerUrl("g".repeat(64))).toBeUndefined();
  });
});

describe("transaction and stellarTransactionId tracking in ramp hooks", () => {
  it("exposes AnchorTransaction and stellarTransactionId in usePayWithNaira and clears on reset", async () => {
    let handlers: WatchHandlers | undefined;
    const ramp = {
      deposit: vi.fn().mockResolvedValue({
        id: "dep-meta-1",
        url: "https://testanchor.stellar.org/sep24/interactive?id=dep-meta-1",
      }),
      watch: vi.fn((_id: string, h: WatchHandlers) => {
        handlers = h;
        return { stop: vi.fn() };
      }),
    } as unknown as Ramp;

    const { result } = renderHook(() => usePayWithNaira({ ramp, assetCode: "USDC" }));

    await act(async () => {
      await result.current.start("5000");
    });

    const pendingTx = {
      id: "dep-meta-1",
      status: "pending_stellar",
      amount_in: "5000",
      amount_out: "3.10",
      message: "Submitting on Stellar",
    } as unknown as AnchorTransaction;

    act(() => {
      handlers?.onStatus?.("pending_stellar", pendingTx);
    });

    expect(result.current.transaction).toEqual(pendingTx);
    expect(result.current.stellarTransactionId).toBeUndefined();

    const completedTx = {
      ...pendingTx,
      status: "completed",
      stellar_transaction_id: VALID_TX_HASH,
    } as unknown as AnchorTransaction;

    act(() => {
      handlers?.onComplete?.(completedTx);
    });

    expect(result.current.phase).toBe("completed");
    expect(result.current.transaction).toEqual(completedTx);
    expect(result.current.stellarTransactionId).toBe(VALID_TX_HASH);

    act(() => {
      result.current.reset();
    });

    expect(result.current.transaction).toBeUndefined();
    expect(result.current.stellarTransactionId).toBeUndefined();
  });

  it("exposes AnchorTransaction and populates txHash from onStatus/onComplete in useCashOutToNaira", async () => {
    let handlers: WatchHandlers | undefined;
    const ramp = {
      withdraw: vi.fn().mockResolvedValue({
        id: "wd-meta-1",
        url: "https://testanchor.stellar.org/sep24/withdraw?id=wd-meta-1",
      }),
      completeWithdrawal: vi.fn().mockResolvedValue({ hash: VALID_TX_HASH }),
      watch: vi.fn((_id: string, h: WatchHandlers) => {
        handlers = h;
        return { stop: vi.fn() };
      }),
    } as unknown as Ramp;

    const { result } = renderHook(() => useCashOutToNaira({ ramp, assetCode: "USDC" }));

    await act(async () => {
      await result.current.start("25");
    });

    const completedTx = {
      id: "wd-meta-1",
      status: "completed",
      amount_in: "25",
      amount_out: "40000",
      stellar_transaction_id: VALID_TX_HASH,
    } as unknown as AnchorTransaction;

    act(() => {
      handlers?.onStatus?.("completed", completedTx);
    });

    expect(result.current.transaction).toEqual(completedTx);
    expect(result.current.txHash).toBe(VALID_TX_HASH);

    act(() => {
      result.current.reset();
    });

    expect(result.current.transaction).toBeUndefined();
    expect(result.current.txHash).toBeUndefined();
  });
});
