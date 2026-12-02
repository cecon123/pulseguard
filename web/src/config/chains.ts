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

// Live verified Base Sepolia (84532) <-> Reactive Lasna Omni (5318007) deployment.
export const DEFAULT_DEPLOYMENT: PulseGuardDeployment = {
  vaultAddress: "0xBBE032FDC9D3520fFE9D143035955BEE7415d507",
  reactorAddress: "0x335525e0c941E09EffA2b991e843096A3b8f6813",
  deployer: "0xb4Bf233314f0e23313EeB1BCdC32CB6A811a478c",
  baseRpc: BASE_SEPOLIA_RPC,
  lasnaRpc: LASNA_RPC,
  loopProofs: [
    {
      label: "Loop #1 · Stop-Loss ($3,050 → $3,010)",
      positionId: 1,
      actionType: "STOP_LOSS",
      originTxHash: "0x8739be1a58e50ffee8b4373694cc86397c37507da8cb7432517b6513c137f1a3",
      reactiveTxHash: "0x0b4d0f6829e2ecebe6fd2239b3d543f703be068ce003d849ae57120c21f45f86",
      callbackTxHash: "0x45928f91be17723fd5fcfc7b8ace06b67d7c0239e09ae33760f0351012885a7f",
      latencySeconds: 2,
      blockDelta: 8,
    },
    {
      label: "Loop #2 · Liquidation Shield ($2,920 → $2,890)",
      positionId: 2,
      actionType: "LIQUIDATION_SHIELD",
      originTxHash: "0xe70112ebafbfb9c2d100ddc5b2dd59b0840f4d78fb1d22429f48140e40e56425",
      reactiveTxHash: "0x4ee597bee9d25fd4292b0eb86c2dd0b7a4ecf14c2974c13a2e145ba65fb7ca0c",
      callbackTxHash: "0xe298d64602a23c41b4daf2cfd4f1afbde0f7e96f42426246b2cc9c7c8214df1f",
      latencySeconds: 1,
      blockDelta: 4,
    },
    {
      label: "Loop #3 · Take-Profit ($3,380 → $3,420)",
      positionId: 3,
      actionType: "TAKE_PROFIT",
      originTxHash: "0x7bcf04a22e12517599e5e822998d71c4e8f16be1a94cf189ac8e80f13b138002",
      reactiveTxHash: "0x9d2997bb17d7d12a212c389018823038bbfc49f052c94626cf5ac542567dc6ff",
      callbackTxHash: "0xe8b0ca379e21e9d71ee67c0157c673d74ddf8117ee2623506aa2f7513d2d8b4d",
      latencySeconds: 2,
      blockDelta: 7,
    },
  ],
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
