import { NairaRampError, isNairaRampError } from "@nairaramp/core";

/**
 * Normalizes any thrown value into a `NairaRampError` instance.
 */
export function ensureNairaRampError(err: unknown): NairaRampError {
  if (isNairaRampError(err)) {
    return err;
  }
  const message = err instanceof Error ? err.message : String(err);
  return new NairaRampError("TRANSACTION_FAILED", message, { cause: err });
}

/**
 * Returns true only for well-formed `http:` or `https:` URLs.
 */
export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Builds a Stellar Expert transaction explorer URL for a 64-char hex Stellar
 * transaction hash. Returns `undefined` if `txHash` is not a valid hex hash.
 */
export function getStellarExplorerUrl(
  txHash: string | undefined,
  network: "testnet" | "mainnet" = "testnet"
): string | undefined {
  if (!txHash || !/^[0-9a-fA-F]{64}$/.test(txHash)) {
    return undefined;
  }
  const segment = network === "mainnet" ? "public" : "testnet";
  return `https://stellar.expert/explorer/${segment}/tx/${txHash}`;
}


