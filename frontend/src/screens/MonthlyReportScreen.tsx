import { useMemo, useState } from 'react';
import {
  formatMoney,
  getExpenseByCategory,
  getMonthlyStatistics,
  todayIso,
} from '../domain/finance';
import type { MoneyAddition, PaydayCycle, SpendEntry, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  cycles: PaydayCycle[];
  spends: SpendEntry[];
  moneyAdditions: MoneyAddition[];
}

type ReportRange = 1 | 3 | 6 | 12 | 'all';
type ExportScope = 'range' | 'selectedMonth';

const CATEGORY_COLORS = [
  'var(--primary)',
  'var(--accent)',
  'var(--secondary)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
];

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatMajorNumber(minor: number): string {
  return (minor / 100).toFixed(2);
}

function formatSignedMoney(minor: number, symbol: string): string {
  const abs = formatMoney(Math.abs(minor), symbol);
  if (minor > 0) return `+${abs}`;
  if (minor < 0) return `-${abs}`;
  return abs;
}

export function MonthlyReportScreen({ settings, cycles, spends, moneyAdditions }: Props) {
  const [range, setRange] = useState<ReportRange>('all');
  const [viewMode, setViewMode] = useState<'table' | 'chart'>('table');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [exportScope, setExportScope] = useState<ExportScope>('range');
  const [exportStatus, setExportStatus] = useState<string>('');

  const today = todayIso();
  const months = useMemo(
    () => getMonthlyStatistics(cycles, spends, range, today, moneyAdditions),
    [cycles, spends, range, today, moneyAdditions],
  );

  const selected =
    months.find((m) => m.monthKey === selectedMonthKey) ?? months[months.length - 1];

  const selectedMonthCategories = useMemo(() => {
    if (!selected) return [];
    return getExpenseByCategory(
      spends,
      `${selected.monthKey}-01`,
      `${selected.monthKey}-31`,
    );
  }, [spends, selected]);

  const totalSalaryMinor = months.reduce((sum, m) => sum + m.salaryMinor, 0);
  const totalAdditionalMoneyMinor = months.reduce((sum, m) => sum + m.additionalMoneyMinor, 0);
  const totalIncomeMinor = months.reduce((sum, m) => sum + m.incomeMinor, 0);
  const totalExpenseMinor = months.reduce((sum, m) => sum + m.expenseMinor, 0);
  const totalBalanceMinor = totalIncomeMinor - totalExpenseMinor;
  const totalNeedsMinor = months.reduce((sum, m) => sum + m.needsMinor, 0);
  const totalWantsMinor = months.reduce((sum, m) => sum + m.wantsMinor, 0);
  const totalEntries = months.reduce((sum, m) => sum + m.entryCount, 0);
  const balanceRatePct =
    totalIncomeMinor > 0 ? Math.round((totalBalanceMinor / totalIncomeMinor) * 100) : 0;

  const donutSize = 176;
  const donutCenter = donutSize / 2;
  const donutRadius = 62;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const selectedMonthExpenseTotal = selected?.expenseMinor ?? 0;
  const selectedNeedsPct =
    selectedMonthExpenseTotal > 0 && selected
      ? Math.round((selected.needsMinor / selectedMonthExpenseTotal) * 100)
      : 0;
  const selectedWantsPct = selectedMonthExpenseTotal > 0 ? 100 - selectedNeedsPct : 0;

  const donutSegments = useMemo(() => {
    if (selectedMonthExpenseTotal <= 0) return [];
    let accumulatedPct = 0;
    return selectedMonthCategories.slice(0, 7).map((cat, idx) => {
      const fraction = cat.amountMinor / selectedMonthExpenseTotal;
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
  }, [selectedMonthCategories, selectedMonthExpenseTotal, donutCircumference]);

  const maxVal = Math.max(
    1,
    ...months.map((m) => Math.max(m.incomeMinor, m.expenseMinor, Math.abs(m.balanceMinor))),
  );

  const chartTop = 14;
  const chartBottom = 134;
  const chartHeight = chartBottom - chartTop;
  const svgWidth = Math.max(420, 64 + months.length * 60);

  const rangeLabel = range === 'all' ? 'All months' : `Last ${range} months`;

  const handleDownloadSummaryCsv = () => {
    const scopeMonths =
      exportScope === 'selectedMonth' && selected ? [selected] : [...months].reverse();
    const rows = scopeMonths.map((m) => [
      m.label,
      formatMajorNumber(m.salaryMinor),
      formatMajorNumber(m.additionalMoneyMinor),
      formatMajorNumber(m.incomeMinor),
      formatMajorNumber(m.expenseMinor),
      formatMajorNumber(m.balanceMinor),
      formatMajorNumber(m.needsMinor),
      formatMajorNumber(m.wantsMinor),
      m.entryCount,
    ]);
    if (scopeMonths.length > 1) {
      rows.push([
        'Total',
        formatMajorNumber(totalSalaryMinor),
        formatMajorNumber(totalAdditionalMoneyMinor),
        formatMajorNumber(totalIncomeMinor),
        formatMajorNumber(totalExpenseMinor),
        formatMajorNumber(totalBalanceMinor),
        formatMajorNumber(totalNeedsMinor),
        formatMajorNumber(totalWantsMinor),
        totalEntries,
      ]);
    }
    const suffix =
      exportScope === 'selectedMonth' && selected ? selected.monthKey : `${range}m`;
    downloadCsvFile(
      `finance-summary-${suffix}-${today}.csv`,
      [
        'Month',
        `Salary (${settings.currencyCode})`,
        `Added Money (${settings.currencyCode})`,
        `Total Income (${settings.currencyCode})`,
        `Expense (${settings.currencyCode})`,
        `Balance (${settings.currencyCode})`,
        `Needs (${settings.currencyCode})`,
        `Wants (${settings.currencyCode})`,
        'Entries',
      ],
      rows,
    );
    setExportStatus(`Downloaded summary CSV (${scopeMonths.length} ${scopeMonths.length === 1 ? 'month' : 'months'}).`);
  };

  const handleDownloadTransactionsCsv = () => {
    const monthKeys = new Set(
      exportScope === 'selectedMonth' && selected
        ? [selected.monthKey]
        : months.map((m) => m.monthKey),
    );
    const filteredSpends = spends
      .filter((s) => !s.isDeleted && !s.isNoSpend && monthKeys.has(s.spendDate.slice(0, 7)))
      .sort((a, b) => b.spendDate.localeCompare(a.spendDate));

    const rows = filteredSpends.map((s) => [
      s.spendDate,
      s.category,
      s.bucket,
      formatMajorNumber(s.amountMinor),
      s.note ?? '',
    ]);
    const suffix =
      exportScope === 'selectedMonth' && selected ? selected.monthKey : `${range}m`;
    downloadCsvFile(
      `finance-transactions-${suffix}-${today}.csv`,
      ['Date', 'Category', 'Bucket', `Amount (${settings.currencyCode})`, 'Note'],
      rows,
    );
    setExportStatus(`Downloaded transactions CSV (${filteredSpends.length} entries).`);
  };

  const handlePrintPdf = () => {
    setExportStatus('Opening print / Save as PDF dialog...');
    window.print();
  };

  return (
    <div className="stack-lg">
      <section className="card print-only">
        <h1 className="h2" style={{ marginBottom: 4 }}>
          Finance Planner V2 — Financial Report
        </h1>
        <div className="muted">
          Generated on {today} · Currency: {settings.currencyCode} ({settings.currencySymbol}) · Scope:{' '}
          {rangeLabel}
          {selected ? ` · Selected Month: ${selected.label}` : ''}
        </div>
      </section>

      <section aria-label="Monthly report summary metrics" className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Total Income</span>
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>
            {formatMoney(totalIncomeMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">
            {totalAdditionalMoneyMinor > 0
              ? `Includes +${formatMoney(totalAdditionalMoneyMinor, settings.currencySymbol)} added money`
              : `Across ${months.length} ${months.length === 1 ? 'month' : 'months'}`}
          </div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Total Expense</span>
          <div className="kpi-value" style={{ color: 'var(--accent-text)' }}>
            {formatMoney(totalExpenseMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">Needs + Wants ({totalEntries} entries)</div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Net Balance</span>
          <div
            className="kpi-value"
            style={{ color: totalBalanceMinor >= 0 ? 'var(--success)' : 'var(--error)' }}
          >
            {formatSignedMoney(totalBalanceMinor, settings.currencySymbol)}
          </div>
          <div className="kpi-meta">
            {totalBalanceMinor >= 0 ? '↑ Net surplus' : '↓ Net deficit'}
          </div>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Balance Rate</span>
          <div className="kpi-value tabular-nums">{balanceRatePct}%</div>
          <div className="kpi-meta">
            {balanceRatePct >= 20 ? '✓ Strong savings pace' : 'Target 20%+ of income'}
          </div>
        </article>
      </section>

      <section className="card">
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 className="h3">Monthly Statistics: Income, Expense &amp; Balance</h2>
            <div className="muted">
              Amounts in {settings.currencyCode} ({settings.currencySymbol}) · Select a month to view details
            </div>
          </div>

          <div className="btn-group" style={{ flexWrap: 'wrap' }}>
            <div className="segmented" role="group" aria-label="Select number of months">
              <button
                type="button"
                className={`segmented-btn ${range === 1 ? 'active' : ''}`}
                aria-pressed={range === 1}
                onClick={() => setRange(1)}
              >
                This month
              </button>
              <button
                type="button"
                className={`segmented-btn ${range === 3 ? 'active' : ''}`}
                aria-pressed={range === 3}
                onClick={() => setRange(3)}
              >
                3 months
              </button>
              <button
                type="button"
                className={`segmented-btn ${range === 6 ? 'active' : ''}`}
                aria-pressed={range === 6}
                onClick={() => setRange(6)}
              >
                6 months
              </button>
              <button
                type="button"
                className={`segmented-btn ${range === 12 ? 'active' : ''}`}
                aria-pressed={range === 12}
                onClick={() => setRange(12)}
              >
                12 months
              </button>
              <button
                type="button"
                className={`segmented-btn ${range === 'all' ? 'active' : ''}`}
                aria-pressed={range === 'all'}
                onClick={() => setRange('all')}
              >
                All months
              </button>
            </div>

            <div className="segmented" role="group" aria-label="Report view mode">
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'table' ? 'active' : ''}`}
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
              >
                Table
              </button>
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'chart' ? 'active' : ''}`}
                aria-pressed={viewMode === 'chart'}
                onClick={() => setViewMode('chart')}
              >
                Chart
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'table' ? (
          <div className="table-frame">
            <table className="data-table">
              <caption>Monthly statistics of income, expense, and balance</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col" className="num-col">Salary</th>
                  <th scope="col" className="num-col">Added Money</th>
                  <th scope="col" className="num-col">Income</th>
                  <th scope="col" className="num-col">Expense</th>
                  <th scope="col" className="num-col">Balance</th>
                  <th scope="col" className="num-col">Needs</th>
                  <th scope="col" className="num-col">Wants</th>
                  <th scope="col" className="num-col">Entries</th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => {
                  const isSelected = selected?.monthKey === m.monthKey;
                  const balanceColor =
                    m.balanceMinor > 0
                      ? 'var(--success)'
                      : m.balanceMinor < 0
                        ? 'var(--error)'
                        : 'var(--text-muted)';
                  return (
                    <tr
                      key={m.monthKey}
                      onClick={() => setSelectedMonthKey(m.monthKey)}
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'var(--selected-bg)' : undefined,
                      }}
                    >
                      <td>
                        <strong>{m.label}</strong>
                      </td>
                      <td className="num-col muted">{formatMoney(m.salaryMinor, settings.currencySymbol)}</td>
                      <td className="num-col" style={{ color: m.additionalMoneyMinor > 0 ? 'var(--success)' : 'var(--text-muted)' }}>
                        {m.additionalMoneyMinor > 0
                          ? `+${formatMoney(m.additionalMoneyMinor, settings.currencySymbol)}`
                          : formatMoney(0, settings.currencySymbol)}
                      </td>
                      <td className="num-col">{formatMoney(m.incomeMinor, settings.currencySymbol)}</td>
                      <td className="num-col">{formatMoney(m.expenseMinor, settings.currencySymbol)}</td>
                      <td className="num-col" style={{ color: balanceColor, fontWeight: 600 }}>
                        {formatSignedMoney(m.balanceMinor, settings.currencySymbol)}
                      </td>
                      <td className="num-col muted">{formatMoney(m.needsMinor, settings.currencySymbol)}</td>
                      <td className="num-col muted">{formatMoney(m.wantsMinor, settings.currencySymbol)}</td>
                      <td className="num-col muted">{m.entryCount}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ fontWeight: 700, borderTop: '2px solid var(--border)' }}>
                  <td>Total</td>
                  <td className="num-col muted">{formatMoney(totalSalaryMinor, settings.currencySymbol)}</td>
                  <td className="num-col" style={{ color: totalAdditionalMoneyMinor > 0 ? 'var(--success)' : 'var(--text-muted)' }}>
                    {totalAdditionalMoneyMinor > 0
                      ? `+${formatMoney(totalAdditionalMoneyMinor, settings.currencySymbol)}`
                      : formatMoney(0, settings.currencySymbol)}
                  </td>
                  <td className="num-col">{formatMoney(totalIncomeMinor, settings.currencySymbol)}</td>
                  <td className="num-col">{formatMoney(totalExpenseMinor, settings.currencySymbol)}</td>
                  <td
                    className="num-col"
                    style={{ color: totalBalanceMinor >= 0 ? 'var(--success)' : 'var(--error)' }}
                  >
                    {formatSignedMoney(totalBalanceMinor, settings.currencySymbol)}
                  </td>
                  <td className="num-col">{formatMoney(totalNeedsMinor, settings.currencySymbol)}</td>
                  <td className="num-col">{formatMoney(totalWantsMinor, settings.currencySymbol)}</td>
                  <td className="num-col">{totalEntries}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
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
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--secondary)' }} />
                Balance (+ / −)
              </span>
            </div>

            <div style={{ overflowX: 'auto', minHeight: 260 }}>
              <svg
                viewBox={`0 0 ${svgWidth} 164`}
                width="100%"
                height="240"
                style={{ minWidth: Math.min(svgWidth, 420) }}
                role="img"
                aria-label="Bar chart of monthly income, expense, and balance"
              >
                {[0, 0.5, 1].map((ratio) => {
                  const y = Math.round(chartBottom - ratio * chartHeight);
                  const valMajor = Math.round((maxVal * ratio) / 100);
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
                  const groupX = 58 + idx * 60;
                  const incH = Math.round((m.incomeMinor / maxVal) * chartHeight);
                  const expH = Math.round((m.expenseMinor / maxVal) * chartHeight);
                  const balH = Math.round((Math.abs(m.balanceMinor) / maxVal) * chartHeight);
                  const isSelected = selected?.monthKey === m.monthKey;
                  const spansMultipleYears =
                    new Set(months.map((item) => item.monthKey.slice(0, 4))).size > 1;
                  const monthShort = m.label.split(' ')[0];
                  const xLabel = spansMultipleYears
                    ? `${monthShort} '${m.monthKey.slice(2, 4)}`
                    : monthShort;

                  return (
                    <g
                      key={m.monthKey}
                      tabIndex={0}
                      role="button"
                      aria-label={`${m.label}: Income ${formatMoney(m.incomeMinor, settings.currencySymbol)}, Expense ${formatMoney(m.expenseMinor, settings.currencySymbol)}, Balance ${formatSignedMoney(m.balanceMinor, settings.currencySymbol)}`}
                      style={{ cursor: 'pointer', outline: 'none' }}
                      onClick={() => setSelectedMonthKey(m.monthKey)}
                      onMouseEnter={() => setSelectedMonthKey(m.monthKey)}
                      onFocus={() => setSelectedMonthKey(m.monthKey)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedMonthKey(m.monthKey);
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
                        y={chartBottom - expH}
                        width="13"
                        height={expH}
                        rx="3"
                        fill="var(--accent)"
                      />
                      <rect
                        x={groupX + 30}
                        y={chartBottom - balH}
                        width="13"
                        height={balH}
                        rx="3"
                        fill={m.balanceMinor >= 0 ? 'var(--secondary)' : 'var(--error)'}
                      />
                      {m.balanceMinor < 0 && balH > 0 && (
                        <text
                          x={groupX + 36.5}
                          y={Math.max(chartTop + 8, chartBottom - balH - 3)}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill="var(--error)"
                        >
                          −
                        </text>
                      )}
                      <text
                        x={groupX + 21}
                        y="154"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={isSelected ? '700' : '500'}
                        fill={isSelected ? 'var(--text)' : 'var(--text-muted)'}
                      >
                        {xLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </>
        )}
      </section>

      {selected && (
        <section className="card" aria-labelledby="month-detail-heading">
          <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 id="month-detail-heading" className="h3">
                {selected.label} — Month Breakdown
              </h2>
              <div className="muted">
                {selected.cycleCount} income {selected.cycleCount === 1 ? 'cycle' : 'cycles'} ·{' '}
                {selected.entryCount} spend {selected.entryCount === 1 ? 'entry' : 'entries'}
              </div>
            </div>
            <div className="btn-group tabular-nums">
              <span className="badge">
                Income: {formatMoney(selected.incomeMinor, settings.currencySymbol)}
              </span>
              <span className="badge">
                Expense: {formatMoney(selected.expenseMinor, settings.currencySymbol)}
              </span>
              <span
                className="badge"
                style={{
                  color: selected.balanceMinor >= 0 ? 'var(--success)' : 'var(--error)',
                  fontWeight: 600,
                }}
              >
                Balance: {formatSignedMoney(selected.balanceMinor, settings.currencySymbol)}
              </span>
            </div>
          </div>

          {selectedMonthCategories.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No expense entries logged in {selected.label}.
            </p>
          ) : (
            <div className="stack">
              <div className="stack-tight">
                <div className="row" style={{ fontSize: 14 }}>
                  <span>
                    Needs: <strong className="tabular-nums">{selectedNeedsPct}%</strong> (
                    {formatMoney(selected.needsMinor, settings.currencySymbol)})
                  </span>
                  <span>
                    Wants: <strong className="tabular-nums">{selectedWantsPct}%</strong> (
                    {formatMoney(selected.wantsMinor, settings.currencySymbol)})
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
                  aria-label={`Needs ${selectedNeedsPct}% vs Wants ${selectedWantsPct}%`}
                >
                  <div
                    style={{
                      width: `${selectedNeedsPct}%`,
                      background: 'var(--primary)',
                      height: '100%',
                    }}
                  />
                  <div
                    style={{
                      width: `${selectedWantsPct}%`,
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
                }}
              >
                <svg
                  width={donutSize}
                  height={donutSize}
                  viewBox={`0 0 ${donutSize} ${donutSize}`}
                  role="img"
                  aria-label={`Donut chart of expenses by category for ${selected.label}`}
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
                      strokeWidth="22"
                      strokeDasharray={`${seg.dashLength} ${donutCircumference}`}
                      strokeDashoffset={seg.dashOffset}
                      transform={`rotate(-90 ${donutCenter} ${donutCenter})`}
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
                    fontSize="14"
                    fontWeight="700"
                    fill="var(--text)"
                  >
                    {formatMoney(selectedMonthExpenseTotal, settings.currencySymbol)}
                  </text>
                </svg>

                <div className="stack-tight" style={{ flex: '1 1 220px' }}>
                  {selectedMonthCategories.map((cat, idx) => {
                    const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                    return (
                      <div key={cat.category} className="list-item list-item-row">
                        <div className="btn-group" style={{ gap: 8 }}>
                          <span
                            className="legend-swatch"
                            style={{ background: color, flexShrink: 0 }}
                          />
                          <strong>{cat.category}</strong>
                          <span className="badge">{cat.bucket}</span>
                        </div>
                        <div className="tabular-nums">
                          <strong>{formatMoney(cat.amountMinor, settings.currencySymbol)}</strong>{' '}
                          <span className="muted">({cat.percentage}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="card no-print" aria-label="Report generator and download">
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 className="h3">Report Generator</h2>
            <div className="muted">
              Download your monthly summary, detailed transactions (CSV), or save a PDF report.
            </div>
          </div>
          <div className="segmented" role="group" aria-label="Export scope">
            <button
              type="button"
              className={`segmented-btn ${exportScope === 'range' ? 'active' : ''}`}
              aria-pressed={exportScope === 'range'}
              onClick={() => setExportScope('range')}
            >
              {rangeLabel}
            </button>
            <button
              type="button"
              className={`segmented-btn ${exportScope === 'selectedMonth' ? 'active' : ''}`}
              aria-pressed={exportScope === 'selectedMonth'}
              disabled={!selected}
              onClick={() => setExportScope('selectedMonth')}
            >
              {selected ? selected.label : 'Selected Month'}
            </button>
          </div>
        </div>
        <div className="btn-group" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={handleDownloadSummaryCsv}>
            Download Summary CSV
          </button>
          <button type="button" className="btn" onClick={handleDownloadTransactionsCsv}>
            Download Transactions CSV
          </button>
          <button type="button" className="btn" onClick={handlePrintPdf}>
            Print / Save PDF
          </button>
        </div>
        {exportStatus && (
          <div className="caption" role="status">
            {exportStatus}
          </div>
        )}
      </section>
    </div>
  );
}
