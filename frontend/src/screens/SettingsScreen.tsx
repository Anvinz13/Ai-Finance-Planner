import { useState } from 'react';
import type { ThemeMode } from '../App';
import { MonitorIcon, MoonIcon, SunIcon } from '../components/Icons';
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
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  syncStatus: string;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onSaveSettings: (updated: UserSettings) => void;
  onSetTodayOverride: (limitMinor: number, reason: string) => void;
  onSyncNow: () => void;
}

export function SettingsScreen({
  settings,
  themeMode,
  resolvedTheme,
  syncStatus,
  onChangeThemeMode,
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
    <div className="stack-lg">
      <section className="card">
        <h2 className="h3">Currency, Date &amp; Appearance</h2>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="settings-currency" className="field-label">
              Currency
            </label>
            <select
              id="settings-currency"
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
          </div>

          <div className="field">
            <label htmlFor="settings-date-format" className="field-label">
              Date Format
            </label>
            <select
              id="settings-date-format"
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
          </div>
        </div>

        <div className="row">
          <div>
            <strong>Appearance</strong>
            <div className="muted">
              {themeMode === 'system'
                ? `Following system (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`
                : `Using ${themeMode === 'dark' ? 'Dark' : 'Light'} theme`}
            </div>
          </div>
          <div className="segmented" role="group" aria-label="Appearance theme">
            <button
              type="button"
              className={`segmented-btn ${themeMode === 'light' ? 'active' : ''}`}
              aria-pressed={themeMode === 'light'}
              onClick={() => onChangeThemeMode('light')}
            >
              <span className="cmd-option-main">
                <SunIcon size={16} />
                <span>Light</span>
              </span>
            </button>
            <button
              type="button"
              className={`segmented-btn ${themeMode === 'dark' ? 'active' : ''}`}
              aria-pressed={themeMode === 'dark'}
              onClick={() => onChangeThemeMode('dark')}
            >
              <span className="cmd-option-main">
                <MoonIcon size={16} />
                <span>Dark</span>
              </span>
            </button>
            <button
              type="button"
              className={`segmented-btn ${themeMode === 'system' ? 'active' : ''}`}
              aria-pressed={themeMode === 'system'}
              onClick={() => onChangeThemeMode('system')}
            >
              <span className="cmd-option-main">
                <MonitorIcon size={16} />
                <span>System</span>
              </span>
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="h3">Manual Daily Limits (Optional)</h2>
        <p className="muted" style={{ margin: 0 }}>
          Leave blank to use automatic daily budget from your monthly balance.
        </p>
        <div className="form-row-2">
          <div className="field">
            <label htmlFor="settings-weekday-limit" className="field-label">
              Weekday limit ({settings.currencySymbol})
            </label>
            <input
              id="settings-weekday-limit"
              className="input tabular-nums"
              type="number"
              inputMode="decimal"
              placeholder="Auto"
              value={baseText}
              onChange={(e) => setBaseText(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="settings-weekend-limit" className="field-label">
              Weekend limit ({settings.currencySymbol})
            </label>
            <input
              id="settings-weekend-limit"
              className="input tabular-nums"
              type="number"
              inputMode="decimal"
              placeholder="Auto"
              value={weekendText}
              onChange={(e) => setWeekendText(e.target.value)}
            />
          </div>
        </div>
        <div>
          <button type="button" className="btn btn-primary btn-block-mobile" onClick={saveLimits}>
            Save Daily Limits
          </button>
        </div>

        <div className="field">
          <label htmlFor="settings-today-override" className="field-label">
            Override today&apos;s limit ({todayIso()})
          </label>
          <div className="row" style={{ alignItems: 'stretch' }}>
            <input
              id="settings-today-override"
              className="input tabular-nums"
              style={{ flex: '1 1 180px' }}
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
              Set Today (
              {todayOverrideText
                ? formatMoney(parseMajorToMinor(todayOverrideText), settings.currencySymbol)
                : settings.currencySymbol}
              )
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="row">
          <div>
            <h2 className="h3">Sync</h2>
            <div className="muted">{syncStatus}</div>
          </div>
          <button type="button" className="btn" onClick={onSyncNow}>
            Sync Now
          </button>
        </div>
      </section>
    </div>
  );
}
