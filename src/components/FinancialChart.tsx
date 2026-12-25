import { useMemo, useState } from 'react';
import {
  formatAxisCurrency,
  formatCurrency,
  formatFyLabel,
  formatPercent,
  formatRawAmount,
} from '../lib/formatters';
import { DisplayUnit, YearSummary } from '../lib/types';

interface FinancialChartProps {
  years: YearSummary[];
  displayUnit: DisplayUnit;
  hasSuspectedUnitTypo: boolean;
  unitTypoYear: string | null;
  applySuggestedUnitFix: boolean;
  onToggleUnitFix: (val: boolean) => void;
  onJumpToYear: (fy: string) => void;
}

type ChartMode = 'rev-profit' | 'margin';

export function FinancialChart({
  years,
  displayUnit,
  hasSuspectedUnitTypo,
  unitTypoYear,
  applySuggestedUnitFix,
  onToggleUnitFix,
  onJumpToYear,
}: FinancialChartProps) {
  const [mode, setMode] = useState<ChartMode>('rev-profit');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartYears = useMemo(() => {
    // Include continuous financial span from first to last reported year
    if (years.length === 0) return [];
    const firstIdx = years.findIndex((y) => !y.isMissingFinancials);
    const lastIdx = (() => {
      for (let i = years.length - 1; i >= 0; i--) {
        if (!years[i].isMissingFinancials) return i;
      }
      return -1;
    })();
    if (firstIdx === -1 || lastIdx === -1) return years;
    return years.slice(firstIdx, lastIdx + 1);
  }, [years]);

  const series = useMemo(() => {
    return chartYears.map((yr) => {
      const revenue = applySuggestedUnitFix ? yr.suggestedRevenueInr : yr.revenueInr;
      const profit = applySuggestedUnitFix ? yr.suggestedProfitInr : yr.profitInr;
      const margin = applySuggestedUnitFix ? yr.suggestedMarginPct : yr.marginPct;
      const yoy = applySuggestedUnitFix ? yr.suggestedYoyRevenuePct : yr.yoyRevenuePct;
      return {
        yr,
        fy: yr.financialYear,
        shortLabel: yr.financialYear.replace(/^20/, ''),
        revenue,
        profit,
        margin,
        yoy,
        ghostRevenue: !applySuggestedUnitFix && yr.hasUnitTypo ? yr.suggestedRevenueInr : null,
        ghostProfit: !applySuggestedUnitFix && yr.hasUnitTypo ? yr.suggestedProfitInr : null,
      };
    });
  }, [chartYears, applySuggestedUnitFix]);

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] ?? null : null;

  // Responsive SVG logical dimensions
  const width = 920;
  const height = 340;
  const pad = { top: 28, right: 24, bottom: 52, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const isDense = series.length > 12;
  const labelEvery = series.length > 18 ? 3 : series.length > 12 ? 2 : 1;

  // Scale math for Revenue & Profit mode
  const revProfitScale = useMemo(() => {
    let maxVal = 0;
    let minVal = 0;
    series.forEach((s) => {
      if (s.revenue !== null) maxVal = Math.max(maxVal, s.revenue);
      if (s.ghostRevenue !== null) maxVal = Math.max(maxVal, s.ghostRevenue);
      if (s.profit !== null) {
        maxVal = Math.max(maxVal, s.profit);
        minVal = Math.min(minVal, s.profit);
      }
      if (s.ghostProfit !== null) {
        maxVal = Math.max(maxVal, s.ghostProfit);
        minVal = Math.min(minVal, s.ghostProfit);
      }
    });

    if (maxVal === 0 && minVal === 0) {
      maxVal = 1_000_000;
    }

    const paddedMax = maxVal * 1.14;
    const paddedMin = minVal < 0 ? minVal * 1.25 : 0;
    const range = paddedMax - paddedMin || 1;
    const yOf = (val: number) => pad.top + ((paddedMax - val) / range) * plotH;

    // Generate 5 clean grid ticks
    const tickCount = 4;
    const ticks: number[] = [];
    for (let i = 0; i <= tickCount; i++) {
      ticks.push(paddedMin + (range * i) / tickCount);
    }
    return { paddedMax, paddedMin, yOf, zeroY: yOf(0), ticks };
  }, [series, plotH]);

  // Scale math for Margin mode
  const marginScale = useMemo(() => {
    let maxVal = 12;
    let minVal = -5;
    series.forEach((s) => {
      if (s.margin !== null) {
        maxVal = Math.max(maxVal, s.margin);
        minVal = Math.min(minVal, s.margin);
      }
    });
    const paddedMax = Math.ceil((maxVal + 3) / 5) * 5;
    const paddedMin = Math.floor((minVal - 3) / 5) * 5;
    const range = paddedMax - paddedMin || 1;
    const yOf = (val: number) => pad.top + ((paddedMax - val) / range) * plotH;
    const ticks: number[] = [];
    for (let i = 0; i <= 4; i++) {
      ticks.push(paddedMin + (range * i) / 4);
    }
    return { paddedMax, paddedMin, yOf, zeroY: yOf(0), ticks };
  }, [series, plotH]);

  const slotW = series.length > 0 ? plotW / series.length : plotW;
  const barW = Math.min(isDense ? 24 : 46, Math.max(8, slotW * 0.56));
  const xCenter = (idx: number) => pad.left + slotW * idx + slotW / 2;

  // Build profit line segments (breaking across missing years so we never imply fake values)
  const buildLineSegments = (
    getter: (item: (typeof series)[number]) => number | null,
    yOf: (v: number) => number
  ) => {
    const segments: string[] = [];
    let current: string[] = [];
    series.forEach((s, i) => {
      const val = getter(s);
      if (val === null) {
        if (current.length > 1) segments.push(current.join(' '));
        current = [];
      } else {
        current.push(`${current.length === 0 ? 'M' : 'L'} ${xCenter(i).toFixed(1)} ${yOf(val).toFixed(1)}`);
      }
    });
    if (current.length > 1) segments.push(current.join(' '));
    return segments;
  };

  const profitSegments = useMemo(
    () => buildLineSegments((s) => s.profit, revProfitScale.yOf),
    [series, revProfitScale]
  );

  const marginSegments = useMemo(
    () => buildLineSegments((s) => s.margin, marginScale.yOf),
    [series, marginScale]
  );

  if (chartYears.length === 0) {
    return null;
  }

  return (
    <section id="financials" className="scroll-mt-20 border-b border-[#E2E8F0] py-12 sm:py-16">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Financial performance</p>
            <h2 className="editorial-title mt-1 text-2xl font-medium tracking-tight text-[#0F172A] sm:text-3xl">
              Revenue and profit over time
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Chart mode toggle */}
            <div
              role="group"
              aria-label="Chart metric"
              className="inline-flex rounded-md border border-[#E2E8F0] bg-[#FFFFFF] p-0.5"
            >
              <button
                type="button"
                onClick={() => setMode('rev-profit')}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'rev-profit'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Revenue &amp; profit
              </button>
              <button
                type="button"
                onClick={() => setMode('margin')}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'margin'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Net margin %
              </button>
            </div>

            {/* Suspected unit typo comparison toggle */}
            {hasSuspectedUnitTypo && unitTypoYear && (
              <div
                role="group"
                aria-label="Unit typo view"
                className="inline-flex rounded-md border border-[#F59E0B]/40 bg-[#FFFBEB] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onToggleUnitFix(false)}
                  className={`whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    !applySuggestedUnitFix
                      ? 'bg-[#FFFFFF] text-[#92400E] shadow-xs'
                      : 'text-[#B45309] hover:text-[#78350F]'
                  }`}
                >
                  As filed
                </button>
                <button
                  type="button"
                  onClick={() => onToggleUnitFix(true)}
                  className={`whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    applySuggestedUnitFix
                      ? 'bg-[#B45309] text-white'
                      : 'text-[#B45309] hover:text-[#78350F]'
                  }`}
                >
                  Read {formatFyLabel(unitTypoYear)} as crores
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Plain-language context strip for the unit typo */}
        {hasSuspectedUnitTypo && unitTypoYear && (
          <div className="mt-5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm leading-relaxed text-[#78350F]">
            <span className="font-semibold">Why there’s a toggle:</span>{' '}
            {applySuggestedUnitFix ? (
              <>
                Showing {formatFyLabel(unitTypoYear)} scaled from lakhs to crores (×100) to test the likely filing typo.
                Raw filed data is untouched — switch back to <button type="button" onClick={() => onToggleUnitFix(false)} className="font-semibold underline underline-offset-2">As filed</button> anytime.
              </>
            ) : (
              <>
                {formatFyLabel(unitTypoYear)} was filed as “lakhs” (₹8.91 L), creating a sudden 98.6% cliff. The dashed outline shows what it looks like if “crores” was intended (₹8.91 Cr).{' '}
                <button type="button" onClick={() => onToggleUnitFix(true)} className="font-semibold underline underline-offset-2">
                  Compare as crores
                </button>
              </>
            )}
          </div>
        )}

        {/* Chart card */}
        <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-6">
          {/* Legend & live readout */}
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#475569]">
              {mode === 'rev-profit' ? (
                <>
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#1D4ED8]" aria-hidden="true" />
                    Revenue
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-block h-0.5 w-4 bg-[#15803D]" aria-hidden="true" />
                    Net profit (green) / loss (red)
                  </span>
                  {!applySuggestedUnitFix && hasSuspectedUnitTypo && (
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-[2px] border border-dashed border-[#B45309] bg-[#FEF3C7]/60"
                        aria-hidden="true"
                      />
                      Suspected ×100 crore value
                    </span>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-0.5 w-4 bg-[#15803D]" aria-hidden="true" />
                  Net profit margin (profit ÷ revenue)
                </span>
              )}
            </div>

            <div className="min-h-[20px] font-mono text-xs tabular-nums text-[#0F172A]">
              {activePoint ? (
                activePoint.yr.isMissingFinancials ? (
                  <span className="text-[#64748B]">
                    {formatFyLabel(activePoint.fy)} · No accounts filed
                  </span>
                ) : (
                  <span>
                    {formatFyLabel(activePoint.fy)} · Rev{' '}
                    <strong>{formatCurrency(activePoint.revenue, displayUnit)}</strong> ·{' '}
                    {activePoint.profit !== null && activePoint.profit < 0 ? 'Loss' : 'Profit'}{' '}
                    <strong className={activePoint.profit !== null && activePoint.profit < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}>
                      {formatCurrency(activePoint.profit, displayUnit)}
                    </strong>
                    {activePoint.margin !== null && (
                      <span className="text-[#64748B]"> ({formatPercent(activePoint.margin)})</span>
                    )}
                  </span>
                )
              ) : (
                <span className="text-[#64748B]">Hover or tap any year for exact figures</span>
              )}
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <div className="min-w-[540px]">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="h-auto w-full select-none"
                role="img"
                aria-label={`Chart showing ${mode === 'rev-profit' ? 'revenue and net profit' : 'net profit margin'} from ${formatFyLabel(series[0].fy)} to ${formatFyLabel(series[series.length - 1].fy)}`}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Grid lines & Y axis */}
                {(mode === 'rev-profit' ? revProfitScale.ticks : marginScale.ticks).map((tick, i) => {
                  const y = mode === 'rev-profit' ? revProfitScale.yOf(tick) : marginScale.yOf(tick);
                  const isZero = Math.abs(tick) < 0.0001;
                  return (
                    <g key={i}>
                      <line
                        x1={pad.left}
                        x2={width - pad.right}
                        y1={y}
                        y2={y}
                        stroke={isZero ? '#94A3B8' : '#E2E8F0'}
                        strokeWidth={isZero ? 1.25 : 1}
                        strokeDasharray={isZero ? undefined : '2 3'}
                      />
                      <text
                        x={pad.left - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-[#64748B] font-mono text-[11px]"
                      >
                        {mode === 'rev-profit'
                          ? formatAxisCurrency(tick, displayUnit)
                          : `${Math.round(tick)}%`}
                      </text>
                    </g>
                  );
                })}

                {/* Highlight column on hover */}
                {hoveredIdx !== null && (
                  <rect
                    x={pad.left + slotW * hoveredIdx + 2}
                    y={pad.top}
                    width={Math.max(4, slotW - 4)}
                    height={plotH}
                    fill="#F1F5F9"
                    rx={4}
                  />
                )}

                {/* Missing year dashed indicator columns */}
                {series.map((s, i) => {
                  if (!s.yr.isMissingFinancials) return null;
                  const cx = xCenter(i);
                  return (
                    <g key={`miss-${s.fy}`}>
                      <rect
                        x={cx - Math.max(12, barW / 2)}
                        y={pad.top + 8}
                        width={Math.max(24, barW)}
                        height={plotH - 12}
                        fill="#F8FAFC"
                        stroke="#CBD5E1"
                        strokeDasharray="4 4"
                        rx={3}
                      />
                      <text
                        x={cx}
                        y={pad.top + plotH / 2}
                        textAnchor="middle"
                        className="fill-[#64748B] text-[10px] font-medium"
                      >
                        No filing
                      </text>
                    </g>
                  );
                })}

                {mode === 'rev-profit' ? (
                  <>
                    {/* Ghost bar for suspected unit typo */}
                    {series.map((s, i) => {
                      if (s.ghostRevenue === null) return null;
                      const cx = xCenter(i);
                      const topY = revProfitScale.yOf(s.ghostRevenue);
                      const barH = Math.max(2, revProfitScale.zeroY - topY);
                      return (
                        <g key={`ghost-${s.fy}`}>
                          <rect
                            x={cx - barW / 2}
                            y={topY}
                            width={barW}
                            height={barH}
                            fill="#FEF3C7"
                            fillOpacity={0.55}
                            stroke="#B45309"
                            strokeWidth={1.5}
                            strokeDasharray="4 3"
                            rx={3}
                          />
                          <text
                            x={cx}
                            y={Math.max(pad.top + 10, topY - 6)}
                            textAnchor="middle"
                            className="fill-[#B45309] font-mono text-[10px] font-medium"
                          >
                            {formatAxisCurrency(s.ghostRevenue, displayUnit)}?
                          </text>
                        </g>
                      );
                    })}

                    {/* Actual revenue bars */}
                    {series.map((s, i) => {
                      if (s.revenue === null) return null;
                      const cx = xCenter(i);
                      const topY = revProfitScale.yOf(Math.max(0, s.revenue));
                      const barH = Math.max(2, revProfitScale.zeroY - topY);
                      const isHovered = hoveredIdx === i;
                      const fill = s.yr.hasUnitTypo && !applySuggestedUnitFix
                        ? '#B45309'
                        : isHovered
                          ? '#1E40AF'
                          : '#1D4ED8';
                      return (
                        <rect
                          key={`bar-${s.fy}`}
                          x={cx - barW / 2}
                          y={topY}
                          width={barW}
                          height={barH}
                          fill={fill}
                          fillOpacity={isHovered ? 1 : 0.88}
                          rx={3}
                        />
                      );
                    })}

                    {/* Profit line segments */}
                    {profitSegments.map((d, i) => (
                      <path
                        key={`pline-${i}`}
                        d={d}
                        fill="none"
                        stroke="#15803D"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}

                    {/* Profit dots */}
                    {series.map((s, i) => {
                      if (s.profit === null) return null;
                      const cx = xCenter(i);
                      const cy = revProfitScale.yOf(s.profit);
                      const isLoss = s.profit < 0;
                      const isTypo = s.yr.hasUnitTypo && !applySuggestedUnitFix;
                      return (
                        <circle
                          key={`pdot-${s.fy}`}
                          cx={cx}
                          cy={cy}
                          r={hoveredIdx === i ? 5.5 : isDense ? 3.5 : 4.5}
                          fill={isLoss ? '#B91C1C' : isTypo ? '#B45309' : '#15803D'}
                          stroke="#FFFFFF"
                          strokeWidth={1.75}
                        />
                      );
                    })}
                  </>
                ) : (
                  <>
                    {/* Net margin line */}
                    {marginSegments.map((d, i) => (
                      <path
                        key={`mline-${i}`}
                        d={d}
                        fill="none"
                        stroke="#15803D"
                        strokeWidth={2.25}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                    {series.map((s, i) => {
                      if (s.margin === null) return null;
                      const cx = xCenter(i);
                      const cy = marginScale.yOf(s.margin);
                      const isLoss = s.margin < 0;
                      return (
                        <g key={`mdot-${s.fy}`}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={hoveredIdx === i ? 5.5 : 4.5}
                            fill={isLoss ? '#B91C1C' : '#15803D'}
                            stroke="#FFFFFF"
                            strokeWidth={1.75}
                          />
                          {(!isDense || hoveredIdx === i) && (
                            <text
                              x={cx}
                              y={isLoss ? cy + 16 : cy - 10}
                              textAnchor="middle"
                              className={`font-mono text-[10px] font-medium ${
                                isLoss ? 'fill-[#B91C1C]' : 'fill-[#15803D]'
                              }`}
                            >
                              {s.margin.toFixed(1)}%
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </>
                )}

                {/* X-axis labels */}
                {series.map((s, i) => {
                  const showLabel = i % labelEvery === 0 || i === series.length - 1 || hoveredIdx === i;
                  return (
                    <g key={`xlabel-${s.fy}`}>
                      {showLabel && (
                        <text
                          x={xCenter(i)}
                          y={height - 20}
                          textAnchor="middle"
                          className={`font-mono text-[11px] ${
                            s.yr.isMissingFinancials
                              ? 'fill-[#94A3B8]'
                              : hoveredIdx === i
                                ? 'fill-[#0F172A] font-medium'
                                : 'fill-[#475569]'
                          }`}
                        >
                          {s.shortLabel}
                        </text>
                      )}
                      {/* Invisible full-column hit target for mouse & touch */}
                      <rect
                        x={pad.left + slotW * i}
                        y={pad.top}
                        width={slotW}
                        height={plotH + 34}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(i)}
                        onClick={() => {
                          setHoveredIdx(i);
                          onJumpToYear(s.fy);
                        }}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <p className="mt-2 text-xs text-[#64748B]">
            Click or tap any year bar to jump to that year’s story. Missing years are shown as dashed gaps rather than interpolated.
          </p>
        </div>

        {/* Clean financial summary table */}
        <div className="mt-8 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="px-4 py-3">Financial year</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">YoY</th>
                <th className="px-4 py-3 text-right">Net profit / loss</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3">Filed as (unit)</th>
                <th className="px-4 py-3">Filing note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {series.map(({ yr, revenue, profit, margin, yoy }) => {
                const isLoss = profit !== null && profit < 0;
                const isTypoRow = yr.hasUnitTypo;
                return (
                  <tr
                    key={yr.financialYear}
                    className={`transition-colors hover:bg-[#F8FAFC] ${
                      yr.isMissingFinancials ? 'bg-[#F8FAFC]/60 text-[#64748B]' : ''
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#0F172A]">
                      <button
                        type="button"
                        onClick={() => onJumpToYear(yr.financialYear)}
                        className="hover:text-[#1D4ED8] hover:underline hover:underline-offset-2"
                      >
                        {formatFyLabel(yr.financialYear)}
                      </button>
                    </td>
                    {yr.isMissingFinancials ? (
                      <>
                        <td colSpan={6} className="px-4 py-3 text-xs italic text-[#64748B]">
                          No accounts filing found for this year
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                          {formatCurrency(revenue, displayUnit)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-xs ${
                            yoy === null
                              ? 'text-[#94A3B8]'
                              : yoy < 0
                                ? 'text-[#B91C1C]'
                                : 'text-[#15803D]'
                          }`}
                        >
                          {formatPercent(yoy, true)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums ${
                            isLoss ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {formatCurrency(profit, displayUnit)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-xs ${
                            isLoss ? 'text-[#B91C1C]' : 'text-[#475569]'
                          }`}
                        >
                          {formatPercent(margin)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#64748B]">
                          {yr.activeAccounts
                            ? formatRawAmount(yr.activeAccounts.rawRevenue, yr.activeAccounts.rawUnit)
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]">
                          {isTypoRow
                            ? applySuggestedUnitFix
                              ? 'Shown as crores (review)'
                              : 'Suspected unit typo'
                            : yr.supersededAccounts.length > 0
                              ? `Revised (${yr.activeAccounts?.id})`
                              : yr.activeAccounts?.isLateFiling && !yr.activeAccounts?.isRevised
                                ? 'Filed late (post-Oct)'
                                : yr.activeAccounts?.dateFormatFixed
                                  ? 'Date normalized'
                                  : 'OK'}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
