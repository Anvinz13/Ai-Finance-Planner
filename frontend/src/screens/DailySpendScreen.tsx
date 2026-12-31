import { useMemo, useState } from 'react';
import {
  addDaysIso,
  formatDate,
  formatMoney,
  getPlannedDailyLimit,
  todayIso,
} from '../domain/finance';
import type {
  DailyLimitOverride,
  PaydayCycle,
  SpendEntry,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  spends: SpendEntry[];
  overrides: DailyLimitOverride[];
  onOpenLogSpend: () => void;
}

interface DaySummary {
  dateIso: string;
  label: string;
  shortLabel: string;
  needsMinor: number;
  wantsMinor: number;
  totalMinor: number;
  limitMinor: number;
  entryCount: number;
  hasNoSpendMark: boolean;
  topCategory: string | null;
  categories: { category: string; amountMinor: number }[];
}

const PIE_COLORS = [
  'var(--primary)',
  'var(--secondary)',
  'var(--accent)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.99) {
    // Full circle donut: two 180-degree arcs
    const p1 = polarToCartesian(cx, cy, rOuter, 0);
    const p2 = polarToCartesian(cx, cy, rOuter, 180);
    const i1 = polarToCartesian(cx, cy, rInner, 0);
    const i2 = polarToCartesian(cx, cy, rInner, 180);
    return [
      `M ${p1.x} ${p1.y}`,
      `A ${rOuter} ${rOuter} 0 1 1 ${p2.x} ${p2.y}`,
      `A ${rOuter} ${rOuter} 0 1 1 ${p1.x} ${p1.y}`,
      `M ${i1.x} ${i1.y}`,
      `A ${rInner} ${rInner} 0 1 0 ${i2.x} ${i2.y}`,
      `A ${rInner} ${rInner} 0 1 0 ${i1.x} ${i1.y}`,
      'Z',
    ].join(' ');
  }
  const outerStart = polarToCartesian(cx, cy, rOuter, startAngle);
  const outerEnd = polarToCartesian(cx, cy, rOuter, endAngle);
  const innerEnd = polarToCartesian(cx, cy, rInner, endAngle);
  const innerStart = polarToCartesian(cx, cy, rInner, startAngle);
  const largeArc = sweep > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

export function DailySpendScreen({
  settings,
  activeCycle,
  spends,
  overrides,
  onOpenLogSpend,
}: Props) {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const today = todayIso();
  const yesterday = addDaysIso(today, -1);

  const days = useMemo<DaySummary[]>(() => {
    const activeSpends = spends.filter((s) => !s.isDeleted);
    const byDate = new Map<string, SpendEntry[]>();
    for (const s of activeSpends) {
      const list = byDate.get(s.spendDate);
      if (list) list.push(s);
      else byDate.set(s.spendDate, [s]);
    }

    const result: DaySummary[] = [];
    for (let offset = rangeDays - 1; offset >= 0; offset--) {
      const dateIso = addDaysIso(today, -offset);
      const entries = byDate.get(dateIso) ?? [];
      let needsMinor = 0;
      let wantsMinor = 0;
      let entryCount = 0;
      let hasNoSpendMark = false;
      const catTotals = new Map<string, number>();

      for (const e of entries) {
        if (e.isNoSpend) {
          hasNoSpendMark = true;
          continue;
        }
        entryCount += 1;
        if (e.bucket === 'Needs') needsMinor += e.amountMinor;
        else wantsMinor += e.amountMinor;
        catTotals.set(e.category, (catTotals.get(e.category) ?? 0) + e.amountMinor);
      }

      const categories = [...catTotals.entries()]
        .map(([category, amountMinor]) => ({ category, amountMinor }))
        .sort((a, b) => b.amountMinor - a.amountMinor);

      const [, m, d] = dateIso.split('-');
      const shortLabel = `${d}/${m}`;
      const label =
        dateIso === today
          ? 'Today'
          : dateIso === yesterday
            ? 'Yesterday'
            : formatDate(dateIso, settings.dateFormat);

      const limitMinor = getPlannedDailyLimit(
        dateIso,
        activeCycle,
        spends,
        settings,
        overrides,
      );

      result.push({
        dateIso,
        label,
        shortLabel,
        needsMinor,
        wantsMinor,
        totalMinor: needsMinor + wantsMinor,
        limitMinor,
        entryCount,
        hasNoSpendMark,
        topCategory: categories[0]?.category ?? null,
        categories,
      });
    }
    return result;
  }, [spends, rangeDays, today, yesterday, settings, activeCycle, overrides]);

  const defaultSelectedDate = useMemo(() => {
    const latestWithSpend = [...days].reverse().find((d) => d.totalMinor > 0);
    return latestWithSpend?.dateIso ?? today;
  }, [days, today]);

  const [selectedDate, setSelectedDate] = useState<string>(defaultSelectedDate);
  const [pieScope, setPieScope] = useState<'range' | 'day'>('range');

  const selectedDay =
    days.find((d) => d.dateIso === selectedDate) ?? days[days.length - 1];

  const totalMinor = days.reduce((sum, d) => sum + d.totalMinor, 0);
  const totalNeedsMinor = days.reduce((sum, d) => sum + d.needsMinor, 0);
  const totalWantsMinor = days.reduce((sum, d) => sum + d.wantsMinor, 0);
  const avgDailyMinor = Math.round(totalMinor / Math.max(1, days.length));
  const highestDay = days.reduce<DaySummary | null>(
    (best, d) => (!best || d.totalMinor > best.totalMinor ? d : best),
    null,
  );
  const needsPct = totalMinor > 0 ? Math.round((totalNeedsMinor / totalMinor) * 100) : 0;
  const wantsPct = totalMinor > 0 ? 100 - needsPct : 0;

  const pieCategories = useMemo(() => {
    if (pieScope === 'day' && selectedDay) {
      return selectedDay.categories;
    }
    const map = new Map<string, number>();
    for (const d of days) {
      for (const c of d.categories) {
        map.set(c.category, (map.get(c.category) ?? 0) + c.amountMinor);
      }
    }
    return [...map.entries()]
      .map(([category, amountMinor]) => ({ category, amountMinor }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [pieScope, selectedDay, days]);

  const pieTotalMinor = pieCategories.reduce((sum, c) => sum + c.amountMinor, 0);

  const referenceLimitMinor = selectedDay?.limitMinor ?? 0;
  const maxBarMinor = Math.max(
    1,
    referenceLimitMinor,
    ...days.map((d) => d.totalMinor),
  );

  // SVG bar chart dimensions
  const svgWidth = 560;
  const svgHeight = 190;
  const chartLeft = 44;
  const chartRight = svgWidth - 12;
  const chartTop = 16;
  const chartBottom = 152;
  const chartHeight = chartBottom - chartTop;
  const plotWidth = chartRight - chartLeft;
  const slotWidth = plotWidth / Math.max(1, days.length);
  const barWidth = Math.max(6, Math.min(26, slotWidth * 0.62));
  const labelEvery = rangeDays === 30 ? 5 : rangeDays === 14 ? 2 : 1;

  const limitY =
    referenceLimitMinor > 0
      ? Math.round(chartBottom - (referenceLimitMinor / maxBarMinor) * chartHeight)
      : null;

  return (
    <div className="stack-lg">
      <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div className="segmented" role="group" aria-label="Select date range">
          {([7, 14, 30] as const).map((n) => (
            <button
              key={n}
              type="button"
              className={`segmented-btn ${rangeDays === n ? 'active' : ''}`}
              aria-pressed={rangeDays === n}
              onClick={() => setRangeDays(n)}
            >
              Last {n} Days
            </button>
          ))}
        </div>

        <button type="button" className="btn btn-primary" onClick={onOpenLogSpend}>
          + Log Spend
        </button>
      </div>

      <section aria-label="Daily spend summary" className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Total Spent</span>
          <div className="kpi-value">
            {formatMoney(totalMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">Over last {rangeDays} days</div>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Daily Average</span>
          <div className="kpi-value">
            {formatMoney(avgDailyMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">Per day across {rangeDays} days</div>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Highest Spend Day</span>
          <div className="kpi-value">
            {highestDay && highestDay.totalMinor > 0
              ? formatMoney(highestDay.totalMinor, settings.currencySymbol)
              : formatMoney(0, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">
            {highestDay && highestDay.totalMinor > 0
              ? `${highestDay.label} (${highestDay.shortLabel})`
              : 'No spends logged'}
          </div>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Needs vs Wants</span>
          <div className="kpi-value tabular-nums">
            {totalMinor > 0 ? `${needsPct}% / ${wantsPct}%` : '—'}
          </div>
          <div className="kpi-meta">
            {formatMoney(totalNeedsMinor, settings.currencySymbol)} Needs ·{' '}
            {formatMoney(totalWantsMinor, settings.currencySymbol)} Wants
          </div>
        </article>
      </section>

      <section className="card">
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 className="h3">Spend Per Day (Last {rangeDays} Days)</h2>
            <div className="muted">
              Click any day bar to inspect its breakdown
            </div>
          </div>

          <div className="legend-row" style={{ margin: 0 }}>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: 'var(--secondary)' }} />
              Needs
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: 'var(--primary)' }} />
              Wants
            </span>
            {referenceLimitMinor > 0 && (
              <span className="legend-item">
                <span
                  className="legend-swatch"
                  style={{ background: 'var(--accent)', opacity: 0.7 }}
                />
                Daily Limit ({formatMoney(referenceLimitMinor, settings.currencySymbol)})
              </span>
            )}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          width="100%"
          height="230"
          role="img"
          aria-label={`Stacked bar chart of daily spending over the last ${rangeDays} days`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = Math.round(chartBottom - ratio * chartHeight);
            const val = Math.round(maxBarMinor * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={chartLeft}
                  y1={y}
                  x2={chartRight}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeWidth={1}
                />
                <text
                  x={chartLeft - 6}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--text-muted)"
                >
                  {formatMoney(val, settings.currencySymbol)}
                </text>
              </g>
            );
          })}

          {limitY !== null && (
            <line
              x1={chartLeft}
              y1={limitY}
              x2={chartRight}
              y2={limitY}
              stroke="var(--accent)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          )}

          {days.map((d, idx) => {
            const centerX = chartLeft + slotWidth * idx + slotWidth / 2;
            const barX = centerX - barWidth / 2;
            const needsH = Math.round((d.needsMinor / maxBarMinor) * chartHeight);
            const wantsH = Math.round((d.wantsMinor / maxBarMinor) * chartHeight);
            const needsY = chartBottom - needsH;
            const wantsY = needsY - wantsH;
            const isSelected = selectedDay?.dateIso === d.dateIso;

            return (
              <g
                key={d.dateIso}
                style={{ cursor: 'pointer' }}
                tabIndex={0}
                role="button"
                aria-label={`${d.label}: ${formatMoney(d.totalMinor, settings.currencySymbol)} total`}
                onClick={() => setSelectedDate(d.dateIso)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDate(d.dateIso);
                  }
                }}
              >
                <rect
                  x={chartLeft + slotWidth * idx}
                  y={chartTop}
                  width={slotWidth}
                  height={chartHeight}
                  fill={isSelected ? 'var(--surface-muted)' : 'transparent'}
                  rx={4}
                />
                {d.needsMinor > 0 && (
                  <rect
                    x={barX}
                    y={needsY}
                    width={barWidth}
                    height={Math.max(2, needsH)}
                    fill="var(--secondary)"
                    rx={d.wantsMinor === 0 ? 3 : 0}
                  />
                )}
                {d.wantsMinor > 0 && (
                  <rect
                    x={barX}
                    y={wantsY}
                    width={barWidth}
                    height={Math.max(2, wantsH)}
                    fill="var(--primary)"
                    rx={3}
                  />
                )}
                {(idx % labelEvery === 0 || idx === days.length - 1) && (
                  <text
                    x={centerX}
                    y={chartBottom + 16}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '400'}
                    fill={isSelected ? 'var(--primary)' : 'var(--text-muted)'}
                  >
                    {d.dateIso === today ? 'Today' : d.shortLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {selectedDay && (
          <div className="subcard row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong>{selectedDay.label}</strong>{' '}
              <span className="muted">({formatDate(selectedDay.dateIso, settings.dateFormat)})</span>
              <div className="muted">
                {selectedDay.entryCount === 0
                  ? selectedDay.hasNoSpendMark
                    ? 'Marked as No Spend'
                    : 'No spends logged'
                  : `${selectedDay.entryCount} ${selectedDay.entryCount === 1 ? 'entry' : 'entries'} · Needs ${formatMoney(selectedDay.needsMinor, settings.currencySymbol)} · Wants ${formatMoney(selectedDay.wantsMinor, settings.currencySymbol)}`}
              </div>
            </div>
            <div className="row" style={{ gap: 10 }}>
              <span className="kpi-value" style={{ fontSize: 22 }}>
                {formatMoney(selectedDay.totalMinor, settings.currencySymbol)}
              </span>
              {selectedDay.limitMinor > 0 && (
                <span
                  className={`badge ${
                    selectedDay.totalMinor <= selectedDay.limitMinor
                      ? 'badge-good'
                      : 'badge-bad'
                  }`}
                >
                  {selectedDay.totalMinor <= selectedDay.limitMinor
                    ? 'Within limit'
                    : `Over by ${formatMoney(selectedDay.totalMinor - selectedDay.limitMinor, settings.currencySymbol)}`}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="workbench-split">
        <section className="card">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h3">Where Money Went</h2>
            <div className="segmented" role="group" aria-label="Category breakdown scope">
              <button
                type="button"
                className={`segmented-btn ${pieScope === 'range' ? 'active' : ''}`}
                aria-pressed={pieScope === 'range'}
                onClick={() => setPieScope('range')}
              >
                All {rangeDays} Days
              </button>
              <button
                type="button"
                className={`segmented-btn ${pieScope === 'day' ? 'active' : ''}`}
                aria-pressed={pieScope === 'day'}
                onClick={() => setPieScope('day')}
              >
                {selectedDay?.label ?? 'Selected Day'}
              </button>
            </div>
          </div>

          {pieTotalMinor === 0 ? (
            <div className="empty-state">
              <p className="muted" style={{ margin: 0 }}>
                No spending recorded for{' '}
                {pieScope === 'day' ? selectedDay?.label : `the last ${rangeDays} days`}.
              </p>
            </div>
          ) : (
            <div className="row" style={{ flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
              <svg
                viewBox="0 0 180 180"
                width="180"
                height="180"
                role="img"
                aria-label="Category spending pie chart"
                style={{ flexShrink: 0 }}
              >
                {(() => {
                  let angle = 0;
                  return pieCategories.map((c, idx) => {
                    const sliceAngle = (c.amountMinor / pieTotalMinor) * 360;
                    const d = describeArcSlice(
                      90,
                      90,
                      80,
                      48,
                      angle,
                      angle + sliceAngle,
                    );
                    angle += sliceAngle;
                    return (
                      <path
                        key={c.category}
                        d={d}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        stroke="var(--surface)"
                        strokeWidth={1.5}
                      />
                    );
                  });
                })()}
                <text
                  x="90"
                  y="84"
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--text-muted)"
                >
                  Total
                </text>
                <text
                  x="90"
                  y="102"
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="700"
                  fill="var(--text)"
                >
                  {formatMoney(pieTotalMinor, settings.currencySymbol)}
                </text>
              </svg>

              <div className="stack-tight" style={{ flex: '1 1 200px' }}>
                {pieCategories.map((c, idx) => {
                  const pct = Math.round((c.amountMinor / pieTotalMinor) * 100);
                  return (
                    <div key={c.category} className="row" style={{ gap: 8 }}>
                      <span className="legend-item">
                        <span
                          className="legend-swatch"
                          style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        <span>{c.category}</span>
                      </span>
                      <span className="tabular-nums">
                        <strong>{formatMoney(c.amountMinor, settings.currencySymbol)}</strong>{' '}
                        <span className="muted">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <div className="row">
            <h2 className="h3">Day-by-Day Breakdown</h2>
            <span className="muted">Tap a day to highlight</span>
          </div>

          <div className="mobile-only stack-tight" style={{ maxHeight: 340, overflowY: 'auto' }}>
            {[...days].reverse().map((d) => {
              const isSelected = selectedDay?.dateIso === d.dateIso;
              return (
                <button
                  key={d.dateIso}
                  type="button"
                  className="list-item list-item-row"
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    cursor: 'pointer',
                    background: isSelected ? 'var(--selected-bg)' : undefined,
                    borderColor: isSelected ? 'var(--primary)' : undefined,
                  }}
                  onClick={() => setSelectedDate(d.dateIso)}
                >
                  <div className="list-item-main">
                    <div className="btn-group" style={{ gap: 8 }}>
                      <strong>{d.label}</strong>
                      {d.topCategory ? (
                        <span className="badge badge-secondary">{d.topCategory}</span>
                      ) : d.hasNoSpendMark ? (
                        <span className="badge badge-good">No spend</span>
                      ) : null}
                    </div>
                    <div className="muted tabular-nums">
                      Needs {formatMoney(d.needsMinor, settings.currencySymbol)} · Wants{' '}
                      {formatMoney(d.wantsMinor, settings.currencySymbol)}
                    </div>
                  </div>
                  <strong className="tabular-nums">
                    {formatMoney(d.totalMinor, settings.currencySymbol)}
                  </strong>
                </button>
              );
            })}
          </div>

          <div className="desktop-only table-frame" style={{ maxHeight: 340, overflowY: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">Needs</th>
                  <th scope="col">Wants</th>
                  <th scope="col">Total</th>
                  <th scope="col">Top Category</th>
                </tr>
              </thead>
              <tbody>
                {[...days].reverse().map((d) => {
                  const isSelected = selectedDay?.dateIso === d.dateIso;
                  return (
                    <tr
                      key={d.dateIso}
                      onClick={() => setSelectedDate(d.dateIso)}
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'var(--surface-muted)' : undefined,
                      }}
                    >
                      <td>
                        <strong>{d.label}</strong>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {d.shortLabel}
                        </div>
                      </td>
                      <td className="tabular-nums">
                        {formatMoney(d.needsMinor, settings.currencySymbol)}
                      </td>
                      <td className="tabular-nums">
                        {formatMoney(d.wantsMinor, settings.currencySymbol)}
                      </td>
                      <td className="tabular-nums">
                        <strong>{formatMoney(d.totalMinor, settings.currencySymbol)}</strong>
                      </td>
                      <td>
                        {d.topCategory ? (
                          <span className="badge badge-secondary">{d.topCategory}</span>
                        ) : d.hasNoSpendMark ? (
                          <span className="badge badge-good">No spend</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
