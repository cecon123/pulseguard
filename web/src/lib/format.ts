import { formatEther, formatUnits, parseUnits, type Address } from "viem";
import { BASE_SEPOLIA_RPC } from "../config/chains";

export function formatUsdE8(priceE8: bigint): string {
  const num = Number(formatUnits(priceE8, 8));
  return "$" + num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function parseUsdE8(input: string): bigint {
  const cleaned = input.trim().replace(/[$,]/g, "");
  if (!cleaned || !/^\d+(\.\d{0,8})?$/.test(cleaned)) {
    throw new Error("Enter a valid USD price (e.g. 3050.00).");
  }
  return parseUnits(cleaned, 8);
}

export function formatEthShort(wei: bigint, decimals = 4): string {
  const num = Number(formatEther(wei));
  return num.toFixed(decimals);
}

export function shortAddress(addr: string): string {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function actionTypeLabel(code: number): string {
  if (code === 0) return "STOP-LOSS";
  if (code === 1) return "TAKE-PROFIT";
  return "LIQ SHIELD";
}

export function statusLabel(code: number): string {
  if (code === 0) return "ARMED";
  if (code === 1) return "EXECUTED";
  return "CANCELLED";
}

export function formatTime(unixSec: bigint | number): string {
  const ms = Number(unixSec) * 1000;
  if (!ms) return "—";
  return new Date(ms).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function buildPushTickCastCommand(vault: Address, priceE8: bigint, rpc = BASE_SEPOLIA_RPC): string {
  return [
    `cast send ${vault}`,
    `"pushMarketTick(uint256)"`,
    `${priceE8.toString()}`,
    `--rpc-url ${rpc}`,
    `--private-key "$PRIVATE_KEY"`,
  ].join(" \\\n  ");
}
