# Stellar Testnet Checkout Example

A minimal, runnable React + Vite application demonstrating `@nairaramp/react` and `@nairaramp/core` against Stellar Testnet (`sdf-testanchor` at `testanchor.stellar.org`).

## Run in Under 5 Minutes

### Prerequisites
- Node.js 20+ and pnpm 9+
- [Freighter Wallet](https://www.freighter.app/) browser extension switched to **Testnet** (or use the built-in ephemeral Testnet keypair toggle for quick SEP-10/SEP-24/SEP-38 testing without an extension)

### 1. Build the library at the repository root

```bash
# From the repository root
pnpm install
pnpm build
```

### 2. Install and start the example

```bash
cd examples/testnet-checkout
pnpm install
pnpm dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

## Expected Output & Flow

1. **Anchor Discovery (`useAnchors`)**: The header displays `SDF Test Anchor (testanchor.stellar.org)` and lists its supported Testnet assets (`SRT`, `USDC`) plus SEP capabilities (`sep6`, `sep10`, `sep12`, `sep24`, `sep38`).
2. **Live SEP-38 Quote (`useRampQuote`)**: Enter an amount (e.g., `10`) to fetch a live indicative quote for `SRT -> USD` from `testanchor.stellar.org`.
3. **SEP-24 Deposit (`PayWithNaira`) / Withdrawal (`CashOutToNaira`)**:
   - Click **Pay with Naira** or **Cash out to Naira**.
   - A popup opens synchronously to `https://testanchor.stellar.org/sep24/...` (or renders a fallback **"Continue to the anchor"** link if your browser blocks popups).
   - Complete the interactive test-anchor form in the popup.
4. **Live Status & Localization (`StatusTimeline`)**:
   - Switch between **English, Yoruba, Hausa, Igbo, and Pidgin** labels and **Light / Dark / System** themes.
   - When the transaction completes, the Stellar transaction hash is linked directly to **Stellar Expert (Testnet)** via `getStellarExplorerUrl`.
