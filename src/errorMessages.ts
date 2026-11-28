import type { NairaRampError, NairaRampErrorCode } from "@nairaramp/core";

/**
 * Default user-facing error guidance mapped exhaustively across all
 * `@nairaramp/core` `NairaRampErrorCode` values.
 */
export const ERROR_MESSAGES: Record<NairaRampErrorCode, string> = {
  AUTH_FAILED:
    "Authentication with the anchor failed. Please try signing in again.",
  ANCHOR_UNREACHABLE:
    "Could not reach the anchor server. Check your connection and try again.",
  ANCHOR_NOT_FOUND: "The selected Stellar anchor is not recognized.",
  KYC_REQUIRED:
    "Identity verification (KYC) is required by the anchor before continuing.",
  QUOTE_EXPIRED:
    "Your exchange rate quote expired. Request a fresh quote to continue.",
  QUOTE_UNAVAILABLE:
    "Exchange rate quote is currently unavailable for this pair or amount.",
  UNSUPPORTED_ASSET:
    "This Stellar asset is not supported by the selected anchor.",
  SIGNER_REJECTED: "Wallet signature was cancelled or rejected.",
  TRANSACTION_FAILED:
    "The transaction could not be completed. Please try again.",
  MAINNET_NOT_ALLOWED:
    "Mainnet transactions are disabled in the current configuration.",
  ANCHOR_NOT_VERIFIED:
    "This anchor's mainnet verification is outdated and cannot be used.",
};

/**
 * Resolves a human-readable message for a `NairaRampError` using optional
 * per-code overrides, falling back to `ERROR_MESSAGES` and then `error.message`.
 */
export function getErrorMessage(
  error: NairaRampError | undefined,
  overrides?: Partial<Record<NairaRampErrorCode, string>>
): string | undefined {
  if (!error) {
    return undefined;
  }
  const code = error.code;
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, code)) {
    const custom = overrides[code];
    if (custom !== undefined) {
      return custom;
    }
  }
  if (Object.prototype.hasOwnProperty.call(ERROR_MESSAGES, code)) {
    return ERROR_MESSAGES[code];
  }
  return error.message;
}
