import { describe, it, expect, vi, afterEach } from "vitest";
import { render, renderHook, screen, fireEvent, act, cleanup } from "@testing-library/react";
import {
  createRamp,
  getAnchor,
  keypairSigner,
  isNairaRampError,
  type Signer,
} from "@nairaramp/core";
import {
  NairaRampProvider,
  PayWithNaira,
  CashOutToNaira,
  usePayWithNaira,
  useCashOutToNaira,
  useRampQuote,
  useAnchors,
  getErrorMessage,
} from "../src/index";

const DUMMY_PUBLIC_KEY =
  "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

function createOfflineSigner(): Signer {
  return {
    getPublicKey: async () => DUMMY_PUBLIC_KEY,
    signTransaction: async () => {
      throw new Error("Offline test signer should not be called");
    },
  };
}

describe("Real @nairaramp/core contract integration (offline)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("discovers real sdf-testanchor metadata via useAnchors and getAnchor", () => {
    const { result } = renderHook(() =>
      useAnchors({ network: "testnet", sep: "sep24" })
    );

    const sdf = result.current.getAnchorById("sdf-testanchor");
    expect(sdf).toEqual(getAnchor("sdf-testanchor"));
    expect(sdf?.homeDomain).toBe("testanchor.stellar.org");
    expect(sdf?.seps).toContain("sep10");
    expect(sdf?.seps).toContain("sep24");
    expect(sdf?.seps).toContain("sep38");
    expect(sdf?.assets.map((a) => a.code)).toEqual(
      expect.arrayContaining(["SRT", "USDC"])
    );
  });

  it("surfaces real @nairaramp/core errors for invalid anchor, mainnet guard, and bad signer", () => {
    const signer = createOfflineSigner();

    let unknownAnchorErr: unknown;
    try {
      createRamp({ network: "testnet", anchorId: "non-existent", signer });
    } catch (err) {
      unknownAnchorErr = err;
    }
    expect(isNairaRampError(unknownAnchorErr)).toBe(true);
    if (isNairaRampError(unknownAnchorErr)) {
      expect(unknownAnchorErr.code).toBe("ANCHOR_NOT_FOUND");
      expect(getErrorMessage(unknownAnchorErr)).toContain("not recognized");
    }

    let mainnetErr: unknown;
    try {
      createRamp({ network: "mainnet", anchorId: "sdf-testanchor", signer });
    } catch (err) {
      mainnetErr = err;
    }
    expect(isNairaRampError(mainnetErr)).toBe(true);
    if (isNairaRampError(mainnetErr)) {
      expect(mainnetErr.code).toBe("MAINNET_NOT_ALLOWED");
      expect(getErrorMessage(mainnetErr)).toContain("Mainnet");
    }

    expect(() => keypairSigner("NOT_A_VALID_STELLAR_SECRET")).toThrow();
  });

  it("propagates real UNSUPPORTED_ASSET from createRamp().deposit() through usePayWithNaira and PayWithNaira", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const realRamp = createRamp({
      network: "testnet",
      anchorId: "sdf-testanchor",
      signer: createOfflineSigner(),
    });

    const { result } = renderHook(() =>
      usePayWithNaira({ ramp: realRamp, assetCode: "NO_SUCH_ASSET" })
    );

    await act(async () => {
      const started = await result.current.start("100");
      expect(started).toBeUndefined();
    });

    expect(result.current.phase).toBe("failed");
    expect(result.current.error?.code).toBe("UNSUPPORTED_ASSET");

    const onError = vi.fn();
    render(
      <NairaRampProvider ramp={realRamp}>
        <PayWithNaira assetCode="NO_SUCH_ASSET" onError={onError} />
      </NairaRampProvider>
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Pay with Naira" }));
    });

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[0]?.code).toBe("UNSUPPORTED_ASSET");
  });

  it("propagates real UNSUPPORTED_ASSET from createRamp().withdraw() through useCashOutToNaira and CashOutToNaira", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const realRamp = createRamp({
      network: "testnet",
      anchorId: "sdf-testanchor",
      signer: createOfflineSigner(),
    });

    const { result } = renderHook(() =>
      useCashOutToNaira({ ramp: realRamp, assetCode: "NO_SUCH_ASSET" })
    );

    await act(async () => {
      const started = await result.current.start("50");
      expect(started).toBeUndefined();
    });

    expect(result.current.phase).toBe("failed");
    expect(result.current.error?.code).toBe("UNSUPPORTED_ASSET");

    const onError = vi.fn();
    render(
      <NairaRampProvider ramp={realRamp}>
        <CashOutToNaira assetCode="NO_SUCH_ASSET" onError={onError} />
      </NairaRampProvider>
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cash out to Naira" }));
    });

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[0]?.code).toBe("UNSUPPORTED_ASSET");
  });

  it("propagates real QUOTE_UNAVAILABLE from createRamp().getPrice() when both amounts are provided", async () => {
    const realRamp = createRamp({
      network: "testnet",
      anchorId: "sdf-testanchor",
      signer: createOfflineSigner(),
    });

    const { result } = renderHook(() =>
      useRampQuote({
        ramp: realRamp,
        sellAsset: "iso4217:USD",
        buyAsset:
          "stellar:SRT:GCDNJUBQSX7AJWLJACMJ7I4BC3Z47BQUTMHEICZLE6MU4KQBRYG5JY6B",
        sellAmount: "10",
        buyAmount: "10",
        debounceMs: 5000,
      })
    );

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.quote).toBeUndefined();
    expect(result.current.error?.code).toBe("QUOTE_UNAVAILABLE");
    expect(getErrorMessage(result.current.error)).toContain("unavailable");
  });
});
