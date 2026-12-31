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
    <div className="stack-lg">
      <section className="card">
        <div className="row">
          <div>
            <h2 className="h3">Petrol Expense Summary</h2>
            <div className="muted tabular-nums">
              {summary.periodLabel} · {summary.fillUpsCount}{' '}
              {summary.fillUpsCount === 1 ? 'fill-up' : 'fill-ups'}
            </div>
          </div>
          <span className="badge badge-secondary">Needs Bucket</span>
        </div>

        <div className="kpi-grid">
          <div className="subcard">
            <span className="kpi-label">Total Spent</span>
            <strong className="kpi-value">
              {formatMoney(summary.totalSpentMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Total Fuel</span>
            <strong className="kpi-value">
              {summary.totalLiters > 0 ? `${summary.totalLiters} L` : '—'}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Avg Price / L</span>
            <strong className="kpi-value">
              {summary.avgPricePerLiterMinor !== null
                ? formatMoney(summary.avgPricePerLiterMinor, settings.currencySymbol)
                : '—'}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Est. Mileage</span>
            <strong className="kpi-value">
              {summary.estimatedMileageKmPerL !== null
                ? `${summary.estimatedMileageKmPerL} km/L`
                : '—'}
            </strong>
          </div>
        </div>
      </section>

      <div className="workbench-split">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <h2 className="h3">Log Petrol Expense</h2>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="petrol-amount" className="field-label">
                Amount (required)
              </label>
              <div className={`input-unit-group ${error ? 'is-invalid' : ''}`}>
                <span className="input-unit-slot" aria-hidden="true">
                  {settings.currencySymbol}
                </span>
                <input
                  id="petrol-amount"
                  className="input tabular-nums"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  required
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={error ? 'petrol-form-error' : undefined}
                  placeholder="500"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="petrol-date" className="field-label">
                Date (required)
              </label>
              <input
                id="petrol-date"
                className="input tabular-nums"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="petrol-liters" className="field-label">
                Liters (optional)
              </label>
              <input
                id="petrol-liters"
                className="input tabular-nums"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="e.g. 5.0"
                value={litersText}
                onChange={(e) => handleLitersOrPriceChange(e.target.value, pricePerLiterText)}
              />
            </div>
            <div className="field">
              <label htmlFor="petrol-ppl" className="field-label">
                Price / Liter (optional)
              </label>
              <input
                id="petrol-ppl"
                className="input tabular-nums"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="e.g. 103.50"
                value={pricePerLiterText}
                onChange={(e) => handleLitersOrPriceChange(litersText, e.target.value)}
              />
            </div>
          </div>

          <details className="details-box">
            <summary>
              <span>More details (optional)</span>
              <span className="caption">Odometer, vehicle, station, note</span>
            </summary>
            <div className="stack-tight">
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="petrol-odo" className="field-label">
                    Odometer km
                  </label>
                  <input
                    id="petrol-odo"
                    className="input tabular-nums"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0"
                    placeholder="e.g. 24510"
                    value={odometerText}
                    onChange={(e) => setOdometerText(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="petrol-vehicle" className="field-label">
                    Vehicle
                  </label>
                  <input
                    id="petrol-vehicle"
                    className="input"
                    type="text"
                    placeholder="e.g. Bike / Car"
                    value={vehicleName}
                    onChange={(e) => setVehicleName(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="petrol-station" className="field-label">
                  Fuel Station
                </label>
                <input
                  id="petrol-station"
                  className="input"
                  type="text"
                  placeholder="e.g. IndianOil Highway Pump"
                  value={stationName}
                  onChange={(e) => setStationName(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="petrol-note" className="field-label">
                  Trip / Additional Note
                </label>
                <input
                  id="petrol-note"
                  className="input"
                  type="text"
                  placeholder="e.g. Full tank before weekend trip"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>
          </details>

          {error && (
            <div id="petrol-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="banner banner-good" role="status">
              {successMsg}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block-mobile">
            Save Petrol Expense
          </button>
        </form>

        <section className="card">
          <h2 className="h3">Petrol Expense Log</h2>
          {sortedExpenses.length === 0 ? (
            <div className="subcard">
              <p className="muted" style={{ margin: 0 }}>
                No petrol expenses logged yet. Add a fill-up to track spending, fuel volume, and
                estimated mileage.
              </p>
            </div>
          ) : (
            <div className="stack-tight">
              {sortedExpenses.map((p) => {
                const details: string[] = [formatDate(p.expenseDate, settings.dateFormat)];
                if (p.liters !== null) details.push(`${p.liters} L`);
                if (p.pricePerLiterMinor !== null) {
                  details.push(`${formatMoney(p.pricePerLiterMinor, settings.currencySymbol)}/L`);
                }
                if (p.odometerKm !== null) details.push(`${p.odometerKm} km`);
                if (p.note) details.push(p.note);

                return (
                  <div key={p.id} className="list-item list-item-row">
                    <div className="list-item-main">
                      <div>
                        <strong>{p.stationName || p.vehicleName || 'Petrol Fill-up'}</strong>
                        {p.stationName && p.vehicleName && (
                          <span className="muted"> ({p.vehicleName})</span>
                        )}
                      </div>
                      <div className="muted tabular-nums">{details.join(' · ')}</div>
                    </div>
                    <div className="list-item-actions">
                      <strong className="tabular-nums">
                        {formatMoney(p.amountMinor, settings.currencySymbol)}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-nowrap"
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
                        <div className="btn-group" style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-danger btn-nowrap"
                            onClick={() => {
                              onDeletePetrolExpense(p);
                              setConfirmDeleteId(null);
                            }}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="btn btn-nowrap"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-nowrap"
                          onClick={() => setConfirmDeleteId(p.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
