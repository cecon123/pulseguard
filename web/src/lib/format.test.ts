import { describe, expect, it } from "vitest";
import {
  actionTypeLabel,
  buildPushTickCastCommand,
  formatUsdE8,
  parseUsdE8,
  shortAddress,
  statusLabel,
} from "./format";

describe("PulseGuard price & telemetry formatters", () => {
  it("formats and parses 1e8 USD prices cleanly", () => {
    expect(formatUsdE8(3200_00000000n)).toBe("$3,200.00");
    expect(formatUsdE8(2985_50000000n)).toBe("$2,985.50");
    expect(parseUsdE8("$3,050.25")).toBe(3050_25000000n);
    expect(() => parseUsdE8("abc")).toThrow();
  });

  it("maps action types, statuses, and cast commands", () => {
    expect(actionTypeLabel(0)).toBe("STOP-LOSS");
    expect(actionTypeLabel(1)).toBe("TAKE-PROFIT");
    expect(actionTypeLabel(2)).toBe("LIQ SHIELD");
    expect(statusLabel(0)).toBe("ARMED");
    expect(statusLabel(1)).toBe("EXECUTED");
    expect(shortAddress("0xb4Bf233314f0e23313EeB1BCdC32CB6A811a478c")).toBe("0xb4Bf…478c");
    const cmd = buildPushTickCastCommand("0x1111111111111111111111111111111111111111", 2990_00000000n);
    expect(cmd).toContain("pushMarketTick(uint256)");
    expect(cmd).toContain("299000000000");
  });
});
