import { createPublicClient, createWalletClient, custom, http, type Address } from "viem";
import {
  BASE_SEPOLIA_CHAIN,
  DEFAULT_DEPLOYMENT,
  LASNA_CHAIN,
  type PulseGuardDeployment,
} from "../config/chains";
import { PULSEGUARD_REACTOR_ABI, PULSEGUARD_VAULT_ABI } from "./abi";

export interface VaultOverview {
  admin: Address;
  callbackProxy: Address;
  reactiveSender: Address;
  currentPriceE8: bigint;
  totalTicks: bigint;
  totalPositions: bigint;
  armedPositions: bigint;
  executedPositions: bigint;
  avgLatencySeconds: bigint;
  callbackReserveWei: bigint;
}

export interface PositionData {
  id: bigint;
  owner: Address;
  label: string;
  actionType: number;
  status: number;
  notionalWei: bigint;
  entryPriceE8: bigint;
  triggerPriceE8: bigint;
  armedAt: bigint;
  executedAt: bigint;
  executedPriceE8: bigint;
  originTickId: bigint;
  originTimestamp: bigint;
  latencySeconds: bigint;
  originBlock: bigint;
  callbackBlock: bigint;
}

export interface TickData {
  tickId: bigint;
  priceE8: bigint;
  deltaBps: bigint;
  timestamp: bigint;
  blockNumber: bigint;
}

export interface ExecutionData {
  positionId: bigint;
  originTickId: bigint;
  actionType: number;
  triggerPriceE8: bigint;
  fillPriceE8: bigint;
  originTimestamp: bigint;
  callbackTimestamp: bigint;
  latencySeconds: bigint;
  originBlock: bigint;
  callbackBlock: bigint;
}

export interface ReactorOverview {
  owner: Address;
  originChainId: bigint;
  vaultAddress: Address;
  callbackGasLimit: bigint;
  subscribed: boolean;
  totalTicksProcessed: bigint;
  totalCallbacksRequested: bigint;
  activeRuleCount: bigint;
  lastTickId: bigint;
  lastPriceE8: bigint;
  lastReactTimestamp: bigint;
  reactBalanceWei: bigint;
}

export interface ReactionData {
  id: bigint;
  positionId: bigint;
  originTickId: bigint;
  priceE8: bigint;
  originTimestamp: bigint;
  reactTimestamp: bigint;
  reactBlock: bigint;
}

export interface DualChainSnapshot {
  deployment: PulseGuardDeployment;
  baseBlock: bigint;
  lasnaBlock: bigint;
  vault: VaultOverview;
  positions: PositionData[];
  ticks: TickData[];
  executions: ExecutionData[];
  reactor: ReactorOverview;
  reactions: ReactionData[];
}

export function getBaseClient(dep = DEFAULT_DEPLOYMENT) {
  return createPublicClient({
    chain: BASE_SEPOLIA_CHAIN,
    transport: http(dep.baseRpc, { timeout: 15_000 }),
  });
}

export function getLasnaClient(dep = DEFAULT_DEPLOYMENT) {
  return createPublicClient({
    chain: LASNA_CHAIN,
    transport: http(dep.lasnaRpc, { timeout: 15_000 }),
  });
}

export async function fetchDualChainSnapshot(dep = DEFAULT_DEPLOYMENT): Promise<DualChainSnapshot> {
  const base = getBaseClient(dep);
  const lasna = getLasnaClient(dep);

  const [baseBlock, lasnaBlock, vault, positions, ticks, executions, reactor, reactions] =
    await Promise.all([
      base.getBlockNumber(),
      lasna.getBlockNumber(),
      base.readContract({ address: dep.vaultAddress, abi: PULSEGUARD_VAULT_ABI, functionName: "getOverview" }),
      base.readContract({ address: dep.vaultAddress, abi: PULSEGUARD_VAULT_ABI, functionName: "getPositions" }),
      base.readContract({ address: dep.vaultAddress, abi: PULSEGUARD_VAULT_ABI, functionName: "getTicks", args: [40n] }),
      base.readContract({ address: dep.vaultAddress, abi: PULSEGUARD_VAULT_ABI, functionName: "getExecutions" }),
      lasna.readContract({ address: dep.reactorAddress, abi: PULSEGUARD_REACTOR_ABI, functionName: "getReactorOverview" }),
      lasna.readContract({ address: dep.reactorAddress, abi: PULSEGUARD_REACTOR_ABI, functionName: "getReactions" }),
    ]);

  return {
    deployment: dep,
    baseBlock,
    lasnaBlock,
    vault: { ...vault },
    positions: positions.map((p) => ({ ...p })),
    ticks: ticks.map((t) => ({ ...t })),
    executions: executions.map((e) => ({ ...e })),
    reactor: { ...reactor },
    reactions: reactions.map((r) => ({ ...r })),
  };
}

interface Eip1193 {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

export async function connectBaseSepoliaWallet(): Promise<Address> {
  const eth = (window as unknown as { ethereum?: Eip1193 }).ethereum;
  if (!eth) throw new Error("No EVM browser wallet found. Install MetaMask or Rabby to send live ticks.");
  const accounts = (await eth.request({ method: "eth_requestAccounts" })) as Address[];
  if (!accounts?.length) throw new Error("No account connected.");
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x14a34" }] });
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 4902) {
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0x14a34",
            chainName: BASE_SEPOLIA_CHAIN.name,
            nativeCurrency: BASE_SEPOLIA_CHAIN.nativeCurrency,
            rpcUrls: [BASE_SEPOLIA_CHAIN.rpcUrls.default.http[0]],
            blockExplorerUrls: [BASE_SEPOLIA_CHAIN.blockExplorers.default.url],
          },
        ],
      });
    } else {
      throw err;
    }
  }
  return accounts[0];
}

export function getBaseWalletClient(account: Address) {
  const eth = (window as unknown as { ethereum?: Eip1193 }).ethereum;
  if (!eth) throw new Error("Wallet disconnected.");
  return createWalletClient({
    account,
    chain: BASE_SEPOLIA_CHAIN,
    transport: custom(eth),
  });
}
