import { randomBytes } from "node:crypto";
import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { createRamp, keypairSigner, getAnchor } from "@nairaramp/core";
import {
  usePayWithNaira,
  useCashOutToNaira,
  useRampQuote,
} from "../src/index";
import { isSafeHttpUrl } from "../src/utils";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function crc16Xmodem(data: Uint8Array): number {
  let crc = 0x0000;
  for (const byte of data) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

/**
 * Generates an ephemeral, unfunded Stellar Ed25519 secret seed (S...) at runtime.
 * Never persisted or committed; used only for live SEP-10/SEP-24/SEP-38 testnet tests.
 */
function generateEphemeralTestnetSecret(): string {
  const seed = randomBytes(32);
  const payload = new Uint8Array(35);
  payload[0] = 18 << 3; // StrKey ed25519SecretSeed version byte (0x90 -> 'S')
  payload.set(seed, 1);
  const crc = crc16Xmodem(payload.subarray(0, 33));
  payload[33] = crc & 0xff;
  payload[34] = (crc >> 8) & 0xff;
  return encodeBase32(payload);
}

const runTestnet = process.env.RUN_TESTNET_TESTS === "1";

describe.skipIf(!runTestnet)(
  "Live Stellar Testnet integration (sdf-testanchor)",
  () => {
    it(
      "initiates a real SEP-24 deposit via usePayWithNaira against testanchor.stellar.org",
      async () => {
        const ramp = createRamp({
          network: "testnet",
          anchorId: "sdf-testanchor",
          signer: keypairSigner(generateEphemeralTestnetSecret()),
        });

        const { result, unmount } = renderHook(() =>
          usePayWithNaira({ ramp, assetCode: "SRT" })
        );

        let started: { id: string; url: string } | undefined;
        await act(async () => {
          started = await result.current.start("10");
        });

        expect(started).toBeDefined();
        expect(started?.id).toBeTruthy();
        expect(started?.url && isSafeHttpUrl(started.url)).toBe(true);
        expect(started?.url).toContain("testanchor.stellar.org");
        expect(result.current.phase).toBe("awaiting_user");
        expect(result.current.transactionId).toBe(started?.id);

        unmount();
      },
      30_000
    );

    it(
      "initiates a real SEP-24 withdrawal via useCashOutToNaira against testanchor.stellar.org",
      async () => {
        const ramp = createRamp({
          network: "testnet",
          anchorId: "sdf-testanchor",
          signer: keypairSigner(generateEphemeralTestnetSecret()),
        });

        const { result, unmount } = renderHook(() =>
          useCashOutToNaira({ ramp, assetCode: "SRT" })
        );

        let started: { id: string; url: string } | undefined;
        await act(async () => {
          started = await result.current.start("10");
        });

        expect(started).toBeDefined();
        expect(started?.id).toBeTruthy();
        expect(started?.url && isSafeHttpUrl(started.url)).toBe(true);
        expect(started?.url).toContain("testanchor.stellar.org");
        expect(result.current.phase).toBe("awaiting_user");

        unmount();
      },
      30_000
    );

    it(
      "fetches a real SEP-38 indicative quote via useRampQuote against testanchor.stellar.org",
      async () => {
        const anchor = getAnchor("sdf-testanchor");
        const srt = anchor.assets.find((a) => a.code === "SRT");
        expect(srt).toBeDefined();

        const ramp = createRamp({
          network: "testnet",
          anchorId: "sdf-testanchor",
          signer: keypairSigner(generateEphemeralTestnetSecret()),
        });

        const { result, unmount } = renderHook(() =>
          useRampQuote({
            ramp,
            sellAsset: `stellar:SRT:${srt!.issuer}`,
            buyAsset: "iso4217:USD",
            sellAmount: "10",
            context: "sep6",
            debounceMs: 5000,
          })
        );

        await act(async () => {
          await result.current.refresh();
        });

        expect(result.current.error).toBeUndefined();
        expect(result.current.quote).toBeDefined();
        expect(Number(result.current.quote?.price)).toBeGreaterThan(0);
        expect(Number(result.current.quote?.buyAmount)).toBeGreaterThan(0);

        unmount();
      },
      30_000
    );
  }
);
