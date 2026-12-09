import { useEffect, useState } from 'react';
import { Card, FormField, PageHeader } from '../components/ui';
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
  const [overrideError, setOverrideError] = useState('');

  useEffect(() => {
    setBaseText(settings.baseDailyLimitMinor ? String(settings.baseDailyLimitMinor / 100) : '');
    setWeekendText(
      settings.weekendDailyLimitMinor ? String(settings.weekendDailyLimitMinor / 100) : '',
    );
  }, [settings.baseDailyLimitMinor, settings.weekendDailyLimitMinor]);

  const saveLimits = (e: React.FormEvent) => {
    e.preventDefault();
    const base = baseText.trim() ? parseMajorToMinor(baseText) : null;
    const weekend = weekendText.trim() ? parseMajorToMinor(weekendText) : null;
    onSaveSettings({
      ...settings,
      baseDailyLimitMinor: base,
      weekendDailyLimitMinor: weekend,
      updatedAtUtc: new Date().toISOString(),
    });
  };

  const applyTodayOverride = () => {
    const minor = parseMajorToMinor(todayOverrideText);
    if (minor <= 0) {
      setOverrideError('Enter a limit greater than 0.');
      return;
    }
    setOverrideError('');
    onSetTodayOverride(minor, 'Special day');
    setTodayOverrideText('');
  };

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Customize your currency, date format, daily limits, and offline sync."
      />

      <div className="page-stack">
        <Card title="Preferences" subtitle="Applies across all screens immediately.">
          <div className="form-grid-2">
            <FormField label="Currency" htmlFor="settings-currency">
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
            </FormField>

            <FormField label="Date format" htmlFor="settings-date-format">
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
            </FormField>
          </div>

          <div className="row" style={{ paddingTop: 4 }}>
            <div>
              <strong>Appearance</strong>
              <div className="muted">Current theme: {theme === 'light' ? 'Light' : 'Dark'}</div>
            </div>
            <button type="button" className="btn btn-sm" onClick={onToggleTheme}>
              Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
            </button>
          </div>
        </Card>

        <Card
          title="Manual Daily Limits (Optional)"
          subtitle="Leave blank to calculate your daily limit automatically from your monthly balance."
        >
          <form className="stack" onSubmit={saveLimits}>
            <div className="form-grid-2">
              <FormField
                label={`Weekday limit (${settings.currencySymbol})`}
                htmlFor="settings-base-limit"
                hint="Used Monday through Friday"
              >
                <input
                  id="settings-base-limit"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="Automatic"
                  value={baseText}
                  onChange={(e) => setBaseText(e.target.value)}
                />
              </FormField>

              <FormField
                label={`Weekend limit (${settings.currencySymbol})`}
                htmlFor="settings-weekend-limit"
                hint="Optional limit for Sat & Sun"
              >
                <input
                  id="settings-weekend-limit"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="Same as weekday"
                  value={weekendText}
                  onChange={(e) => setWeekendText(e.target.value)}
                />
              </FormField>
            </div>

            <button type="submit" className="btn btn-primary">
              Save Daily Limits
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div className="input-action-row">
              <FormField
                label={`One-day limit for today (${todayIso()})`}
                htmlFor="settings-today-override"
                error={overrideError}
              >
                <input
                  id="settings-today-override"
                  className={`input ${overrideError ? 'input-error' : ''}`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder={`Amount (${settings.currencySymbol})`}
                  value={todayOverrideText}
                  onChange={(e) => {
                    setTodayOverrideText(e.target.value);
                    if (overrideError) setOverrideError('');
                  }}
                />
              </FormField>
              <button
                type="button"
                className="btn btn-nowrap"
                onClick={applyTodayOverride}
              >
                Set Today (
                {todayOverrideText
                  ? formatMoney(parseMajorToMinor(todayOverrideText), settings.currencySymbol)
                  : settings.currencySymbol}
                )
              </button>
            </div>
          </div>
        </Card>

        <Card title="Sync & Offline Storage" subtitle="Your data is saved locally on this device first.">
          <div className="row">
            <div>
              <strong>Status</strong>
              <div className="muted">{syncStatus}</div>
            </div>
            <button type="button" className="btn btn-sm" onClick={onSyncNow}>
              Sync Now
            </button>
          </div>
        </Card>
      </div>
    </>
  );
}
