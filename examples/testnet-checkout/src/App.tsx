import { useMemo, useState } from "react";
import {
  createRamp,
  freighterSigner,
  type NairaRampError,
  type TransactionStatus,
} from "@nairaramp/core";
import {
  NairaRampProvider,
  PayWithNaira,
  CashOutToNaira,
  StatusTimeline,
  useAnchors,
  useRampQuote,
  getErrorMessage,
  getStellarExplorerUrl,
  YORUBA_LABELS,
  HAUSA_LABELS,
  IGBO_LABELS,
  PIDGIN_LABELS,
  type ThemeMode,
  type TimelineStep,
} from "@nairaramp/react";

type LanguageKey = "en" | "yo" | "ha" | "ig" | "pcm";

const LANGUAGE_LABELS: Record<LanguageKey, Partial<Record<TimelineStep, string>> | undefined> = {
  en: undefined,
  yo: YORUBA_LABELS,
  ha: HAUSA_LABELS,
  ig: IGBO_LABELS,
  pcm: PIDGIN_LABELS,
};

function QuoteCard({ assetCode, issuer, amount }: { assetCode: string; issuer: string; amount: string }) {
  const { quote, loading, error, refresh } = useRampQuote({
    sellAsset: `stellar:${assetCode}:${issuer}`,
    buyAsset: "iso4217:USD",
    sellAmount: amount,
    context: "sep6",
    debounceMs: 400,
  });

  return (
    <div style={{ padding: "12px", border: "1px solid #d1d5db", borderRadius: "8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong>Live SEP-38 Indicative Quote</strong>
        <button type="button" onClick={() => void refresh()} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>
      {quote && (
        <p style={{ margin: "8px 0 0 0", fontSize: "14px" }}>
          {quote.sellAmount} {assetCode} ≈ {quote.buyAmount} USD (rate: {quote.price}, fee:{" "}
          {quote.totalFee} {quote.feeAsset})
        </p>
      )}
      {error && (
        <p style={{ margin: "8px 0 0 0", fontSize: "14px", color: "#b91c1c" }}>
          {getErrorMessage(error)}
        </p>
      )}
    </div>
  );
}

export function App() {
  const { anchors } = useAnchors({ network: "testnet", sep: "sep24" });
  const anchor = anchors[0];

  const [assetCode, setAssetCode] = useState<string>(anchor?.assets[0]?.code ?? "SRT");
  const [amount, setAmount] = useState<string>("10");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [language, setLanguage] = useState<LanguageKey>("en");
  const [status, setStatus] = useState<TransactionStatus | undefined>(undefined);
  const [lastTxHash, setLastTxHash] = useState<string | undefined>(undefined);
  const [lastError, setLastError] = useState<NairaRampError | undefined>(undefined);

  const ramp = useMemo(
    () =>
      createRamp({
        network: "testnet",
        anchorId: anchor?.id ?? "sdf-testanchor",
        signer: freighterSigner(),
      }),
    [anchor?.id]
  );

  const selectedAsset = anchor?.assets.find((a) => a.code === assetCode) ?? anchor?.assets[0];
  const explorerUrl = getStellarExplorerUrl(lastTxHash, "testnet");

  return (
    <NairaRampProvider ramp={ramp}>
      <main
        style={{
          maxWidth: "480px",
          margin: "32px auto",
          padding: "20px",
          display: "grid",
          gap: "16px",
          background: theme === "dark" ? "#111827" : "#ffffff",
          color: theme === "dark" ? "#f9fafb" : "#111827",
          borderRadius: "12px",
          border: "1px solid #e5e7eb",
        }}
      >
        <header>
          <h1 style={{ margin: "0 0 4px 0", fontSize: "20px" }}>
            @nairaramp/react — Stellar Testnet Checkout
          </h1>
          {anchor && (
            <p style={{ margin: 0, fontSize: "13px", opacity: 0.8 }}>
              Anchor: {anchor.name} ({anchor.homeDomain}) · SEPs: {anchor.seps.join(", ")}
            </p>
          )}
        </header>

        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <label style={{ display: "grid", gap: "4px", fontSize: "14px" }}>
            Asset
            <select value={assetCode} onChange={(e) => setAssetCode(e.target.value)}>
              {(anchor?.assets ?? []).map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "4px", fontSize: "14px" }}>
            Amount
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10"
            />
          </label>

          <label style={{ display: "grid", gap: "4px", fontSize: "14px" }}>
            Theme
            <select value={theme} onChange={(e) => setTheme(e.target.value as ThemeMode)}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
          </label>

          <label style={{ display: "grid", gap: "4px", fontSize: "14px" }}>
            Timeline Language
            <select value={language} onChange={(e) => setLanguage(e.target.value as LanguageKey)}>
              <option value="en">English</option>
              <option value="yo">Yoruba</option>
              <option value="ha">Hausa</option>
              <option value="ig">Igbo</option>
              <option value="pcm">Nigerian Pidgin</option>
            </select>
          </label>
        </section>

        {selectedAsset && (
          <QuoteCard
            assetCode={selectedAsset.code}
            issuer={selectedAsset.issuer}
            amount={amount}
          />
        )}

        <PayWithNaira
          assetCode={assetCode}
          amount={amount}
          theme={theme}
          onComplete={() => {
            setStatus("completed");
            setLastError(undefined);
          }}
          onError={(err) => {
            setStatus("error");
            setLastError(err);
          }}
        />

        <CashOutToNaira
          assetCode={assetCode}
          amount={amount}
          theme={theme}
          onComplete={(txHash) => {
            setStatus("completed");
            setLastTxHash(txHash);
            setLastError(undefined);
          }}
          onError={(err) => {
            setStatus("error");
            setLastError(err);
          }}
        />

        {lastError && (
          <p role="alert" style={{ margin: 0, fontSize: "14px", color: "#b91c1c" }}>
            [{lastError.code}] {getErrorMessage(lastError)}
          </p>
        )}

        <StatusTimeline
          status={status}
          labels={LANGUAGE_LABELS[language]}
          theme={theme}
          message={lastError?.message}
        />

        {explorerUrl && (
          <a href={explorerUrl} target="_blank" rel="noopener noreferrer">
            View transaction on Stellar Expert (Testnet)
          </a>
        )}
      </main>
    </NairaRampProvider>
  );
}
