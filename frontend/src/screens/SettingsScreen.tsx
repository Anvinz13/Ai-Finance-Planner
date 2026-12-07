import { useState } from 'react';
import { formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import type { DateFormatOption, UserSettings } from '../types/models';

const CURRENCIES = [
  { code: 'INR', symbol: '₹' },
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
];

interface Props {
  settings: UserSettings;
  theme: 'light' | 'dark';
  syncStatus: string;
  onToggleTheme: () => void;
  onSaveSettings: (updated: UserSettings) => void;
  onSetTodayOverride: (limitMinor: number, reason: string) => void;
  onSyncNow: () => void;
}

export function SettingsScreen({
  settings,
  theme,
  syncStatus,
  onToggleTheme,
  onSaveSettings,
  onSetTodayOverride,
  onSyncNow,
}: Props) {
  const [baseText, setBaseText] = useState(
    settings.baseDailyLimitMinor ? String(settings.baseDailyLimitMinor / 100) : '',
  );
  const [weekendText, setWeekendText] = useState(
    settings.weekendDailyLimitMinor ? String(settings.weekendDailyLimitMinor / 100) : '',
  );
  const [todayOverrideText, setTodayOverrideText] = useState('');

  const saveLimits = () => {
    const base = baseText.trim() ? parseMajorToMinor(baseText) : null;
    const weekend = weekendText.trim() ? parseMajorToMinor(weekendText) : null;
    onSaveSettings({
      ...settings,
      baseDailyLimitMinor: base,
      weekendDailyLimitMinor: weekend,
      updatedAtUtc: new Date().toISOString(),
    });
  };

  return (
    <>
      <section className="card">
        <strong>Currency & Date</strong>
        <label>
          <span className="muted">Currency</span>
          <select
            className="input"
            value={settings.currencyCode}
            onChange={(e) => {
              const found = CURRENCIES.find((c) => c.code === e.target.value) ?? CURRENCIES[0];
              onSaveSettings({
                ...settings,
                currencyCode: found.code,
                currencySymbol: found.symbol,
                updatedAtUtc: new Date().toISOString(),
              });
            }}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="muted">Date Format</span>
          <select
            className="input"
            value={settings.dateFormat}
            onChange={(e) =>
              onSaveSettings({
                ...settings,
                dateFormat: e.target.value as DateFormatOption,
                updatedAtUtc: new Date().toISOString(),
              })
            }
          >
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
          </select>
        </label>

        <div className="row">
          <span>Appearance</span>
          <button type="button" className="btn btn-sm" onClick={onToggleTheme}>
            Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
          </button>
        </div>
      </section>

      <section className="card">
        <strong>Manual Daily Limits (Optional)</strong>
        <p className="muted" style={{ margin: 0 }}>
          Leave blank to use automatic daily budget from your monthly balance.
        </p>
        <div className="row">
          <label className="field-inline">
            <span className="field-label">Weekday limit ({settings.currencySymbol})</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              placeholder="Auto"
              value={baseText}
              onChange={(e) => setBaseText(e.target.value)}
            />
          </label>
          <label className="field-inline">
            <span className="field-label">Weekend limit ({settings.currencySymbol})</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              placeholder="Auto"
              value={weekendText}
              onChange={(e) => setWeekendText(e.target.value)}
            />
          </label>
        </div>
        <button type="button" className="btn btn-primary" onClick={saveLimits}>
          Save Daily Limits
        </button>

        <label className="field">
          <span className="field-label">Override today&apos;s limit ({todayIso()})</span>
          <div className="input-action-row">
            <input
              className="input"
              type="number"
              inputMode="decimal"
              placeholder={`e.g. 800 (${settings.currencySymbol})`}
              value={todayOverrideText}
              onChange={(e) => setTodayOverrideText(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-nowrap"
              onClick={() => {
                const minor = parseMajorToMinor(todayOverrideText);
                if (minor > 0) {
                  onSetTodayOverride(minor, 'Special day');
                  setTodayOverrideText('');
                }
              }}
            >
              Set Today ({todayOverrideText ? formatMoney(parseMajorToMinor(todayOverrideText), settings.currencySymbol) : settings.currencySymbol})
            </button>
          </div>
        </label>
      </section>

      <section className="card">
        <div className="row">
          <div>
            <strong>Sync</strong>
            <div className="muted">{syncStatus}</div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onSyncNow}>
            Sync Now
          </button>
        </div>
      </section>
    </>
  );
}
