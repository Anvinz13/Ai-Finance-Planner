import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  daysBetweenIso,
  formatDate,
  formatMoney,
  getPetrolSummary,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type {
  PaydayCycle,
  PetrolExpense,
  UserSettings,
  VehicleCareRecord,
  VehicleServiceType,
} from '../types/models';

interface Props {
  settings: UserSettings;
  activeCycle: PaydayCycle | null;
  petrolExpenses: PetrolExpense[];
  vehicleCareRecords: VehicleCareRecord[];
  onAddVehicleCare: (input: {
    vehicleName: string;
    serviceType: VehicleServiceType;
    amountMinor: number;
    odometerKm: number | null;
    serviceDate: string;
    nextDueDate: string | null;
    nextDueOdometerKm: number | null;
    note: string | null;
  }) => void;
  onUpdateVehicleCare: (
    record: VehicleCareRecord,
    updates: {
      vehicleName: string;
      serviceType: VehicleServiceType;
      amountMinor: number;
      odometerKm: number | null;
      serviceDate: string;
      nextDueDate: string | null;
      nextDueOdometerKm: number | null;
      note: string | null;
    },
  ) => void;
  onDeleteVehicleCare: (record: VehicleCareRecord) => void;
}

const SERVICE_TYPES: VehicleServiceType[] = [
  'Service / Oil Change',
  'Insurance',
  'PUC / Fitness',
  'Tyres / Battery',
  'Repair',
  'Other',
];

export function VehicleCareScreen({
  settings,
  activeCycle,
  petrolExpenses,
  vehicleCareRecords,
  onAddVehicleCare,
  onUpdateVehicleCare,
  onDeleteVehicleCare,
}: Props) {
  const today = todayIso();
  const petrolSummary = getPetrolSummary(petrolExpenses, activeCycle, today);

  const [vehicleName, setVehicleName] = useState('');
  const [serviceType, setServiceType] = useState<VehicleServiceType>('Service / Oil Change');
  const [amountText, setAmountText] = useState('');
  const [odometerText, setOdometerText] = useState('');
  const [serviceDate, setServiceDate] = useState(today);
  const [nextDueDate, setNextDueDate] = useState('');
  const [nextDueOdoText, setNextDueOdoText] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [serviceTypeFilter, setServiceTypeFilter] = useState<'ALL' | VehicleServiceType>('ALL');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVehicleName, setEditVehicleName] = useState('');
  const [editServiceType, setEditServiceType] = useState<VehicleServiceType>('Service / Oil Change');
  const [editAmountText, setEditAmountText] = useState('');
  const [editOdoText, setEditOdoText] = useState('');
  const [editServiceDate, setEditServiceDate] = useState(today);
  const [editNextDueDate, setEditNextDueDate] = useState('');
  const [editNextDueOdoText, setEditNextDueOdoText] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState('');

  const [pendingDeleteRecord, setPendingDeleteRecord] = useState<VehicleCareRecord | null>(null);

  const knownVehicles = useMemo(() => {
    const names = new Set<string>();
    for (const p of petrolExpenses) {
      if (p.vehicleName?.trim()) names.add(p.vehicleName.trim());
    }
    for (const v of vehicleCareRecords) {
      if (v.vehicleName.trim()) names.add(v.vehicleName.trim());
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [petrolExpenses, vehicleCareRecords]);

  const latestOdoByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of petrolExpenses) {
      const name = p.vehicleName?.trim();
      if (name && p.odometerKm != null) {
        map.set(name, Math.max(map.get(name) ?? 0, p.odometerKm));
      }
    }
    for (const v of vehicleCareRecords) {
      const name = v.vehicleName.trim();
      if (name && v.odometerKm != null) {
        map.set(name, Math.max(map.get(name) ?? 0, v.odometerKm));
      }
    }
    return map;
  }, [petrolExpenses, vehicleCareRecords]);

  const selectedVehicleLastOdo = latestOdoByVehicle.get(vehicleName.trim()) ?? null;

  const totalCareAllTimeMinor = useMemo(
    () => vehicleCareRecords.reduce((sum, r) => sum + r.amountMinor, 0),
    [vehicleCareRecords],
  );

  const totalFuelAllTimeMinor = useMemo(
    () => petrolExpenses.reduce((sum, p) => sum + p.amountMinor, 0),
    [petrolExpenses],
  );

  const upcomingAlerts = useMemo(() => {
    return vehicleCareRecords
      .filter((r) => {
        if (r.nextDueDate) {
          const days = daysBetweenIso(today, r.nextDueDate);
          if (days <= 30) return true;
        }
        if (r.nextDueOdometerKm != null) {
          const latestOdo = latestOdoByVehicle.get(r.vehicleName.trim());
          if (latestOdo != null && r.nextDueOdometerKm - latestOdo <= 500) {
            return true;
          }
        }
        return false;
      })
      .sort((a, b) => (a.nextDueDate ?? '9999-12-31').localeCompare(b.nextDueDate ?? '9999-12-31'));
  }, [latestOdoByVehicle, today, vehicleCareRecords]);

  const hasActiveFilters = vehicleFilter !== 'ALL' || serviceTypeFilter !== 'ALL';

  const filteredRecords = useMemo(() => {
    return vehicleCareRecords
      .filter((r) => {
        if (vehicleFilter !== 'ALL' && r.vehicleName.trim() !== vehicleFilter) return false;
        if (serviceTypeFilter !== 'ALL' && r.serviceType !== serviceTypeFilter) return false;
        return true;
      })
      .sort(
        (a, b) =>
          b.serviceDate.localeCompare(a.serviceDate) ||
          b.createdAtUtc.localeCompare(a.createdAtUtc),
      );
  }, [serviceTypeFilter, vehicleCareRecords, vehicleFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedVehicle = vehicleName.trim();
    if (!trimmedVehicle) {
      setError('Enter a vehicle name (e.g. Honda Activa, Swift).');
      setSuccessMsg('');
      return;
    }

    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter a service cost greater than 0.');
      setSuccessMsg('');
      return;
    }

    const parsedOdo = odometerText.trim() ? parseFloat(odometerText) : null;
    if (parsedOdo !== null && (Number.isNaN(parsedOdo) || parsedOdo < 0)) {
      setError('Odometer reading must be 0 or higher.');
      setSuccessMsg('');
      return;
    }

    const parsedNextOdo = nextDueOdoText.trim() ? parseFloat(nextDueOdoText) : null;
    if (parsedNextOdo !== null && (Number.isNaN(parsedNextOdo) || parsedNextOdo < 0)) {
      setError('Next due odometer must be 0 or higher.');
      setSuccessMsg('');
      return;
    }

    setError('');
    onAddVehicleCare({
      vehicleName: trimmedVehicle,
      serviceType,
      amountMinor,
      odometerKm: parsedOdo !== null ? Math.round(parsedOdo * 10) / 10 : null,
      serviceDate,
      nextDueDate: nextDueDate.trim() || null,
      nextDueOdometerKm:
        parsedNextOdo !== null ? Math.round(parsedNextOdo * 10) / 10 : null,
      note: note.trim() || null,
    });

    setSuccessMsg(
      `Saved ${serviceType} (${formatMoney(amountMinor, settings.currencySymbol)}) for ${trimmedVehicle}.`,
    );
    setAmountText('');
    setOdometerText('');
    setNextDueDate('');
    setNextDueOdoText('');
    setNote('');
  };

  const startEdit = (rec: VehicleCareRecord) => {
    setEditingId(rec.id);
    setEditVehicleName(rec.vehicleName);
    setEditServiceType(rec.serviceType);
    setEditAmountText((rec.amountMinor / 100).toFixed(2));
    setEditOdoText(rec.odometerKm != null ? String(rec.odometerKm) : '');
    setEditServiceDate(rec.serviceDate);
    setEditNextDueDate(rec.nextDueDate ?? '');
    setEditNextDueOdoText(rec.nextDueOdometerKm != null ? String(rec.nextDueOdometerKm) : '');
    setEditNote(rec.note ?? '');
    setEditError('');
  };

  const handleSaveEdit = (e: React.FormEvent, rec: VehicleCareRecord) => {
    e.preventDefault();
    const trimmedVehicle = editVehicleName.trim();
    if (!trimmedVehicle) {
      setEditError('Enter a vehicle name.');
      return;
    }
    const amountMinor = parseMajorToMinor(editAmountText);
    if (amountMinor <= 0) {
      setEditError('Enter a service cost greater than 0.');
      return;
    }
    const parsedOdo = editOdoText.trim() ? parseFloat(editOdoText) : null;
    if (parsedOdo !== null && (Number.isNaN(parsedOdo) || parsedOdo < 0)) {
      setEditError('Odometer reading must be 0 or higher.');
      return;
    }
    const parsedNextOdo = editNextDueOdoText.trim() ? parseFloat(editNextDueOdoText) : null;
    if (parsedNextOdo !== null && (Number.isNaN(parsedNextOdo) || parsedNextOdo < 0)) {
      setEditError('Next due odometer must be 0 or higher.');
      return;
    }

    setEditError('');
    onUpdateVehicleCare(rec, {
      vehicleName: trimmedVehicle,
      serviceType: editServiceType,
      amountMinor,
      odometerKm: parsedOdo !== null ? Math.round(parsedOdo * 10) / 10 : null,
      serviceDate: editServiceDate,
      nextDueDate: editNextDueDate.trim() || null,
      nextDueOdometerKm:
        parsedNextOdo !== null ? Math.round(parsedNextOdo * 10) / 10 : null,
      note: editNote.trim() || null,
    });
    setEditingId(null);
  };

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="row">
          <div>
            <h2 className="h3">Vehicle Care</h2>
            <div className="muted tabular-nums">
              {vehicleCareRecords.length}{' '}
              {vehicleCareRecords.length === 1 ? 'record' : 'records'} ·{' '}
              {knownVehicles.length}{' '}
              {knownVehicles.length === 1 ? 'vehicle' : 'vehicles'}
              {upcomingAlerts.length > 0
                ? ` · ${upcomingAlerts.length} renewal ${upcomingAlerts.length === 1 ? 'alert' : 'alerts'}`
                : ' · All renewals up to date'}
            </div>
          </div>
          <span className="badge badge-secondary">Needs Bucket</span>
        </div>

        <div className="kpi-grid">
          <div className="subcard">
            <span className="kpi-label">Maintenance Total</span>
            <strong className="kpi-value tabular-nums">
              {formatMoney(totalCareAllTimeMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Fuel (Cycle / All)</span>
            <strong className="kpi-value tabular-nums">
              {formatMoney(petrolSummary.totalSpentMinor, settings.currencySymbol)}
              <span className="muted" style={{ fontSize: '0.8em', fontWeight: 400 }}>
                {' '}
                / {formatMoney(totalFuelAllTimeMinor, settings.currencySymbol)}
              </span>
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Combined Vehicle Cost</span>
            <strong className="kpi-value tabular-nums">
              {formatMoney(
                totalCareAllTimeMinor + totalFuelAllTimeMinor,
                settings.currencySymbol,
              )}
            </strong>
          </div>
        </div>
      </section>

      {upcomingAlerts.length > 0 && (
        <section className="card">
          <div className="row">
            <h2 className="h3">Upcoming &amp; Overdue Renewals</h2>
            <span className="badge badge-warn tabular-nums">{upcomingAlerts.length}</span>
          </div>
          <div className="stack">
            {upcomingAlerts.map((alert) => {
              const daysLeft = alert.nextDueDate
                ? daysBetweenIso(today, alert.nextDueDate)
                : null;
              const latestOdo = latestOdoByVehicle.get(alert.vehicleName.trim());
              const kmLeft =
                alert.nextDueOdometerKm != null && latestOdo != null
                  ? Math.round(alert.nextDueOdometerKm - latestOdo)
                  : null;
              const isOverdue =
                (daysLeft !== null && daysLeft < 0) ||
                (kmLeft !== null && kmLeft <= 0);

              return (
                <div key={alert.id} className="subcard">
                  <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <strong>
                        {alert.vehicleName} · {alert.serviceType}
                      </strong>
                      <div className="muted tabular-nums" style={{ marginTop: 4 }}>
                        {alert.nextDueDate &&
                          `Due ${formatDate(alert.nextDueDate, settings.dateFormat)}${
                            daysLeft !== null
                              ? daysLeft < 0
                                ? ` (${Math.abs(daysLeft)}d overdue)`
                                : ` (in ${daysLeft}d)`
                              : ''
                          }`}
                        {alert.nextDueDate && kmLeft !== null ? ' · ' : ''}
                        {kmLeft !== null &&
                          `Due at ${alert.nextDueOdometerKm} km (${
                            kmLeft <= 0 ? 'overdue' : `${kmLeft} km left`
                          })`}
                      </div>
                    </div>
                    <span className={`badge ${isOverdue ? 'badge-bad' : 'badge-warn'}`}>
                      {isOverdue ? 'Overdue' : 'Due Soon'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="workbench-split">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <h2 className="h3">Log Vehicle Care</h2>

          <div className="field">
            <label htmlFor="vc-vehicle" className="field-label">
              Vehicle name (required)
            </label>
            <input
              id="vc-vehicle"
              className="input"
              type="text"
              list="vehicle-care-names"
              required
              aria-invalid={error && !vehicleName.trim() ? 'true' : undefined}
              aria-describedby={error ? 'vc-form-error' : undefined}
              value={vehicleName}
              onChange={(e) => {
                setVehicleName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Honda Activa, Swift"
            />
            <datalist id="vehicle-care-names">
              {knownVehicles.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            {knownVehicles.length > 0 && (
              <div className="row" style={{ justifyContent: 'flex-start', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {knownVehicles.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`btn btn-sm ${
                      vehicleName.trim() === v ? 'btn-primary' : 'btn-secondary'
                    }`}
                    onClick={() => {
                      setVehicleName(v);
                      if (error) setError('');
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="vc-type" className="field-label">
                Service / renewal type
              </label>
              <select
                id="vc-type"
                className="input"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as VehicleServiceType)}
              >
                {SERVICE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="vc-cost" className="field-label">
                Cost (required)
              </label>
              <div
                className={`input-unit-group ${
                  error && parseMajorToMinor(amountText) <= 0 ? 'is-invalid' : ''
                }`}
              >
                <span className="input-unit-slot" aria-hidden="true">
                  {settings.currencySymbol}
                </span>
                <input
                  id="vc-cost"
                  className="input tabular-nums"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  required
                  aria-invalid={error && parseMajorToMinor(amountText) <= 0 ? 'true' : undefined}
                  aria-describedby={error ? 'vc-form-error' : undefined}
                  value={amountText}
                  onChange={(e) => {
                    setAmountText(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="vc-date" className="field-label">
                Service date
              </label>
              <input
                id="vc-date"
                className="input tabular-nums"
                type="date"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="vc-odo" className="field-label">
                Odometer (km, optional)
              </label>
              <input
                id="vc-odo"
                className="input tabular-nums"
                type="number"
                step="0.1"
                min="0"
                inputMode="decimal"
                value={odometerText}
                onChange={(e) => setOdometerText(e.target.value)}
                placeholder="Current km"
              />
              {selectedVehicleLastOdo != null && (
                <div className="muted tabular-nums" style={{ fontSize: 13, marginTop: 4 }}>
                  Last recorded: {selectedVehicleLastOdo} km
                </div>
              )}
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="vc-next-date" className="field-label">
                Next due date (optional)
              </label>
              <input
                id="vc-next-date"
                className="input tabular-nums"
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="vc-next-odo" className="field-label">
                Next due odometer (km, optional)
              </label>
              <input
                id="vc-next-odo"
                className="input tabular-nums"
                type="number"
                step="1"
                min="0"
                inputMode="decimal"
                value={nextDueOdoText}
                onChange={(e) => setNextDueOdoText(e.target.value)}
                placeholder="e.g. 25000"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="vc-note" className="field-label">
              Note (optional)
            </label>
            <input
              id="vc-note"
              className="input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Service center, policy no., parts replaced"
            />
          </div>

          {error && (
            <div id="vc-form-error" className="banner banner-bad" role="alert">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="banner banner-good" role="status">
              {successMsg}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block-mobile">
            Save Vehicle Care
          </button>
        </form>

        <section className="card">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h3">Maintenance History</h2>
            <span className="muted tabular-nums">
              {filteredRecords.length}{' '}
              {filteredRecords.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="vc-filter-vehicle" className="field-label">
                Vehicle
              </label>
              <select
                id="vc-filter-vehicle"
                className="input"
                value={vehicleFilter}
                onChange={(e) => setVehicleFilter(e.target.value)}
              >
                <option value="ALL">All Vehicles</option>
                {knownVehicles.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="vc-filter-type" className="field-label">
                Service type
              </label>
              <select
                id="vc-filter-type"
                className="input"
                value={serviceTypeFilter}
                onChange={(e) =>
                  setServiceTypeFilter(e.target.value as 'ALL' | VehicleServiceType)
                }
              >
                <option value="ALL">All types</option>
                {SERVICE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="subcard">
              <p className="muted" style={{ margin: 0 }}>
                {hasActiveFilters
                  ? 'No maintenance records match the selected filters.'
                  : 'No vehicle care records logged yet. Log a service or renewal to start tracking.'}
              </p>
              {hasActiveFilters && (
                <div style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => {
                      setVehicleFilter('ALL');
                      setServiceTypeFilter('ALL');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="stack">
              {filteredRecords.map((rec) => {
                if (editingId === rec.id) {
                  return (
                    <form
                      key={rec.id}
                      className="subcard stack"
                      onSubmit={(e) => handleSaveEdit(e, rec)}
                      noValidate
                    >
                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`vc-edit-veh-${rec.id}`} className="field-label">
                            Vehicle name (required)
                          </label>
                          <input
                            id={`vc-edit-veh-${rec.id}`}
                            className="input"
                            value={editVehicleName}
                            onChange={(e) => setEditVehicleName(e.target.value)}
                            required
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`vc-edit-type-${rec.id}`} className="field-label">
                            Service type
                          </label>
                          <select
                            id={`vc-edit-type-${rec.id}`}
                            className="input"
                            value={editServiceType}
                            onChange={(e) =>
                              setEditServiceType(e.target.value as VehicleServiceType)
                            }
                          >
                            {SERVICE_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`vc-edit-cost-${rec.id}`} className="field-label">
                            Cost (required)
                          </label>
                          <div className="input-unit-group">
                            <span className="input-unit-slot" aria-hidden="true">
                              {settings.currencySymbol}
                            </span>
                            <input
                              id={`vc-edit-cost-${rec.id}`}
                              className="input tabular-nums"
                              type="number"
                              step="0.01"
                              min="0.01"
                              inputMode="decimal"
                              value={editAmountText}
                              onChange={(e) => setEditAmountText(e.target.value)}
                              required
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label htmlFor={`vc-edit-date-${rec.id}`} className="field-label">
                            Service date
                          </label>
                          <input
                            id={`vc-edit-date-${rec.id}`}
                            className="input tabular-nums"
                            type="date"
                            value={editServiceDate}
                            onChange={(e) => setEditServiceDate(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`vc-edit-odo-${rec.id}`} className="field-label">
                            Odometer (km)
                          </label>
                          <input
                            id={`vc-edit-odo-${rec.id}`}
                            className="input tabular-nums"
                            type="number"
                            step="0.1"
                            min="0"
                            inputMode="decimal"
                            value={editOdoText}
                            onChange={(e) => setEditOdoText(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`vc-edit-ndate-${rec.id}`} className="field-label">
                            Next due date
                          </label>
                          <input
                            id={`vc-edit-ndate-${rec.id}`}
                            className="input tabular-nums"
                            type="date"
                            value={editNextDueDate}
                            onChange={(e) => setEditNextDueDate(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor={`vc-edit-nodo-${rec.id}`} className="field-label">
                            Next due odometer (km)
                          </label>
                          <input
                            id={`vc-edit-nodo-${rec.id}`}
                            className="input tabular-nums"
                            type="number"
                            step="1"
                            min="0"
                            inputMode="decimal"
                            value={editNextDueOdoText}
                            onChange={(e) => setEditNextDueOdoText(e.target.value)}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`vc-edit-note-${rec.id}`} className="field-label">
                            Note
                          </label>
                          <input
                            id={`vc-edit-note-${rec.id}`}
                            className="input"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                          />
                        </div>
                      </div>

                      {editError && (
                        <div className="banner banner-bad" role="alert">
                          {editError}
                        </div>
                      )}

                      <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                        <button type="submit" className="btn btn-sm btn-primary">
                          Save Changes
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div key={rec.id} className="subcard">
                    <div className="row" style={{ alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                          <strong>{rec.vehicleName}</strong>
                          <span className="badge badge-secondary">{rec.serviceType}</span>
                        </div>
                        <div className="muted tabular-nums" style={{ marginTop: 6 }}>
                          {formatDate(rec.serviceDate, settings.dateFormat)}
                          {rec.odometerKm != null ? ` · ${rec.odometerKm} km` : ''}
                          {rec.nextDueDate
                            ? ` · Next: ${formatDate(rec.nextDueDate, settings.dateFormat)}`
                            : ''}
                          {rec.nextDueOdometerKm != null
                            ? ` · Next @ ${rec.nextDueOdometerKm} km`
                            : ''}
                          {rec.note ? ` · ${rec.note}` : ''}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <strong className="tabular-nums">
                          {formatMoney(rec.amountMinor, settings.currencySymbol)}
                        </strong>
                        <div className="row" style={{ gap: 8, marginTop: 10, justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => startEdit(rec)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => setPendingDeleteRecord(rec)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDeleteRecord !== null}
        title="Delete vehicle care record?"
        message={
          pendingDeleteRecord
            ? `Remove "${pendingDeleteRecord.vehicleName} · ${pendingDeleteRecord.serviceType}" (${formatMoney(pendingDeleteRecord.amountMinor, settings.currencySymbol)})? Any linked spend entry will also be removed.`
            : ''
        }
        confirmLabel="Delete Record"
        destructive
        onConfirm={() => {
          if (pendingDeleteRecord) {
            onDeleteVehicleCare(pendingDeleteRecord);
          }
          setPendingDeleteRecord(null);
        }}
        onCancel={() => setPendingDeleteRecord(null)}
      />
    </div>
  );
}
