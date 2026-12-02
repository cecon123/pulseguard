import { useState } from "react";
import { Check, Copy, Plus, Send, Terminal, Zap } from "lucide-react";
import { parseEther, type Address } from "viem";
import { PULSEGUARD_VAULT_ABI } from "../lib/abi";
import { getBaseClient, getBaseWalletClient, type DualChainSnapshot } from "../lib/client";
import { buildPushTickCastCommand, formatUsdE8, parseUsdE8 } from "../lib/format";

interface ConsoleViewProps {
  snapshot: DualChainSnapshot;
  walletAddress: Address | null;
  onRefresh: () => void;
}

export function ConsoleView({ snapshot, walletAddress, onRefresh }: ConsoleViewProps) {
  const { vault, deployment } = snapshot;

  // Arm form
  const [label, setLabel] = useState("ETH/USDC Flash Stop-Loss");
  const [actionType, setActionType] = useState<number>(0);
  const [triggerPrice, setTriggerPrice] = useState("3050.00");
  const [notionalEth, setNotionalEth] = useState("1.5");

  // Market tick form
  const [shockPrice, setShockPrice] = useState("2990.00");
  const [busy, setBusy] = useState(false);
  const [txMsg, setTxMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleArmPosition(e: React.FormEvent) {
    e.preventDefault();
    if (!walletAddress) return;
    setBusy(true);
    setTxMsg(null);
    try {
      const priceE8 = parseUsdE8(triggerPrice);
      const notionalWei = parseEther(notionalEth || "1");
      const wallet = getBaseWalletClient(walletAddress);
      const hash = await wallet.writeContract({
        address: deployment.vaultAddress,
        abi: PULSEGUARD_VAULT_ABI,
        functionName: "armPosition",
        args: [label.trim(), actionType, priceE8, notionalWei],
      });
      setTxMsg(`Armed position on Base Sepolia (${hash}). Waiting confirmation…`);
      await getBaseClient(deployment).waitForTransactionReceipt({ hash });
      setTxMsg(`Confirmed! PositionArmed emitted — Reactive Omni is mirroring your rule on Lasna now.`);
      onRefresh();
    } catch (err) {
      setTxMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handlePushTick(targetPriceStr?: string) {
    if (!walletAddress) return;
    setBusy(true);
    setTxMsg(null);
    try {
      const priceE8 = parseUsdE8(targetPriceStr ?? shockPrice);
      const wallet = getBaseWalletClient(walletAddress);
      const hash = await wallet.writeContract({
        address: deployment.vaultAddress,
        abi: PULSEGUARD_VAULT_ABI,
        functionName: "pushMarketTick",
        args: [priceE8],
      });
      setTxMsg(`MarketTick submitted on Base Sepolia (${hash}). Waiting for Reactive Omni callback…`);
      await getBaseClient(deployment).waitForTransactionReceipt({ hash });
      onRefresh();
      // Poll twice over 6s to capture the live Reactive Omni callback automatically
      setTimeout(onRefresh, 3000);
      setTimeout(onRefresh, 7000);
      setTxMsg(`Base Sepolia MarketTick confirmed (${hash}). Watching Reactive Lasna → Base Sepolia callback…`);
    } catch (err) {
      setTxMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  let cli = "";
  try {
    cli = buildPushTickCastCommand(deployment.vaultAddress, parseUsdE8(shockPrice || "3000"), deployment.baseRpc);
  } catch {
    cli = "";
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6">
        <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#059669]">
          Live Cross-Chain Execution Console
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111318]">
          Arm Rules &amp; Trigger Live Reactive Omni Loops
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#475569]">
          Current Base Sepolia spot reference:{" "}
          <span className="font-mono font-bold text-[#111318]">{formatUsdE8(vault.currentPriceE8)}</span>.
          Arm a threshold below, then emit a <code className="rounded bg-[#EEF1F5] px-1 text-xs">MarketTick</code>{" "}
          to watch Reactive Lasna detect the breach and deliver an authorized callback back to Base Sepolia in seconds.
        </p>
      </section>

      {txMsg && (
        <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 font-mono text-xs break-all text-[#065F46]">
          {txMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Arm New Position */}
        <section className="min-w-0 rounded-xl border border-[#E4E7EC] bg-white p-5 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#059669]" />
            <h2 className="text-sm font-bold text-[#111318]">1. Arm Protection Position (Base Sepolia)</h2>
          </div>

          <form onSubmit={handleArmPosition} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#475569]">Position Label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#111318] focus:border-[#111318] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 0, name: "Stop-Loss", hint: "price ≤ trigger" },
                { id: 1, name: "Take-Profit", hint: "price ≥ trigger" },
                { id: 2, name: "Liq Shield", hint: "price ≤ trigger" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActionType(opt.id)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    actionType === opt.id
                      ? "border-[#111318] bg-[#111318] text-white"
                      : "border-[#E4E7EC] bg-[#F8FAFC] text-[#111318] hover:border-[#94A3B8]"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.name}</div>
                  <div
                    className={`mt-0.5 font-mono text-[10px] ${
                      actionType === opt.id ? "text-[#94A3B8]" : "text-[#64748B]"
                    }`}
                  >
                    {opt.hint}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569]">Trigger Price (USD)</label>
                <input
                  type="text"
                  value={triggerPrice}
                  onChange={(e) => setTriggerPrice(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs tabular-nums focus:border-[#111318] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Protected Size (ETH)</label>
                <input
                  type="text"
                  value={notionalEth}
                  onChange={(e) => setNotionalEth(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs tabular-nums focus:border-[#111318] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!walletAddress || busy}
              className="w-full rounded-lg bg-[#111318] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#272B33] disabled:opacity-45"
            >
              {busy ? "Confirming on Base Sepolia…" : "Arm Position On-Chain"}
            </button>
            {!walletAddress && (
              <p className="font-mono text-[11px] text-[#64748B]">
                Connect a Base Sepolia wallet in the top bar to arm positions or broadcast live ticks.
              </p>
            )}
          </form>
        </section>

        {/* Emit Market Shock Tick + CLI */}
        <section className="min-w-0 space-y-4 lg:col-span-6">
          <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-[#D97706]" />
              <h2 className="text-sm font-bold text-[#111318]">2. Emit Live Price Tick (Origin Event)</h2>
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Emits <code className="font-mono">MarketTick</code> on Base Sepolia (200ms blocks), triggering{" "}
              <code className="font-mono">PulseGuardReactor.react()</code> on Lasna.
            </p>

            <div className="mt-3.5 flex gap-2">
              <input
                type="text"
                value={shockPrice}
                onChange={(e) => setShockPrice(e.target.value)}
                className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm font-semibold tabular-nums focus:border-[#111318] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handlePushTick()}
                disabled={!walletAddress || busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
                Push Tick
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { label: "Flash Crash $2,950", price: "2950.00" },
                { label: "Recovery $3,200", price: "3200.00" },
                { label: "Breakout $3,480", price: "3480.00" },
              ].map((p) => (
                <button
                  key={p.price}
                  type="button"
                  onClick={() => setShockPrice(p.price)}
                  className="rounded border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] text-[#475569] hover:border-[#111318] hover:text-[#111318]"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <Terminal className="h-3.5 w-3.5 text-[#475569]" />
                Reproduce via Foundry CLI
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(cli);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }}
                className="inline-flex items-center gap-1 rounded border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-[#475569]"
              >
                {copied ? <Check className="h-3 w-3 text-[#059669]" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="mt-2.5 overflow-x-auto rounded-lg bg-[#111318] p-3.5 font-mono text-[11px] leading-relaxed text-[#E2E8F0]">
              {cli}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
