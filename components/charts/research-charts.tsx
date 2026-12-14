"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  MaskClassStat,
  ModelBenchmarkRecord,
} from "@/types/research";
import { Button } from "@/components/ui/button";

interface ModelComparisonChartProps {
  models: ModelBenchmarkRecord[];
  defaultMetric?: "overall_miou" | "damage_miou" | "mean_dice";
}

const METRIC_LABELS: Record<
  "overall_miou" | "damage_miou" | "mean_dice",
  string
> = {
  overall_miou: "Overall mIoU",
  damage_miou: "Damage mIoU",
  mean_dice: "Mean Dice",
};

export function ModelComparisonChart({
  models,
  defaultMetric = "overall_miou",
}: ModelComparisonChartProps) {
  const [metric, setMetric] = React.useState<
    "overall_miou" | "damage_miou" | "mean_dice"
  >(defaultMetric);

  const chartData = models.map((m) => ({
    name: m.name,
    value: m[metric],
    isSelectedBaseline: m.id === "unet-resnet",
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Metric:{" "}
          <strong className="font-medium text-foreground">
            {METRIC_LABELS[metric]}
          </strong>{" "}
          (preliminary experiments)
        </span>
        <div className="flex flex-wrap gap-1.5">
          {(
            ["overall_miou", "damage_miou", "mean_dice"] as const
          ).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={metric === key ? "subtle" : "outline"}
              onClick={() => setMetric(key)}
              className="h-7 px-2.5 text-xs"
            >
              {METRIC_LABELS[key]}
            </Button>
          ))}
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#1e293b"
              vertical={false}
            />
            <XAxis
              dataKey="name"
              stroke="#8b9bb4"
              fontSize={12}
              tickLine={false}
              axisLine={{ stroke: "#1e293b" }}
            />
            <YAxis
              stroke="#8b9bb4"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              domain={[0, metric === "damage_miou" ? 0.05 : 0.3]}
              tickFormatter={(v: number) => v.toFixed(2)}
            />
            <Tooltip
              cursor={{ fill: "rgba(30, 41, 59, 0.35)" }}
              contentStyle={{
                backgroundColor: "#0e1523",
                borderColor: "#1e293b",
                borderRadius: "6px",
                color: "#e6edf6",
                fontSize: "12px",
              }}
              formatter={(value: number) => [
                value.toFixed(4),
                METRIC_LABELS[metric],
              ]}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={52}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.isSelectedBaseline ? "#14b8a6" : "#0891b2"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface AccuracyParadoxChartProps {
  unetPixelAccuracy: number;
  alwaysBackgroundAccuracy: number;
  unetDamageMiou: number;
}

export function AccuracyParadoxChart({
  unetPixelAccuracy,
  alwaysBackgroundAccuracy,
  unetDamageMiou,
}: AccuracyParadoxChartProps) {
  const data = [
    {
      label: "Always-Background Baseline Acc.",
      pct: Number((alwaysBackgroundAccuracy * 100).toFixed(2)),
      color: "#64748b",
    },
    {
      label: "U-Net Pixel Accuracy",
      pct: Number((unetPixelAccuracy * 100).toFixed(2)),
      color: "#06b6d4",
    },
    {
      label: "U-Net Damage mIoU (×100)",
      pct: Number((unetDamageMiou * 100).toFixed(2)),
      color: "#f59e0b",
    },
  ];

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#1e293b"
            horizontal={false}
          />
          <XAxis
            type="number"
            domain={[0, 100]}
            stroke="#8b9bb4"
            fontSize={11}
            tickFormatter={(v: number) => `${v}%`}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={185}
            stroke="#cbd5e1"
            fontSize={11}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(30, 41, 59, 0.35)" }}
            contentStyle={{
              backgroundColor: "#0e1523",
              borderColor: "#1e293b",
              borderRadius: "6px",
              color: "#e6edf6",
              fontSize: "12px",
            }}
            formatter={(val: number) => [`${val.toFixed(2)}%`, "Score"]}
          />
          <Bar dataKey="pct" radius={[0, 4, 4, 0]} maxBarSize={26}>
            {data.map((item) => (
              <Cell key={item.label} fill={item.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

interface ClassPixelDistributionChartProps {
  classes: MaskClassStat[];
  excludeBackground?: boolean;
}

export function ClassPixelDistributionChart({
  classes,
  excludeBackground = false,
}: ClassPixelDistributionChartProps) {
  const filtered = excludeBackground
    ? classes.filter((c) => c.id !== 0)
    : classes;

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={filtered}
          margin={{ top: 10, right: 16, left: -8, bottom: 4 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#1e293b"
            vertical={false}
          />
          <XAxis
            dataKey="name"
            stroke="#8b9bb4"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: "#1e293b" }}
          />
          <YAxis
            stroke="#8b9bb4"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => `${v}%`}
          />
          <Tooltip
            cursor={{ fill: "rgba(30, 41, 59, 0.35)" }}
            contentStyle={{
              backgroundColor: "#0e1523",
              borderColor: "#1e293b",
              borderRadius: "6px",
              color: "#e6edf6",
              fontSize: "12px",
            }}
            formatter={(value: number, _name, item) => [
              `${Number(value).toFixed(2)}% (${item?.payload?.pixel_count?.toLocaleString() ?? 0} px)`,
              "Pixel Ratio",
            ]}
          />
          <Bar dataKey="pixel_percentage" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {filtered.map((c) => (
              <Cell key={c.id} fill={c.color_hex} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
