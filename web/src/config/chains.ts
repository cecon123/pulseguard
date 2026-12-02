import { defineChain, type Address } from "viem";

export const BASE_SEPOLIA_RPC = "https://sepolia.base.org";
export const LASNA_RPC = "https://lasna-rpc.rnk.dev/";

export const BASE_SEPOLIA_EXPLORER = "https://sepolia.basescan.org";
export const LASNA_EXPLORER = "https://lasna.reactscan.net";

export const BASE_SEPOLIA_CALLBACK_PROXY: Address = "0x476F44b11F5C942c58f4c8E3d0300E5710743585";
export const OMNI_SYSTEM_CONTRACT: Address = "0x8888888888888888888888888888888888888888";

export const BASE_SEPOLIA_CHAIN = defineChain({
  id: 84532,
  name: "Base Sepolia",
  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [BASE_SEPOLIA_RPC] } },
  blockExplorers: { default: { name: "BaseScan", url: BASE_SEPOLIA_EXPLORER } },
  testnet: true,
});

export const LASNA_CHAIN = defineChain({
  id: 5318007,
  name: "Reactive Lasna",
  nativeCurrency: { name: "Lasna REACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: [LASNA_RPC] } },
  blockExplorers: { default: { name: "Reactscan", url: LASNA_EXPLORER } },
  testnet: true,
});

export interface LoopProof {
  label: string;
  positionId: number;
  actionType: "STOP_LOSS" | "TAKE_PROFIT" | "LIQUIDATION_SHIELD";
  originTxHash: string;
  reactiveTxHash?: string;
  callbackTxHash: string;
  latencySeconds: number;
  blockDelta: number;
}

export interface PulseGuardDeployment {
  vaultAddress: Address;
  reactorAddress: Address;
  deployer: Address;
  baseRpc: string;
  lasnaRpc: string;
  loopProofs: LoopProof[];
}

// Populated immediately after live Base Sepolia + Reactive Lasna deployment.
export const DEFAULT_DEPLOYMENT: PulseGuardDeployment = {
  vaultAddress: "0x0000000000000000000000000000000000000000",
  reactorAddress: "0x0000000000000000000000000000000000000000",
  deployer: "0xb4Bf233314f0e23313EeB1BCdC32CB6A811a478c",
  baseRpc: BASE_SEPOLIA_RPC,
  lasnaRpc: LASNA_RPC,
  loopProofs: [],
};

export function baseAddressUrl(addr: string) {
  return `${BASE_SEPOLIA_EXPLORER}/address/${addr}`;
}
export function baseTxUrl(hash: string) {
  return `${BASE_SEPOLIA_EXPLORER}/tx/${hash}`;
}
export function lasnaAddressUrl(addr: string) {
  return `${LASNA_EXPLORER}/address/${addr}`;
}
export function lasnaTxUrl(hash: string) {
  return `${LASNA_EXPLORER}/tx/${hash}`;
}
