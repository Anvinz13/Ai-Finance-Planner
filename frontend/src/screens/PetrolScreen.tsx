import { useMemo, useState } from 'react';
import {
  formatDate,
  formatMoney,
  getPetrolSummary,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type {
  PaydayCycle,
  PetrolExpense,
  SplitSourceType,
  UserSettings,
} from '../types/models';

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  petrolExpenses: PetrolExpense[];
  onAddPetrolExpense: (input: {
    amountMinor: number;
    liters: number | null;
    pricePerLiterMinor: number | null;
    odometerKm: number | null;
    stationName: string | null;
    vehicleName: string | null;
    expenseDate: string;
    note: string | null;
  }) => void;
  onDeletePetrolExpense: (expense: PetrolExpense) => void;
  onSplitPetrol: (prefill: {
    title: string;
    totalAmountMinor: number;
    sourceType: SplitSourceType;
    sourceId: string;
  }) => void;
}

export function PetrolScreen({
  settings,
  activeCycle,
  petrolExpenses,
  onAddPetrolExpense,
  onDeletePetrolExpense,
  onSplitPetrol,
}: Props) {
  const summary = getPetrolSummary(petrolExpenses, activeCycle);

  const [expenseDate, setExpenseDate] = useState(todayIso());
  const [amountText, setAmountText] = useState('');
  const [litersText, setLitersText] = useState('');
  const [pricePerLiterText, setPricePerLiterText] = useState('');
  const [odometerText, setOdometerText] = useState('');
  const [stationName, setStationName] = useState('');
  const [vehicleName, setVehicleName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleLitersOrPriceChange = (nextLiters: string, nextPrice: string) => {
    setLitersText(nextLiters);
    setPricePerLiterText(nextPrice);
    const l = parseFloat(nextLiters);
    const p = parseFloat(nextPrice);
    if (!Number.isNaN(l) && l > 0 && !Number.isNaN(p) && p > 0) {
      setAmountText((l * p).toFixed(2));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter a petrol expense amount greater than 0.');
      setSuccessMsg('');
      return;
    }

    const parsedLiters = litersText.trim() ? parseFloat(litersText) : null;
    if (parsedLiters !== null && (Number.isNaN(parsedLiters) || parsedLiters <= 0)) {
      setError('Fuel volume (liters) must be greater than 0.');
      setSuccessMsg('');
      return;
    }

    const parsedOdo = odometerText.trim() ? parseFloat(odometerText) : null;
    if (parsedOdo !== null && (Number.isNaN(parsedOdo) || parsedOdo < 0)) {
      setError('Odometer reading must be 0 or higher.');
      setSuccessMsg('');
      return;
    }

    let pricePerLiterMinor = pricePerLiterText.trim()
      ? parseMajorToMinor(pricePerLiterText)
      : null;
    if (pricePerLiterMinor === null && parsedLiters !== null && parsedLiters > 0) {
      pricePerLiterMinor = Math.round(amountMinor / parsedLiters);
    }

    setError('');
    onAddPetrolExpense({
      amountMinor,
      liters: parsedLiters !== null ? Math.round(parsedLiters * 100) / 100 : null,
      pricePerLiterMinor,
      odometerKm: parsedOdo !== null ? Math.round(parsedOdo * 10) / 10 : null,
      stationName: stationName.trim() || null,
      vehicleName: vehicleName.trim() || null,
      expenseDate,
      note: note.trim() || null,
    });

    setSuccessMsg(
      `Saved petrol expense of ${formatMoney(amountMinor, settings.currencySymbol)}.`,
    );
    setAmountText('');
    setLitersText('');
    setPricePerLiterText('');
    setOdometerText('');
    setStationName('');
    setNote('');
  };

  const sortedExpenses = useMemo(
    () =>
      [...petrolExpenses].sort(
        (a, b) =>
          b.expenseDate.localeCompare(a.expenseDate) ||
          b.createdAtUtc.localeCompare(a.createdAtUtc),
      ),
    [petrolExpenses],
  );

  return (
    <>
      <section className="card card-span-full">
        <div className="row">
          <div>
            <strong>Petrol Expense Summary</strong>
            <div className="muted">
              {summary.periodLabel} · {summary.fillUpsCount}{' '}
              {summary.fillUpsCount === 1 ? 'fill-up' : 'fill-ups'}
            </div>
          </div>
          <span className="badge badge-good">Needs Bucket</span>
        </div>

        <div className="metric-grid-4">
          <div className="metric-tile">
            <span className="muted">Total Spent</span>
            <strong className="metric-value">
              {formatMoney(summary.totalSpentMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="metric-tile">
            <span className="muted">Total Fuel</span>
            <strong className="metric-value">
              {summary.totalLiters > 0 ? `${summary.totalLiters} L` : '—'}
            </strong>
          </div>
          <div className="metric-tile">
            <span className="muted">Avg Price / L</span>
            <strong className="metric-value">
              {summary.avgPricePerLiterMinor !== null
                ? formatMoney(summary.avgPricePerLiterMinor, settings.currencySymbol)
                : '—'}
            </strong>
          </div>
          <div className="metric-tile">
            <span className="muted">Est. Mileage</span>
            <strong className="metric-value">
              {summary.estimatedMileageKmPerL !== null
                ? `${summary.estimatedMileageKmPerL} km/L`
                : '—'}
            </strong>
          </div>
        </div>
      </section>

      <form className="card" onSubmit={handleSubmit}>
        <strong>Log Petrol Expense</strong>

        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Amount ({settings.currencySymbol}) *</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder={`e.g. 500 (${settings.currencySymbol})`}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
          </label>
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Date *</span>
            <input
              className="input"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </label>
        </div>

        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Liters (optional)</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="e.g. 5.0"
              value={litersText}
              onChange={(e) => handleLitersOrPriceChange(e.target.value, pricePerLiterText)}
            />
          </label>
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Price / Liter (optional)</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="e.g. 103.50"
              value={pricePerLiterText}
              onChange={(e) => handleLitersOrPriceChange(litersText, e.target.value)}
            />
          </label>
        </div>

        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Odometer km (optional)</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              placeholder="e.g. 24510"
              value={odometerText}
              onChange={(e) => setOdometerText(e.target.value)}
            />
          </label>
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Vehicle (optional)</span>
            <input
              className="input"
              type="text"
              placeholder="e.g. Bike / Car"
              value={vehicleName}
              onChange={(e) => setVehicleName(e.target.value)}
            />
          </label>
        </div>

        <label className="field">
          <span className="muted">Fuel Station / Note (optional)</span>
          <input
            className="input"
            type="text"
            placeholder="e.g. IndianOil Highway Pump"
            value={stationName}
            onChange={(e) => setStationName(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="muted">Trip / Additional Note (optional)</span>
          <input
            className="input"
            type="text"
            placeholder="e.g. Full tank before weekend trip"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {error && (
          <div className="banner badge-bad" role="alert">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="banner badge-good" role="status">
            {successMsg}
          </div>
        )}

        <button type="submit" className="btn btn-primary">
          Save Petrol Expense
        </button>
      </form>

      <section className="card">
        <strong>Petrol Expense Log</strong>
        {sortedExpenses.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No petrol expenses logged yet. Add a fill-up to track spending, fuel volume, and
            estimated mileage.
          </p>
        ) : (
          sortedExpenses.map((p) => {
            const details: string[] = [formatDate(p.expenseDate, settings.dateFormat)];
            if (p.liters !== null) details.push(`${p.liters} L`);
            if (p.pricePerLiterMinor !== null) {
              details.push(`${formatMoney(p.pricePerLiterMinor, settings.currencySymbol)}/L`);
            }
            if (p.odometerKm !== null) details.push(`${p.odometerKm} km`);
            if (p.note) details.push(p.note);

            return (
              <div key={p.id} className="list-item list-item-stackable">
                <div className="list-item-main">
                  <div>
                    <strong>{p.stationName || p.vehicleName || 'Petrol Fill-up'}</strong>
                    {p.stationName && p.vehicleName && (
                      <span className="muted"> ({p.vehicleName})</span>
                    )}
                  </div>
                  <div className="muted">{details.join(' · ')}</div>
                </div>
                <div className="list-item-actions">
                  <strong>{formatMoney(p.amountMinor, settings.currencySymbol)}</strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-nowrap"
                    onClick={() =>
                      onSplitPetrol({
                        title: p.stationName ? `Petrol · ${p.stationName}` : 'Petrol Expense',
                        totalAmountMinor: p.amountMinor,
                        sourceType: 'Petrol',
                        sourceId: p.id,
                      })
                    }
                  >
                    Google Split
                  </button>
                  {confirmDeleteId === p.id ? (
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger btn-nowrap"
                        onClick={() => {
                          onDeletePetrolExpense(p);
                          setConfirmDeleteId(null);
                        }}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-nowrap"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-nowrap"
                      onClick={() => setConfirmDeleteId(p.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>
    </>
  );
}
