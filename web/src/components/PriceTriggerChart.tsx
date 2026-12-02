import type { ExecutionData, PositionData, TickData } from "../lib/client";
import { actionTypeLabel, formatUsdE8 } from "../lib/format";

interface PriceTriggerChartProps {
  ticks: TickData[];
  positions: PositionData[];
  executions: ExecutionData[];
}

export function PriceTriggerChart({ ticks, positions, executions }: PriceTriggerChartProps) {
  const width = 680;
  const height = 240;
  const padL = 68;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const prices = ticks.map((t) => Number(t.priceE8) / 1e8);
  const triggerPrices = positions.map((p) => Number(p.triggerPriceE8) / 1e8);
  const allVals = [...prices, ...triggerPrices];
  const minVal = allVals.length ? Math.min(...allVals) * 0.985 : 2800;
  const maxVal = allVals.length ? Math.max(...allVals) * 1.015 : 3500;
  const span = Math.max(maxVal - minVal, 50);

  const xAt = (idx: number) =>
    ticks.length <= 1 ? padL + plotW / 2 : padL + (idx / (ticks.length - 1)) * plotW;
  const yAt = (val: number) => padT + ((maxVal - val) / span) * plotH;

  const linePath = prices
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(p).toFixed(1)}`)
    .join(" ");

  const areaPath =
    prices.length > 1
      ? `${linePath} L ${xAt(prices.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xAt(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => maxVal - r * span);
  const execByTick = new Map<string, ExecutionData[]>();
  for (const ex of executions) {
    const k = ex.originTickId.toString();
    execByTick.set(k, [...(execByTick.get(k) ?? []), ex]);
  }

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full min-w-[460px]"
        role="img"
        aria-label="Live Base Sepolia price ticks and Reactive Omni trigger thresholds"
      >
        <defs>
          <linearGradient id="pgArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#111318" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#111318" stopOpacity="0.00" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {yTicks.map((val, i) => {
          const y = yAt(val);
          return (
            <g key={i}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#E4E7EC" strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#64748B] font-mono text-[10px]"
              >
                ${Math.round(val).toLocaleString("en-US")}
              </text>
            </g>
          );
        })}

        {/* Trigger threshold dashed lines */}
        {positions.slice(0, 4).map((pos) => {
          const y = yAt(Number(pos.triggerPriceE8) / 1e8);
          const color =
            pos.status === 1 ? "#059669" : pos.actionType === 1 ? "#2563EB" : "#D97706";
          return (
            <g key={pos.id.toString()}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke={color}
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity="0.85"
              />
              <rect
                x={width - padR - 134}
                y={y - 9}
                width="132"
                height="16"
                rx="3"
                fill="#FFFFFF"
                stroke={color}
                strokeWidth="0.9"
              />
              <text
                x={width - padR - 68}
                y={y + 2.5}
                textAnchor="middle"
                fill={color}
                className="font-mono text-[9px] font-semibold"
              >
                {actionTypeLabel(pos.actionType)} {formatUsdE8(pos.triggerPriceE8)}
              </text>
            </g>
          );
        })}

        {/* Price curve */}
        {areaPath && <path d={areaPath} fill="url(#pgArea)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#111318"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Tick vertices & Reactive Omni callback execution pins */}
        {ticks.map((t, i) => {
          const cx = xAt(i);
          const cy = yAt(prices[i]);
          const exList = execByTick.get(t.tickId.toString());
          const triggered = Boolean(exList?.length);
          return (
            <g key={t.tickId.toString()}>
              <circle
                cx={cx}
                cy={cy}
                r={triggered ? 5.5 : 3}
                fill={triggered ? "#059669" : "#111318"}
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
              {triggered && exList && (
                <g>
                  <rect
                    x={Math.min(Math.max(cx - 38, padL), width - padR - 80)}
                    y={Math.max(cy - 25, 4)}
                    width="76"
                    height="17"
                    rx="4"
                    fill="#059669"
                  />
                  <text
                    x={Math.min(Math.max(cx, padL + 38), width - padR - 42)}
                    y={Math.max(cy - 13.5, 15.5)}
                    textAnchor="middle"
                    className="fill-white font-mono text-[9.5px] font-semibold"
                  >
                    CB {exList[0].latencySeconds.toString()}s ✓
                  </text>
                </g>
              )}
              {(i === 0 || i === ticks.length - 1 || ticks.length <= 8) && (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[#64748B] font-mono text-[9.5px]"
                >
                  T#{t.tickId.toString()}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
