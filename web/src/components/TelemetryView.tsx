import { Activity, ArrowRight, CheckCircle2, ExternalLink, Shield, Timer, Zap } from "lucide-react";
import { baseAddressUrl, baseTxUrl, lasnaAddressUrl, lasnaTxUrl } from "../config/chains";
import type { DualChainSnapshot } from "../lib/client";
import {
  actionTypeLabel,
  formatEthShort,
  formatTime,
  formatUsdE8,
  shortAddress,
  statusLabel,
} from "../lib/format";
import { PriceTriggerChart } from "./PriceTriggerChart";

interface TelemetryViewProps {
  snapshot: DualChainSnapshot;
  onGoConsole: () => void;
}

export function TelemetryView({ snapshot, onGoConsole }: TelemetryViewProps) {
  const { vault, reactor, positions, ticks, executions, reactions, deployment } = snapshot;

  const totalLat = executions.reduce((acc, e) => acc + Number(e.latencySeconds), 0);
  const avgLat = executions.length > 0 ? totalLat / executions.length : Number(vault.avgLatencySeconds);
  const avgLatLabel = executions.length > 0 ? `${avgLat.toFixed(2)}s` : "—";
  const legacyBaseline = 14; // Typical legacy ~7s reactive block + callback wait
  const speedup = avgLat > 0 ? (legacyBaseline / avgLat).toFixed(1) : "—";

  return (
    <div className="space-y-6">
      {/* Executive Header + Obsidian 3-Hop Live Strip */}
      <section className="overflow-hidden rounded-xl border border-[#E4E7EC] bg-white">
        <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#059669]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                {reactor.subscribed ? "Reactive Omni Subscribed" : "Pending Subscription"}
              </span>
              <span className="font-mono text-[11px] text-[#64748B]">
                Base Sepolia (200ms) ⇄ Reactive Lasna (~1s CometBFT)
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111318] sm:text-[28px]">
              Sub-Second Cross-Chain DeFi Protection
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#475569]">
              Autonomous Stop-Loss, Take-Profit, and Liquidation Shield on Base Sepolia powered by{" "}
              <code className="rounded bg-[#EEF1F5] px-1.5 py-0.5 text-xs">Reactive Omni</code>.
              Zero off-chain bots, zero cron jobs — every loop executes on-chain and records real timestamp latency.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoConsole}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#111318] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#272B33]"
          >
            Trigger Live Loop
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Obsidian 3-Hop Architecture Telemetry Strip */}
        <div className="grid gap-3 border-t border-[#1F242D] bg-[#111318] px-5 py-4 text-white sm:grid-cols-3 sm:px-6">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#1F2937] font-mono text-[11px] font-bold text-[#10B981]">
              1
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold">Hop 1 · Base Sepolia Origin</div>
              <div className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                <a
                  href={baseAddressUrl(deployment.vaultAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  Vault {shortAddress(deployment.vaultAddress)}
                </a>{" "}
                · {vault.totalTicks.toString()} ticks
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#1F2937] font-mono text-[11px] font-bold text-[#10B981]">
              2
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold">Hop 2 · Reactive Lasna Omni</div>
              <div className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                <a
                  href={lasnaAddressUrl(deployment.reactorAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  Reactor {shortAddress(deployment.reactorAddress)}
                </a>{" "}
                · {reactor.totalCallbacksRequested.toString()} callbacks
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#1F2937] font-mono text-[11px] font-bold text-[#10B981]">
              3
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold">Hop 3 · Verified Proxy Callback</div>
              <div className="mt-0.5 font-mono text-[11px] text-[#10B981] tabular-nums">
                {vault.executedPositions.toString()} executed · avg {avgLatLabel} end-to-end
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Dual-Chain KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>ETH/USDC Reference</span>
            <Activity className="h-3.5 w-3.5 text-[#111318]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#111318] tabular-nums">
            {formatUsdE8(vault.currentPriceE8)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#64748B]">
            Base block #{snapshot.baseBlock.toLocaleString("en-US")}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Avg Loop Latency</span>
            <Timer className="h-3.5 w-3.5 text-[#059669]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold tracking-tight text-[#059669] tabular-nums">
              {avgLatLabel}
            </span>
            {executions.length > 0 && (
              <span className="font-mono text-[11px] font-semibold text-[#059669]">
                {speedup}× vs 7s chains
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Measured on-chain Δt (origin → CB)</div>
        </div>

        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Protections Fired</span>
            <Shield className="h-3.5 w-3.5 text-[#111318]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold tracking-tight text-[#111318] tabular-nums">
              {vault.executedPositions.toString()}
            </span>
            <span className="font-mono text-xs text-[#64748B]">
              / {vault.totalPositions.toString()} total ({vault.armedPositions.toString()} armed)
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {reactions.length} reactions indexed on Lasna
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Gas Reserves</span>
            <Zap className="h-3.5 w-3.5 text-[#D97706]" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold tracking-tight text-[#111318] tabular-nums">
            {formatEthShort(reactor.reactBalanceWei, 2)} <span className="text-xs font-medium text-[#64748B]">lREACT</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
            Vault CB reserve: {formatEthShort(vault.callbackReserveWei, 4)} ETH
          </div>
        </div>
      </section>

      {/* Main Grid: SVG Price & Trigger Chart + Measured Latency Benchmark */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-xl border border-[#E4E7EC] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111318]">
                Live Base Sepolia Price &amp; Omni Trigger Pins
              </h2>
              <p className="text-xs text-[#64748B]">
                Dashed lines show armed/triggered thresholds; emerald nodes mark verified Reactive callbacks.
              </p>
            </div>
            <span className="rounded border border-[#E4E7EC] bg-[#F5F6F8] px-2 py-0.5 font-mono text-[11px] text-[#475569]">
              {ticks.length} on-chain ticks
            </span>
          </div>
          <div className="mt-4">
            <PriceTriggerChart ticks={ticks} positions={positions} executions={executions} />
          </div>
        </section>

        {/* Measured Latency Benchmark & Verified Loop Proofs */}
        <section className="min-w-0 rounded-xl border border-[#E4E7EC] bg-white p-5 lg:col-span-5">
          <h2 className="text-sm font-bold text-[#111318]">
            Measured Full-Loop Latency (Every Second Counts)
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            On-chain timestamp delta from Base Sepolia <code className="font-mono">MarketTick</code>{" "}
            through Reactive Omni (~1s finality) to verified Base Sepolia callback settlement.
          </p>

          <div className="mt-4 space-y-3">
            {/* Reactive Omni Measured Bar */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#059669]">PulseGuard on Reactive Omni (Measured)</span>
                <span className="font-mono font-bold text-[#059669] tabular-nums">
                  {executions.length > 0 ? `${avgLatLabel} avg` : "Pending"}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                <div
                  className="h-full rounded-full bg-[#059669]"
                  style={{ width: `${Math.min(100, Math.max(12, (avgLat / 18) * 100))}%` }}
                />
              </div>
            </div>

            {/* Legacy 7s Reactive Bar */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#64748B]">Legacy ~7s Reactive Chains (2-block settle)</span>
                <span className="font-mono text-[#64748B] tabular-nums">~14–18s</span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                <div className="h-full w-[85%] rounded-full bg-[#CBD5E1]" />
              </div>
            </div>
          </div>

          {/* Clickable 3-Hop Proofs */}
          <div className="mt-5 border-t border-[#F1F5F9] pt-4">
            <div className="text-xs font-semibold text-[#111318]">
              Verified Cross-Chain Loop Proofs
            </div>
            {deployment.loopProofs.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B]">
                Live executions appear below as Reactive Omni delivers callbacks.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {deployment.loopProofs.map((proof) => (
                  <div
                    key={proof.originTxHash}
                    className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111318]">{proof.label}</span>
                      <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#059669] tabular-nums">
                        {proof.latencySeconds}s · Δ{proof.blockDelta} blk
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 font-mono text-[10.5px]">
                      <a
                        href={baseTxUrl(proof.originTxHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#111318] hover:text-[#059669] underline"
                      >
                        Origin Tx <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      {proof.reactiveTxHash && (
                        <a
                          href={lasnaTxUrl(proof.reactiveTxHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[#111318] hover:text-[#059669] underline"
                        >
                          Lasna react() <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      <a
                        href={baseTxUrl(proof.callbackTxHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-[#059669] hover:underline"
                      >
                        Callback Tx <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Protected Positions & On-Chain Latency Table */}
      <section className="min-w-0 overflow-hidden rounded-xl border border-[#E4E7EC] bg-white">
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#111318]">
            Protected Positions &amp; Execution Telemetry ({positions.length})
          </h2>
          <span className="hidden font-mono text-[11px] text-[#64748B] sm:inline">
            Authorized via onlyServiceProvider + onlyCallbackSender
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-2.5">Position</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5 text-right">Entry</th>
                <th className="px-4 py-2.5 text-right">Trigger</th>
                <th className="px-4 py-2.5 text-right">Fill Price</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Loop Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {positions.map((p) => {
                const blkDelta =
                  p.callbackBlock > p.originBlock ? (p.callbackBlock - p.originBlock).toString() : "0";
                return (
                  <tr key={p.id.toString()} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#111318]">
                        #{p.id.toString()} · {p.label}
                      </div>
                      <div className="font-mono text-[11px] text-[#64748B]">
                        Owner {shortAddress(p.owner)} · Armed {formatTime(p.armedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#111318]">
                        {actionTypeLabel(p.actionType)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#475569] tabular-nums">
                      {formatUsdE8(p.entryPriceE8)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#111318] tabular-nums">
                      {formatUsdE8(p.triggerPriceE8)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#111318] tabular-nums">
                      {p.status === 1 ? formatUsdE8(p.executedPriceE8) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                          p.status === 1
                            ? "border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                            : p.status === 0
                              ? "border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                              : "bg-[#F1F5F9] text-[#64748B]"
                        }`}
                      >
                        {p.status === 1 && <CheckCircle2 className="h-3 w-3" />}
                        {statusLabel(p.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {p.status === 1 ? (
                        <div>
                          <span className="font-bold text-[#059669]">{p.latencySeconds.toString()}s</span>
                          <div className="text-[10px] text-[#64748B]">
                            Tick #{p.originTickId.toString()} · Δ{blkDelta} blk
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#94A3B8]">Listening…</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
