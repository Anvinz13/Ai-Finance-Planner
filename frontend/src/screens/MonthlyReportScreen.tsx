import { formatMoney, getLast6MonthsSummary } from '../domain/finance';
import type { PaydayCycle, SpendEntry, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
}

export function MonthlyReportScreen({ settings, cycles, spends }: Props) {
  const months = getLast6MonthsSummary(cycles, spends);
  const maxVal = Math.max(
    1,
    ...months.map((m) => Math.max(m.incomeMinor, m.spentMinor, m.savedMinor)),
  );

  return (
    <>
      <section className="card">
        <strong>Last 6 Months: Saved vs Spent</strong>
        <svg
          viewBox="0 0 360 160"
          width="100%"
          height="160"
          role="img"
          aria-label="Bar chart of income, spent, and saved for the last 6 months"
        >
          {months.map((m, idx) => {
            const groupX = idx * 58 + 12;
            const spentH = Math.round((m.spentMinor / maxVal) * 110);
            const savedH = Math.round((m.savedMinor / maxVal) * 110);
            return (
              <g key={m.monthKey}>
                <rect
                  x={groupX}
                  y={125 - spentH}
                  width="18"
                  height={spentH}
                  rx="3"
                  fill="var(--warn)"
                />
                <rect
                  x={groupX + 20}
                  y={125 - savedH}
                  width="18"
                  height={savedH}
                  rx="3"
                  fill="var(--good)"
                />
                <text
                  x={groupX + 19}
                  y="148"
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--text-muted)"
                >
                  {m.label}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="row muted">
          <span>Amber: Spent</span>
          <span>Green: Saved</span>
        </div>
      </section>

      <section className="card">
        <strong>Monthly Breakdown</strong>
        {[...months].reverse().map((m) => (
          <div key={m.monthKey} className="list-item">
            <strong>{m.label}</strong>
            <div className="muted">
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
