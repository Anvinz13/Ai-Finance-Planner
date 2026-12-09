import { Card } from '../components/ui';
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
  const midVal = Math.round(maxVal / 2);

  return (
    <div className="page-grid-2">
      <Card
        title="Spent vs Saved"
        subtitle={`Last 6 months (${settings.currencySymbol})`}
        action={
          <div className="btn-group">
            <span className="badge badge-warn">Spent</span>
            <span className="badge badge-good">Saved</span>
          </div>
        }
      >
        <svg
          viewBox="0 0 400 175"
          width="100%"
          height="175"
          role="img"
          aria-label="Bar chart of spent and saved amounts for the last 6 months"
        >
          {/* Horizontal grid lines and Y-axis labels */}
          <line x1="56" y1="16" x2="392" y2="16" stroke="var(--border)" strokeDasharray="3 3" />
          <text x="50" y="20" textAnchor="end" fontSize="10" fill="var(--text-muted)">
            {formatMoney(maxVal, settings.currencySymbol)}
          </text>

          <line x1="56" y1="74" x2="392" y2="74" stroke="var(--border)" strokeDasharray="3 3" />
          <text x="50" y="78" textAnchor="end" fontSize="10" fill="var(--text-muted)">
            {formatMoney(midVal, settings.currencySymbol)}
          </text>

          <line x1="56" y1="132" x2="392" y2="132" stroke="var(--border)" />
          <text x="50" y="136" textAnchor="end" fontSize="10" fill="var(--text-muted)">
            {formatMoney(0, settings.currencySymbol)}
          </text>

          {months.map((m, idx) => {
            const groupX = 68 + idx * 54;
            const spentH = Math.round((m.spentMinor / maxVal) * 114);
            const savedH = Math.round((m.savedMinor / maxVal) * 114);
            return (
              <g key={m.monthKey}>
                <rect
                  x={groupX}
                  y={132 - spentH}
                  width="18"
                  height={spentH}
                  rx="3"
                  fill="var(--warn)"
                />
                <rect
                  x={groupX + 20}
                  y={132 - savedH}
                  width="18"
                  height={savedH}
                  rx="3"
                  fill="var(--good)"
                />
                <text
                  x={groupX + 19}
                  y="156"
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
      </Card>

      <Card title="Monthly Breakdown" subtitle="Income, spending, and net savings by month.">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="num">Income</th>
                <th className="num">Spent</th>
                <th className="num">Saved</th>
              </tr>
            </thead>
            <tbody>
              {[...months].reverse().map((m) => (
                <tr key={m.monthKey}>
                  <td>
                    <strong>{m.label}</strong>
                  </td>
                  <td className="num">{formatMoney(m.incomeMinor, settings.currencySymbol)}</td>
                  <td className="num">{formatMoney(m.spentMinor, settings.currencySymbol)}</td>
                  <td className="num">
                    <strong
                      style={{ color: m.savedMinor >= 0 ? 'var(--good)' : 'var(--bad)' }}
                    >
                      {formatMoney(m.savedMinor, settings.currencySymbol)}
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
