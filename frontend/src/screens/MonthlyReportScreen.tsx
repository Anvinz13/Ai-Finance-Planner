import { useState } from 'react';
import { formatMoney, getLast6MonthsSummary } from '../domain/finance';
import type { PaydayCycle, SpendEntry, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
}

export function MonthlyReportScreen({ settings, cycles, spends }: Props) {
  const months = getLast6MonthsSummary(cycles, spends);
  const [selectedIdx, setSelectedIdx] = useState<number>(months.length - 1);
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  const maxVal = Math.max(
    1,
    ...months.map((m) => Math.max(m.incomeMinor, m.spentMinor, m.savedMinor)),
  );
  const selected = months[selectedIdx] ?? months[months.length - 1];

  const totalIncomeMinor = months.reduce((sum, m) => sum + m.incomeMinor, 0);
  const totalSpentMinor = months.reduce((sum, m) => sum + m.spentMinor, 0);
  const totalSavedMinor = months.reduce((sum, m) => sum + m.savedMinor, 0);
  const savingsRatePct =
    totalIncomeMinor > 0 ? Math.round((totalSavedMinor / totalIncomeMinor) * 100) : 0;

  const chartTop = 14;
  const chartBottom = 134;
  const chartHeight = chartBottom - chartTop;

  return (
    <div className="stack-lg">
      <section aria-label="6-month summary metrics" className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">6-Month Income</span>
          <div className="kpi-value">{formatMoney(totalIncomeMinor, settings.currencySymbol)}</div>
          <div className="kpi-meta">Total across last 6 months</div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">6-Month Spent</span>
          <div className="kpi-value">{formatMoney(totalSpentMinor, settings.currencySymbol)}</div>
          <div className="kpi-meta">Needs + Wants combined</div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">6-Month Saved</span>
          <div className="kpi-value" style={{ color: totalSavedMinor >= 0 ? 'var(--success)' : 'var(--error)' }}>
            {formatMoney(totalSavedMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">{totalSavedMinor >= 0 ? '↑ Net positive' : '↓ Net deficit'}</div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Savings Rate</span>
          <div className="kpi-value tabular-nums">{savingsRatePct}%</div>
          <div className="kpi-meta">
            {savingsRatePct >= 20 ? '✓ Strong savings pace' : 'Target 20%+ of income'}
          </div>
        </article>
      </section>

      <section className="card">
        <div className="row">
          <div>
            <h2 className="h3">Last 6 Months: Income, Spent &amp; Saved</h2>
            <div className="muted">
              Amounts in {settings.currencyCode} ({settings.currencySymbol}) · Tap or focus a month
            </div>
          </div>

          <div className="segmented" role="group" aria-label="Report view mode">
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

        {viewMode === 'chart' ? (
          <>
            <div className="legend-row">
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--primary)' }} />
                Income
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
                Spent
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--secondary)' }} />
                Saved
              </span>
            </div>

            <div style={{ minHeight: 260 }}>
              <svg
                viewBox="0 0 420 164"
                width="100%"
                height="240"
                role="img"
                aria-label="Bar chart of income, spent, and saved for the last 6 months"
              >
                {[0, 0.5, 1].map((ratio) => {
                  const y = Math.round(chartBottom - ratio * chartHeight);
                  const val = Math.round(maxVal * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1="48"
                        y1={y}
                        x2="412"
                        y2={y}
                        stroke={ratio === 0 ? 'var(--border)' : 'var(--border-subtle)'}
                        strokeDasharray={ratio === 0 ? undefined : '3 3'}
                      />
                      <text
                        x="44"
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

                {months.map((m, idx) => {
                  const groupX = 56 + idx * 59;
                  const incH = Math.round((m.incomeMinor / maxVal) * chartHeight);
                  const spentH = Math.round((m.spentMinor / maxVal) * chartHeight);
                  const savedH = Math.round((m.savedMinor / maxVal) * chartHeight);
                  const isSelected = idx === selectedIdx;

                  return (
                    <g
                      key={m.monthKey}
                      tabIndex={0}
                      role="button"
                      aria-label={`${m.label}: Income ${formatMoney(m.incomeMinor, settings.currencySymbol)}, Spent ${formatMoney(m.spentMinor, settings.currencySymbol)}, Saved ${formatMoney(m.savedMinor, settings.currencySymbol)}`}
                      style={{ cursor: 'pointer', outline: 'none' }}
                      onClick={() => setSelectedIdx(idx)}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onFocus={() => setSelectedIdx(idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedIdx(idx);
                        }
                      }}
                    >
                      {isSelected && (
                        <rect
                          x={groupX - 4}
                          y={chartTop - 4}
                          width="52"
                          height={chartHeight + 8}
                          rx="6"
                          fill="var(--selected-bg)"
                        />
                      )}
                      <rect
                        x={groupX}
                        y={chartBottom - incH}
                        width="13"
                        height={incH}
                        rx="3"
                        fill="var(--primary)"
                      />
                      <rect
                        x={groupX + 15}
                        y={chartBottom - spentH}
                        width="13"
                        height={spentH}
                        rx="3"
                        fill="var(--accent)"
                      />
                      <rect
                        x={groupX + 30}
                        y={chartBottom - savedH}
                        width="13"
                        height={savedH}
                        rx="3"
                        fill="var(--secondary)"
                      />
                      <text
                        x={groupX + 21}
                        y="154"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isSelected ? '700' : '500'}
                        fill={isSelected ? 'var(--text)' : 'var(--text-muted)'}
                      >
                        {m.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {selected && (
              <div className="chart-tooltip tabular-nums" aria-live="polite">
                <strong>{selected.label}</strong>
                <span>
                  Income: <strong>{formatMoney(selected.incomeMinor, settings.currencySymbol)}</strong>
                </span>
                <span>
                  Spent: <strong>{formatMoney(selected.spentMinor, settings.currencySymbol)}</strong>
                </span>
                <span style={{ color: 'var(--success)' }}>
                  Saved: <strong>{formatMoney(selected.savedMinor, settings.currencySymbol)}</strong>
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="table-frame">
            <table className="data-table">
              <caption>6-month income, spending, and savings breakdown</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col" className="num-col">Income</th>
                  <th scope="col" className="num-col">Spent</th>
                  <th scope="col" className="num-col">Saved</th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => (
                  <tr key={m.monthKey}>
                    <td>
                      <strong>{m.label}</strong>
                    </td>
                    <td className="num-col">{formatMoney(m.incomeMinor, settings.currencySymbol)}</td>
                    <td className="num-col">{formatMoney(m.spentMinor, settings.currencySymbol)}</td>
                    <td className="num-col" style={{ color: 'var(--success)', fontWeight: 600 }}>
                      {formatMoney(m.savedMinor, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
