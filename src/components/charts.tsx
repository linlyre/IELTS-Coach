"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatBand } from "@/lib/format-band";

function useMounted() {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

function useChartSize(initialHeight = 288) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ height: initialHeight, width: 0 });

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    function updateSize() {
      if (!element) {
        return;
      }

      const rect = element.getBoundingClientRect();

      if (rect.width > 0 && rect.height > 0) {
        setSize({
          height: Math.round(rect.height),
          width: Math.round(rect.width),
        });
      }
    }

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return { ref, size };
}

type TooltipPayloadItem = {
  dataKey?: string | number;
  name?: string;
  value?: number | string;
};

function BandTrendTooltip({
  active,
  label,
  payload,
  targetBand,
}: {
  active?: boolean;
  label?: string;
  payload?: TooltipPayloadItem[];
  targetBand?: number;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const bandValue = payload[0]?.value;

  return (
    <div className="rounded-xl border border-[#E2E4DC] bg-white px-3.5 py-2.5 text-xs shadow-[0_10px_28px_rgba(18,61,36,0.12)]">
      <p className="font-medium text-[#5A665E]">{label}</p>
      <div className="mt-1.5 flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-[#132018]">
          <span className="h-2 w-2 rounded-full bg-[#245B3A]" />
          诊断分
        </span>
        <span className="band-num font-semibold text-[#123D24]">
          {formatBand(bandValue)}
        </span>
      </div>
      {typeof targetBand === "number" && Number.isFinite(targetBand) ? (
        <div className="mt-1 flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#5A665E]">
            <span className="h-2 w-2 rounded-full bg-[#C68B2C]" />
            目标分
          </span>
          <span className="band-num font-semibold text-[#8A5B0E]">
            {formatBand(targetBand)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function CriteriaRadarTooltip({
  active,
  label,
  payload,
}: {
  active?: boolean;
  label?: string;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const scoreItem = payload.find((item) => item.dataKey === "score");
  const targetItem = payload.find((item) => item.dataKey === "target");

  return (
    <div className="rounded-xl border border-[#E2E4DC] bg-white px-3.5 py-2.5 text-xs shadow-[0_10px_28px_rgba(18,61,36,0.12)]">
      <p className="font-semibold text-[#132018]">{label}</p>
      {scoreItem ? (
        <div className="mt-1.5 flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#132018]">
            <span className="h-2 w-2 rounded-full bg-[#245B3A]" />
            当前评分
          </span>
          <span className="band-num font-semibold text-[#123D24]">
            {formatBand(scoreItem.value)}
          </span>
        </div>
      ) : null}
      {targetItem ? (
        <div className="mt-1 flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#5A665E]">
            <span className="h-2 w-2 rounded-full bg-[#C68B2C]" />
            目标分
          </span>
          <span className="band-num font-semibold text-[#8A5B0E]">
            {formatBand(targetItem.value)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function computeBandDomain(
  data: { band: number }[],
  targetBand?: number,
): [number, number] {
  const values = data
    .map((item) => item.band)
    .filter((value) => Number.isFinite(value));

  if (typeof targetBand === "number" && Number.isFinite(targetBand)) {
    values.push(targetBand);
  }

  if (values.length === 0) {
    return [4, 9];
  }

  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);

  let yMin = Math.max(4, Math.floor(minVal * 2) / 2 - 0.5);
  let yMax = Math.min(9, Math.ceil(maxVal * 2) / 2 + 0.5);

  if (yMax - yMin < 1.5) {
    const deficit = 1.5 - (yMax - yMin);
    yMin = Math.max(4, yMin - Math.ceil(deficit) * 0.5);
    yMax = Math.min(9, yMin + Math.max(1.5, yMax - yMin));
    if (yMax - yMin < 1.5) {
      yMin = Math.max(4, yMax - 1.5);
    }
  }

  return [yMin, yMax];
}

export function BandTrendChart({
  compact = false,
  data,
  targetBand,
}: {
  compact?: boolean;
  data: { date: string; band: number }[];
  targetBand?: number;
}) {
  const mounted = useMounted();
  const { ref, size } = useChartSize(compact ? 128 : 288);
  const canRenderChart = mounted && data.length > 0 && size.width > 0;
  const domain = computeBandDomain(data, targetBand);
  const hasTarget = typeof targetBand === "number" && Number.isFinite(targetBand);

  return (
    <div
      className={compact ? "h-32 min-h-32 w-full" : "h-72 min-h-72 w-full"}
      ref={ref}
    >
      {canRenderChart ? (
        <AreaChart
          data={data}
          height={size.height}
          margin={
            compact
              ? { bottom: 2, left: -4, right: 8, top: 8 }
              : { bottom: 4, left: 0, right: 12, top: 12 }
          }
          width={size.width}
        >
          <XAxis
            axisLine={{ stroke: "#E2E4DC" }}
            dataKey="date"
            tick={{ fill: "#5A665E", fontSize: compact ? 10 : 12 }}
            tickLine={false}
          />
          <YAxis
            axisLine={false}
            domain={domain}
            tick={{ fill: "#5A665E", fontSize: compact ? 10 : 12 }}
            tickFormatter={(value: number) => formatBand(value)}
            tickLine={false}
            width={compact ? 30 : 38}
          />
          {hasTarget ? (
            <ReferenceLine
              label={
                compact
                  ? undefined
                  : {
                      fill: "#8A5B0E",
                      fontSize: 11,
                      position: "insideTopRight",
                      value: `目标 ${formatBand(targetBand)}`,
                    }
              }
              stroke="#C68B2C"
              strokeDasharray="5 5"
              strokeWidth={1.5}
              y={targetBand}
            />
          ) : null}
          <Tooltip
            content={<BandTrendTooltip targetBand={hasTarget ? targetBand : undefined} />}
            cursor={{ stroke: "#245B3A", strokeDasharray: "3 3", strokeOpacity: 0.45 }}
          />
          <Area
            activeDot={{ fill: "#123D24", r: 5, stroke: "#FAF9F5", strokeWidth: 2 }}
            dataKey="band"
            fill="#E9F2EC"
            stroke="#245B3A"
            strokeWidth={compact ? 2.5 : 3}
            type="monotone"
          />
        </AreaChart>
      ) : (
        <div className="flex h-full items-center justify-center rounded-2xl bg-[#FAF9F5] text-sm text-[#7E8881]">
          暂无趋势数据
        </div>
      )}
    </div>
  );
}

export function CriteriaRadarChart({
  data,
}: {
  data: { name: string; score: number; target: number }[];
}) {
  const mounted = useMounted();
  const { ref, size } = useChartSize(288);
  const canRenderChart = mounted && size.width > 0;

  return (
    <div className="h-72 min-h-72 min-w-[240px] w-full" ref={ref}>
      {canRenderChart ? (
        <RadarChart
          cx="50%"
          cy="50%"
          data={data}
          height={size.height}
          margin={{ bottom: 8, left: 18, right: 18, top: 8 }}
          outerRadius="68%"
          width={size.width}
        >
          <PolarGrid stroke="#E2E4DC" />
          <PolarAngleAxis
            dataKey="name"
            tick={{ fill: "#5A665E", fontSize: 12 }}
          />
          <PolarRadiusAxis
            axisLine={false}
            domain={[0, 9]}
            tick={false}
          />
          <Radar
            dataKey="target"
            fill="transparent"
            isAnimationActive={false}
            stroke="#C68B2C"
            strokeDasharray="5 5"
            strokeWidth={1.5}
          />
          <Radar
            dataKey="score"
            fill="#E9F2EC"
            fillOpacity={0.78}
            isAnimationActive={false}
            stroke="#245B3A"
            strokeWidth={2}
          />
          <Tooltip content={<CriteriaRadarTooltip />} />
        </RadarChart>
      ) : (
        <div className="h-full rounded-2xl bg-[#FAF9F5]" />
      )}
    </div>
  );
}
