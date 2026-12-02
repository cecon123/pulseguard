import { ExternalLink, Layers, Radio } from "lucide-react";
import {
  BASE_SEPOLIA_CALLBACK_PROXY,
  OMNI_SYSTEM_CONTRACT,
  baseAddressUrl,
  lasnaAddressUrl,
} from "../config/chains";
import type { DualChainSnapshot } from "../lib/client";
import { formatEthShort, formatTime, formatUsdE8 } from "../lib/format";

export function ArchitectureView({ snapshot }: { snapshot: DualChainSnapshot }) {
  const { deployment, reactor, reactions, vault } = snapshot;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#111318]" />
            <h1 className="text-base font-bold text-[#111318]">
              Deployed Contracts (Dual-Chain Omni)
            </h1>
          </div>
          <dl className="mt-4 divide-y divide-[#F1F5F9] text-xs">
            {[
              {
                label: "PulseGuardVault (Base Sepolia 84532)",
                value: deployment.vaultAddress,
                url: baseAddressUrl(deployment.vaultAddress),
              },
              {
                label: "Base Sepolia Callback Proxy",
                value: BASE_SEPOLIA_CALLBACK_PROXY,
                url: baseAddressUrl(BASE_SEPOLIA_CALLBACK_PROXY),
              },
              {
                label: "PulseGuardReactor (Reactive Lasna 5318007)",
                value: deployment.reactorAddress,
                url: lasnaAddressUrl(deployment.reactorAddress),
              },
              {
                label: "Reactive Omni SYSTEM Contract",
                value: OMNI_SYSTEM_CONTRACT,
                url: lasnaAddressUrl(OMNI_SYSTEM_CONTRACT),
              },
              {
                label: "Deployer / Admin",
                value: deployment.deployer,
                url: baseAddressUrl(deployment.deployer),
              },
            ].map((row) => (
              <div key={row.label} className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center">
                <dt className="font-medium text-[#64748B]">{row.label}</dt>
                <dd className="font-mono text-[11px]">
                  <a
                    href={row.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#111318] hover:text-[#059669] underline"
                  >
                    {row.value}
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="min-w-0 rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#059669]" />
            <h2 className="text-base font-bold text-[#111318]">
              Live Reactive Lasna State (Direct RPC)
            </h2>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">Subscription Status</div>
              <div className="mt-1 font-mono font-bold text-[#059669]">
                {reactor.subscribed ? "ACTIVE (3 Topics)" : "UNSUBSCRIBED"}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">Ticks Processed on Lasna</div>
              <div className="mt-1 font-mono font-bold text-[#111318] tabular-nums">
                {reactor.totalTicksProcessed.toString()}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">requestCallbackV_1_0 Calls</div>
              <div className="mt-1 font-mono font-bold text-[#111318] tabular-nums">
                {reactor.totalCallbacksRequested.toString()}
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">Callback Gas Limit</div>
              <div className="mt-1 font-mono font-bold text-[#111318] tabular-nums">
                {reactor.callbackGasLimit.toLocaleString("en-US")} gas
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">Reactor lREACT Reserve</div>
              <div className="mt-1 font-mono font-bold text-[#111318] tabular-nums">
                {formatEthShort(reactor.reactBalanceWei, 4)} lREACT
              </div>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">Vault Callback Reserve</div>
              <div className="mt-1 font-mono font-bold text-[#111318] tabular-nums">
                {formatEthShort(vault.callbackReserveWei, 5)} ETH
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Hop 2 Reactions Table */}
      <section className="min-w-0 overflow-hidden rounded-xl border border-[#E4E7EC] bg-white">
        <div className="border-b border-[#E4E7EC] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#111318]">
            Hop 2 · Reactive Lasna Reaction Log ({reactions.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-4 py-2.5">Reaction #</th>
                <th className="px-4 py-2.5">Position</th>
                <th className="px-4 py-2.5">Origin Tick</th>
                <th className="px-4 py-2.5 text-right">Triggering Price</th>
                <th className="px-4 py-2.5 text-right">Lasna Block</th>
                <th className="px-4 py-2.5 text-right">Reacted At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {reactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#64748B]">
                    No callbacks requested yet.
                  </td>
                </tr>
              ) : (
                reactions.map((r) => (
                  <tr key={r.id.toString()} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono font-semibold">#{r.id.toString()}</td>
                    <td className="px-4 py-3 font-mono">Position #{r.positionId.toString()}</td>
                    <td className="px-4 py-3 font-mono">Tick #{r.originTickId.toString()}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatUsdE8(r.priceE8)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#64748B] tabular-nums">
                      #{r.reactBlock.toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#64748B] tabular-nums">
                      {formatTime(r.reactTimestamp)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
