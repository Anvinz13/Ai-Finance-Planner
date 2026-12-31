import { useMemo, useState } from 'react';
import {
  formatMoney,
  getExpenseByCategory,
  getMonthlyStatistics,
  todayIso,
} from '../domain/finance';
import type { PaydayCycle, SpendEntry, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
}

type RangeKey = '1m' | '3m' | '6m' | '12m' | 'all';

const RANGE_OPTIONS: { key: RangeKey; label: string; months: number | 'all' }[] = [
  { key: '1m', label: 'This month', months: 1 },
  { key: '3m', label: '3 months', months: 3 },
  { key: '6m', label: '6 months', months: 6 },
  { key: '12m', label: '12 months', months: 12 },
  { key: 'all', label: 'All time', months: 'all' },
];

const CATEGORY_COLORS = [
  'var(--primary)',
  'var(--accent)',
  'var(--secondary)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
];

export function ChartsScreen({ settings, cycles, spends }: Props) {
  const [range, setRange] = useState<RangeKey>('6m');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const today = todayIso();
  const activeOption = RANGE_OPTIONS.find((r) => r.key === range) ?? RANGE_OPTIONS[2];

  const months = useMemo(
    () => getMonthlyStatistics(cycles, spends, activeOption.months, today),
    [cycles, spends, activeOption.months, today],
  );

  const startDate = months.length > 0 ? `${months[0].monthKey}-01` : undefined;

  const categories = useMemo(
    () => getExpenseByCategory(spends, startDate, today),
    [spends, startDate, today],
  );

  const totalIncomeMinor = months.reduce((sum, m) => sum + m.incomeMinor, 0);
  const totalExpenseMinor = months.reduce((sum, m) => sum + m.expenseMinor, 0);
  const totalNeedsMinor = months.reduce((sum, m) => sum + m.needsMinor, 0);
  const totalWantsMinor = months.reduce((sum, m) => sum + m.wantsMinor, 0);
  const netBalanceMinor = totalIncomeMinor - totalExpenseMinor;
  const expenseRatioPct =
    totalIncomeMinor > 0 ? Math.round((totalExpenseMinor / totalIncomeMinor) * 100) : 0;

  const maxBarMinor = Math.max(
    1,
    ...months.map((m) => Math.max(m.incomeMinor, m.expenseMinor)),
  );

  const activeMonth =
    selectedMonthIdx !== null && months[selectedMonthIdx]
      ? months[selectedMonthIdx]
      : months[months.length - 1];

  const chartTop = 14;
  const chartBottom = 142;
  const chartHeight = chartBottom - chartTop;
  const svgWidth = Math.max(420, 64 + months.length * 56);

  // Donut chart geometry
  const donutSize = 190;
  const donutCenter = donutSize / 2;
  const donutRadius = 68;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const donutSegments = useMemo(() => {
    if (totalExpenseMinor <= 0) return [];
    let accumulatedPct = 0;
    return categories.slice(0, 7).map((cat, idx) => {
      const fraction = cat.amountMinor / totalExpenseMinor;
      const dashLength = fraction * donutCircumference;
      const dashOffset = -accumulatedPct * donutCircumference;
      accumulatedPct += fraction;
      return {
        ...cat,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
        dashLength,
        dashOffset,
      };
    });
  }, [categories, totalExpenseMinor, donutCircumference]);

  const needsPct =
    totalExpenseMinor > 0 ? Math.round((totalNeedsMinor / totalExpenseMinor) * 100) : 0;
  const wantsPct = totalExpenseMinor > 0 ? 100 - needsPct : 0;

  return (
    <div className="stack-lg">
      <section className="card" aria-label="Chart filters">
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 className="h3">Time Range &amp; View</h2>
            <div className="muted">
              Compare income against expenses and spot top spending categories
            </div>
          </div>

          <div className="btn-group" style={{ flexWrap: 'wrap' }}>
            <div className="segmented" role="group" aria-label="Select chart time range">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`segmented-btn ${range === opt.key ? 'active' : ''}`}
                  aria-pressed={range === opt.key}
                  onClick={() => {
                    setRange(opt.key);
                    setSelectedMonthIdx(null);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="segmented" role="group" aria-label="Chart display mode">
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'chart' ? 'active' : ''}`}
                aria-pressed={viewMode === 'chart'}
                onClick={() => setViewMode('chart')}
              >
                Chart
              </button>
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'table' ? 'active' : ''}`}
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
              >
                Table
              </button>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Income and expense summary" className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Total Income</span>
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>
            {formatMoney(totalIncomeMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">{activeOption.label}</div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Total Expense</span>
          <div className="kpi-value" style={{ color: 'var(--accent-text)' }}>
            {formatMoney(totalExpenseMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">Needs + Wants combined</div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Net Balance</span>
          <div
            className="kpi-value"
            style={{ color: netBalanceMinor >= 0 ? 'var(--success)' : 'var(--error)' }}
          >
            {netBalanceMinor < 0 ? '-' : '+'}
            {formatMoney(Math.abs(netBalanceMinor), settings.currencySymbol)}
          </div>
          <div className="kpi-meta">
            {netBalanceMinor >= 0 ? '↑ Income exceeds expense' : '↓ Expense exceeds income'}
          </div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Expense Ratio</span>
          <div className="kpi-value tabular-nums">{expenseRatioPct}%</div>
          <div className="kpi-meta">
            {totalIncomeMinor === 0
              ? 'No income logged in period'
              : expenseRatioPct <= 80
                ? '✓ Within 80% spending pace'
                : '↑ High spend relative to income'}
          </div>
        </article>
      </section>

      <div className={viewMode === 'table' ? 'stack-lg' : 'workbench-split'}>
        <section className="card" aria-labelledby="income-vs-expense-heading">
          <div className="row">
            <div>
              <h2 id="income-vs-expense-heading" className="h3">
                Income vs Expense by Month
              </h2>
              <div className="muted">
                Amounts in {settings.currencyCode} ({settings.currencySymbol}) · Tap or focus a month
              </div>
            </div>
          </div>

          {viewMode === 'chart' ? (
            <>
              <div className="legend-row">
                <span className="legend-item">
                  <span className="legend-swatch" style={{ background: 'var(--primary)' }} />
                  Income
                </span>
                <span className="legend-item">
                  <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
                  Expense
                </span>
              </div>

              <div style={{ overflowX: 'auto', minHeight: 240 }}>
                <svg
                  viewBox={`0 0 ${svgWidth} 172`}
                  width="100%"
                  height="240"
                  style={{ minWidth: Math.min(svgWidth, 420) }}
                  role="img"
                  aria-label="Bar chart comparing monthly income and expense"
                >
                  {[0, 0.5, 1].map((ratio) => {
                    const y = Math.round(chartBottom - ratio * chartHeight);
                    const valMajor = Math.round((maxBarMinor * ratio) / 100);
                    const compactLabel =
                      valMajor >= 1000
                        ? `${settings.currencySymbol}${(valMajor / 1000).toFixed(valMajor % 1000 === 0 ? 0 : 1)}k`
                        : `${settings.currencySymbol}${valMajor}`;
                    return (
                      <g key={ratio}>
                        <line
                          x1="54"
                          y1={y}
                          x2={svgWidth - 8}
                          y2={y}
                          stroke={ratio === 0 ? 'var(--border)' : 'var(--border-subtle)'}
                          strokeDasharray={ratio === 0 ? undefined : '3 3'}
                        />
                        <text
                          x="50"
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="var(--text-muted)"
                        >
                          {compactLabel}
                        </text>
                      </g>
                    );
                  })}

                  {months.map((m, idx) => {
                    const groupX = 60 + idx * 56;
                    const incH = Math.round((m.incomeMinor / maxBarMinor) * chartHeight);
                    const expH = Math.round((m.expenseMinor / maxBarMinor) * chartHeight);
                    const isSelected = activeMonth?.monthKey === m.monthKey;

                    return (
                      <g
                        key={m.monthKey}
                        tabIndex={0}
                        role="button"
                        aria-label={`${m.label}: Income ${formatMoney(m.incomeMinor, settings.currencySymbol)}, Expense ${formatMoney(m.expenseMinor, settings.currencySymbol)}, Balance ${formatMoney(m.balanceMinor, settings.currencySymbol)}`}
                        style={{ cursor: 'pointer', outline: 'none' }}
                        onClick={() => setSelectedMonthIdx(idx)}
                        onMouseEnter={() => setSelectedMonthIdx(idx)}
                        onFocus={() => setSelectedMonthIdx(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedMonthIdx(idx);
                          }
                        }}
                      >
                        {isSelected && (
                          <rect
                            x={groupX - 4}
                            y={chartTop - 4}
                            width="44"
                            height={chartHeight + 8}
                            rx="6"
                            fill="var(--selected-bg)"
                          />
                        )}
                        <rect
                          x={groupX}
                          y={chartBottom - incH}
                          width="16"
                          height={incH}
                          rx="3"
                          fill="var(--primary)"
                        />
                        <rect
                          x={groupX + 20}
                          y={chartBottom - expH}
                          width="16"
                          height={expH}
                          rx="3"
                          fill="var(--accent)"
                        />
                        <text
                          x={groupX + 18}
                          y="160"
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight={isSelected ? '700' : '500'}
                          fill={isSelected ? 'var(--text)' : 'var(--text-muted)'}
                        >
                          {m.label.split(' ')[0]}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {activeMonth && (
                <div className="chart-tooltip tabular-nums" aria-live="polite">
                  <strong>{activeMonth.label}</strong>
                  <span>
                    Income:{' '}
                    <strong style={{ color: 'var(--primary)' }}>
                      {formatMoney(activeMonth.incomeMinor, settings.currencySymbol)}
                    </strong>
                  </span>
                  <span>
                    Expense:{' '}
                    <strong style={{ color: 'var(--accent-text)' }}>
                      {formatMoney(activeMonth.expenseMinor, settings.currencySymbol)}
                    </strong>
                  </span>
                  <span
                    style={{
                      color: activeMonth.balanceMinor >= 0 ? 'var(--success)' : 'var(--error)',
                    }}
                  >
                    Balance:{' '}
                    <strong>
                      {activeMonth.balanceMinor < 0 ? '-' : '+'}
                      {formatMoney(Math.abs(activeMonth.balanceMinor), settings.currencySymbol)}
                    </strong>
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="table-frame">
              <table className="data-table">
                <caption>Monthly income, expense, and balance</caption>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col" className="num-col">Income</th>
                    <th scope="col" className="num-col">Expense</th>
                    <th scope="col" className="num-col">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {[...months].reverse().map((m) => (
                    <tr key={m.monthKey}>
                      <td><strong>{m.label}</strong></td>
                      <td className="num-col">{formatMoney(m.incomeMinor, settings.currencySymbol)}</td>
                      <td className="num-col">{formatMoney(m.expenseMinor, settings.currencySymbol)}</td>
                      <td
                        className="num-col"
                        style={{
                          color: m.balanceMinor >= 0 ? 'var(--success)' : 'var(--error)',
                          fontWeight: 600,
                        }}
                      >
                        {m.balanceMinor < 0 ? '-' : '+'}
                        {formatMoney(Math.abs(m.balanceMinor), settings.currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="expense-breakdown-heading">
          <div>
            <h2 id="expense-breakdown-heading" className="h3">
              Where Expenses Go
            </h2>
            <div className="muted">
              Category share &amp; Needs vs Wants split ({activeOption.label})
            </div>
          </div>

          {categories.length === 0 ? (
            <div className="empty-state">
              <p className="muted" style={{ margin: 0 }}>
                No expenses logged in this time range yet.
              </p>
            </div>
          ) : (
            <>
              <div className="stack-tight">
                <div className="row" style={{ fontSize: 14 }}>
                  <span>
                    Needs: <strong className="tabular-nums">{needsPct}%</strong> (
                    {formatMoney(totalNeedsMinor, settings.currencySymbol)})
                  </span>
                  <span>
                    Wants: <strong className="tabular-nums">{wantsPct}%</strong> (
                    {formatMoney(totalWantsMinor, settings.currencySymbol)})
                  </span>
                </div>
                <div
                  style={{
                    height: 10,
                    borderRadius: 9999,
                    background: 'var(--surface-muted)',
                    overflow: 'hidden',
                    display: 'flex',
                  }}
                  role="img"
                  aria-label={`Needs ${needsPct}% vs Wants ${wantsPct}%`}
                >
                  <div
                    style={{
                      width: `${needsPct}%`,
                      background: 'var(--primary)',
                      height: '100%',
                    }}
                  />
                  <div
                    style={{
                      width: `${wantsPct}%`,
                      background: 'var(--accent)',
                      height: '100%',
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 24,
                  marginTop: 8,
                }}
              >
                <svg
                  width={donutSize}
                  height={donutSize}
                  viewBox={`0 0 ${donutSize} ${donutSize}`}
                  role="img"
                  aria-label="Donut chart of expenses by category"
                  style={{ flexShrink: 0 }}
                >
                  <circle
                    cx={donutCenter}
                    cy={donutCenter}
                    r={donutRadius}
                    fill="none"
                    stroke="var(--surface-muted)"
                    strokeWidth="22"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.category}
                      cx={donutCenter}
                      cy={donutCenter}
                      r={donutRadius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={selectedCategory === seg.category ? '26' : '22'}
                      strokeDasharray={`${seg.dashLength} ${donutCircumference}`}
                      strokeDashoffset={seg.dashOffset}
                      transform={`rotate(-90 ${donutCenter} ${donutCenter})`}
                      style={{ cursor: 'pointer', transition: 'stroke-width 120ms ease-out' }}
                      onClick={() =>
                        setSelectedCategory((prev) =>
                          prev === seg.category ? null : seg.category,
                        )
                      }
                    />
                  ))}
                  <text
                    x={donutCenter}
                    y={donutCenter - 4}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--text-muted)"
                  >
                    Total Expense
                  </text>
                  <text
                    x={donutCenter}
                    y={donutCenter + 16}
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight="700"
                    fill="var(--text)"
                  >
                    {formatMoney(totalExpenseMinor, settings.currencySymbol)}
                  </text>
                </svg>

                <div className="stack-tight" style={{ flex: '1 1 220px' }}>
                  {categories.map((cat, idx) => {
                    const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                    const isActive = selectedCategory === cat.category;
                    return (
                      <button
                        key={cat.category}
                        type="button"
                        className="list-item list-item-row"
                        style={{
                          textAlign: 'left',
                          width: '100%',
                          cursor: 'pointer',
                          borderColor: isActive ? 'var(--primary)' : undefined,
                          background: isActive ? 'var(--selected-bg)' : undefined,
                        }}
                        onClick={() =>
                          setSelectedCategory((prev) =>
                            prev === cat.category ? null : cat.category,
                          )
                        }
                      >
                        <div className="btn-group" style={{ gap: 8 }}>
                          <span
                            className="legend-swatch"
                            style={{ background: color, flexShrink: 0 }}
                          />
                          <strong>{cat.category}</strong>
                          <span className="badge">{cat.bucket}</span>
                        </div>
                        <div className="tabular-nums" style={{ textAlign: 'right' }}>
                          <strong>{formatMoney(cat.amountMinor, settings.currencySymbol)}</strong>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {cat.percentage}% · {cat.count} {cat.count === 1 ? 'entry' : 'entries'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
