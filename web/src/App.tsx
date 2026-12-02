import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ExternalLink, RefreshCw, Wallet } from "lucide-react";
import type { Address } from "viem";
import { ArchitectureView } from "./components/ArchitectureView";
import { ConsoleView } from "./components/ConsoleView";
import { TelemetryView } from "./components/TelemetryView";
import { baseAddressUrl, lasnaAddressUrl } from "./config/chains";
import {
  connectBaseSepoliaWallet,
  fetchDualChainSnapshot,
  type DualChainSnapshot,
} from "./lib/client";
import { shortAddress } from "./lib/format";

type TabId = "telemetry" | "console" | "architecture";

function parseTab(): TabId {
  const h = window.location.hash.replace(/^#\/?/, "");
  if (h === "console" || h === "architecture") return h;
  return "telemetry";
}

export default function App() {
  const [tab, setTab] = useState<TabId>(() => parseTab());
  const [snapshot, setSnapshot] = useState<DualChainSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<Address | null>(null);
  const [connecting, setConnecting] = useState(false);

  const navigate = useCallback((next: TabId) => {
    setTab(next);
    window.location.hash = next === "telemetry" ? "#/" : `#/${next}`;
  }, []);

  useEffect(() => {
    const onHash = () => setTab(parseTab());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDualChainSnapshot();
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch dual-chain RPC state.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleConnect() {
    setConnecting(true);
    try {
      const addr = await connectBaseSepoliaWallet();
      setWallet(addr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet connection cancelled.");
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F6F8] text-[#111318]">
      <header className="sticky top-0 z-30 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigate("telemetry")}
            className="flex items-center gap-2.5 text-left"
          >
            <img src="./favicon.svg" alt="PulseGuard" className="h-8 w-8 rounded-lg" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold tracking-tight text-[#111318]">
                  PulseGuard
                </span>
                <span className="hidden rounded border border-[#E4E7EC] bg-[#F5F6F8] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#475569] sm:inline-block">
                  REACTIVE OMNI
                </span>
              </div>
              <div className="hidden font-mono text-[10px] text-[#64748B] sm:block">
                {snapshot
                  ? `Base #${snapshot.baseBlock.toLocaleString("en-US")} · Lasna #${snapshot.lasnaBlock.toLocaleString("en-US")}`
                  : "Syncing dual-chain RPC…"}
              </div>
            </div>
          </button>

          <nav className="hidden items-center gap-1 md:flex">
            {[
              { id: "telemetry" as const, label: "Live Telemetry" },
              { id: "console" as const, label: "Trigger Console" },
              { id: "architecture" as const, label: "Omni Contracts" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  tab === item.id
                    ? "bg-[#111318] text-white"
                    : "text-[#475569] hover:bg-[#F5F6F8] hover:text-[#111318]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E4E7EC] bg-white text-[#475569] hover:text-[#111318]"
              title="Refresh Base Sepolia & Lasna state"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            {wallet ? (
              <div className="flex items-center gap-1.5 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 font-mono text-xs font-medium text-[#059669]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                {shortAddress(wallet)}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnect}
                disabled={connecting}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#111318] px-3.5 text-xs font-semibold text-white hover:bg-[#272B33]"
              >
                <Wallet className="h-3.5 w-3.5" />
                {connecting ? "Connecting…" : "Connect Base"}
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-1 overflow-x-auto border-t border-[#E4E7EC] bg-[#F5F6F8] px-3 py-1.5 md:hidden">
          {[
            { id: "telemetry" as const, label: "Live Telemetry" },
            { id: "console" as const, label: "Trigger Console" },
            { id: "architecture" as const, label: "Omni Contracts" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                tab === item.id ? "bg-[#111318] text-white" : "text-[#475569]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {error && !snapshot ? (
          <div className="rounded-xl border border-[#FECACA] bg-white p-8 text-center">
            <AlertCircle className="mx-auto h-7 w-7 text-[#DC2626]" />
            <h2 className="mt-3 text-base font-bold">Unable to hydrate dual-chain state</h2>
            <p className="mx-auto mt-1.5 max-w-lg font-mono text-xs text-[#64748B]">{error}</p>
            <button
              type="button"
              onClick={refresh}
              className="mt-4 rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white"
            >
              Retry RPC
            </button>
          </div>
        ) : !snapshot ? (
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-xl border border-[#E4E7EC] bg-white" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl border border-[#E4E7EC] bg-white" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {tab === "telemetry" && (
              <TelemetryView snapshot={snapshot} onGoConsole={() => navigate("console")} />
            )}
            {tab === "console" && (
              <ConsoleView snapshot={snapshot} walletAddress={wallet} onRefresh={refresh} />
            )}
            {tab === "architecture" && <ArchitectureView snapshot={snapshot} />}
          </>
        )}
      </main>

      <footer className="border-t border-[#E4E7EC] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-[#64748B] sm:flex-row sm:px-6">
          <div>
            <span className="font-semibold text-[#111318]">PulseGuard</span> · Reactive Omni Buildathon
            (Every Second Counts)
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            {snapshot && (
              <>
                <a
                  href={baseAddressUrl(snapshot.deployment.vaultAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#111318]"
                >
                  BaseScan <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={lasnaAddressUrl(snapshot.deployment.reactorAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#111318]"
                >
                  Reactscan <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
            <a
              href="https://github.com/cecon123/pulseguard"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#111318]"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
