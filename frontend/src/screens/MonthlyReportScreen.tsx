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

  const maxVal = Math.max(
    1,
    ...months.map((m) => Math.max(m.incomeMinor, m.spentMinor, m.savedMinor)),
  );
  const selected = months[selectedIdx] ?? months[months.length - 1];

  const chartTop = 14;
  const chartBottom = 134;
  const chartHeight = chartBottom - chartTop;

  return (
    <>
      <section className="card card-span-full">
        <div className="row">
          <strong>Last 6 Months: Income, Spent &amp; Saved</strong>
          <span className="muted">Tap or focus a month</span>
        </div>

        <svg
          viewBox="0 0 420 164"
          width="100%"
          height="180"
          role="img"
          aria-label="Bar chart of income, spent, and saved for the last 6 months"
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = Math.round(chartBottom - ratio * chartHeight);
            const val = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1="44"
                  y1={y}
                  x2="412"
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={ratio === 0 ? undefined : '3 3'}
                />
                <text
                  x="40"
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
            const groupX = 52 + idx * 60;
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
                    fill="var(--accent-soft)"
                  />
                )}
                <rect
                  x={groupX}
                  y={chartBottom - incH}
                  width="13"
                  height={incH}
                  rx="3"
                  fill="var(--accent)"
                />
                <rect
                  x={groupX + 15}
                  y={chartBottom - spentH}
                  width="13"
                  height={spentH}
                  rx="3"
                  fill="var(--warn)"
                />
                <rect
                  x={groupX + 30}
                  y={chartBottom - savedH}
                  width="13"
                  height={savedH}
                  rx="3"
                  fill="var(--good)"
                />
                <text
                  x={groupX + 21}
                  y="154"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isSelected ? '700' : '400'}
                  fill={isSelected ? 'var(--text)' : 'var(--text-muted)'}
                >
                  {m.label}
                </text>
              </g>
            );
          })}
        </svg>

        {selected && (
          <div className="chart-tooltip tabular-nums" aria-live="polite">
            <strong>{selected.label}</strong>
            <span>
              Income: <strong>{formatMoney(selected.incomeMinor, settings.currencySymbol)}</strong>
            </span>
            <span>
              Spent: <strong>{formatMoney(selected.spentMinor, settings.currencySymbol)}</strong>
            </span>
            <span style={{ color: 'var(--good)' }}>
              Saved: <strong>{formatMoney(selected.savedMinor, settings.currencySymbol)}</strong>
            </span>
          </div>
        )}

        <div className="legend-row">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
            Income
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--warn)' }} />
            Spent
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--good)' }} />
            Saved
          </span>
        </div>
      </section>

      <section className="card card-span-full">
        <strong>Monthly Breakdown</strong>
        {[...months].reverse().map((m) => (
          <div key={m.monthKey} className="list-item list-item-stackable">
            <strong>{m.label}</strong>
            <div className="muted tabular-nums">
              In: {formatMoney(m.incomeMinor, settings.currencySymbol)} · Out:{' '}
              {formatMoney(m.spentMinor, settings.currencySymbol)} · Saved:{' '}
              <strong style={{ color: 'var(--good)' }}>
                {formatMoney(m.savedMinor, settings.currencySymbol)}
              </strong>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
