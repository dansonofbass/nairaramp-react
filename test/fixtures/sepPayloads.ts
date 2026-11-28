import type { AnchorTransaction, Quote } from "@nairaramp/core";

export const SAMPLE_STELLAR_TX_HASH =
  "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";

/**
 * Realistic SEP-24 deposit lifecycle payloads matching SDF Test Anchor responses.
 */
export const SEP24_DEPOSIT_LIFECYCLE: readonly AnchorTransaction[] = [
  {
    id: "sep24-dep-001",
    status: "incomplete",
    message: "Waiting for user to complete interactive KYC and transfer form",
  },
  {
    id: "sep24-dep-001",
    status: "pending_user_transfer_start",
    amount_in: "50000.00",
    amount_out: "31.25",
    message: "Awaiting NGN bank transfer from user",
  },
  {
    id: "sep24-dep-001",
    status: "pending_user_transfer_complete",
    amount_in: "50000.00",
    amount_out: "31.25",
    message: "Bank transfer received, confirming settlement",
  },
  {
    id: "sep24-dep-001",
    status: "pending_anchor",
    amount_in: "50000.00",
    amount_out: "31.25",
    message: "Anchor converting NGN to USDC",
  },
  {
    id: "sep24-dep-001",
    status: "pending_stellar",
    amount_in: "50000.00",
    amount_out: "31.25",
    message: "Submitting Stellar payment transaction",
  },
  {
    id: "sep24-dep-001",
    status: "completed",
    amount_in: "50000.00",
    amount_out: "31.25",
    stellar_transaction_id: SAMPLE_STELLAR_TX_HASH,
    message: "USDC credited to Stellar account",
  },
] as unknown as readonly AnchorTransaction[];

/**
 * Realistic SEP-24 withdrawal lifecycle payloads matching SDF Test Anchor responses.
 */
export const SEP24_WITHDRAWAL_LIFECYCLE: readonly AnchorTransaction[] = [
  {
    id: "sep24-wd-001",
    status: "incomplete",
    message: "Waiting for user bank account details",
  },
  {
    id: "sep24-wd-001",
    status: "pending_user_transfer_start",
    amount_in: "25.00",
    amount_out: "39800.00",
    withdraw_anchor_account:
      "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    withdraw_memo: "0000000000000000000000000000000000000000000000000000000000001234",
    withdraw_memo_type: "hash",
    message: "Ready for Stellar payment submission",
  },
  {
    id: "sep24-wd-001",
    status: "pending_anchor",
    amount_in: "25.00",
    amount_out: "39800.00",
    stellar_transaction_id: SAMPLE_STELLAR_TX_HASH,
    message: "Initiating NGN payout to bank account",
  },
  {
    id: "sep24-wd-001",
    status: "completed",
    amount_in: "25.00",
    amount_out: "39800.00",
    stellar_transaction_id: SAMPLE_STELLAR_TX_HASH,
    message: "NGN payout settled",
  },
] as unknown as readonly AnchorTransaction[];

/**
 * Realistic SEP-38 indicative quote fixtures.
 */
export const SEP38_QUOTE_FIXTURES: readonly Quote[] = [
  {
    sellAsset: "iso4217:NGN",
    buyAsset:
      "stellar:USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    sellAmount: "50000.00",
    buyAmount: "31.25",
    price: "1600.00",
    totalFee: "250.00",
    feeAsset: "iso4217:NGN",
  },
  {
    sellAsset:
      "stellar:SRT:GCDNJUBQSX7AJWLJACMJ7I4BC3Z47BQUTMHEICZLE6MU4KQBRYG5JY6B",
    buyAsset: "iso4217:USD",
    sellAmount: "10.00",
    buyAmount: "9.85",
    price: "1.0152",
    totalFee: "0.15",
    feeAsset: "iso4217:USD",
  },
];
