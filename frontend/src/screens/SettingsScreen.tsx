import { useEffect, useState } from 'react';
import type { ThemeMode } from '../App';
import { MonitorIcon, MoonIcon, SunIcon } from '../components/Icons';
import {
  getExistingPhonePushSubscription,
  getPushEnvironmentStatus,
  isIosDevice,
  isMobileDevice,
  isStandalonePwa,
  sendTestPhonePush,
  subscribePhonePush,
  unsubscribePhonePush,
} from '../db/pushService';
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
  const [limitsError, setLimitsError] = useState('');
  const [limitsFeedback, setLimitsFeedback] = useState('');

  const isMobile = isMobileDevice();
  const pushEnv = getPushEnvironmentStatus();
  const [pushEnabled, setPushEnabled] = useState(false);
  const [daysBeforeDue, setDaysBeforeDue] = useState<number>(() => {
    const saved = localStorage.getItem('afp-push-days-before');
    return saved ? Number(saved) : 1;
  });
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState('');
  const [pushError, setPushError] = useState('');

  useEffect(() => {
    if (!isMobile) return;
    getExistingPhonePushSubscription()
      .then((sub) => setPushEnabled(Boolean(sub)))
      .catch(() => {});
  }, [isMobile]);

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushError('');
    setPushFeedback('');
    try {
      localStorage.setItem('afp-push-days-before', String(daysBeforeDue));
      const res = await subscribePhonePush(daysBeforeDue);
      if (res.ok) {
        setPushEnabled(true);
        setPushFeedback(res.message);
      } else {
        setPushError(res.message);
      }
    } catch {
      setPushError('Could not enable phone notifications. Check server connection.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushError('');
    setPushFeedback('');
    try {
      const res = await unsubscribePhonePush();
      setPushEnabled(false);
      setPushFeedback(res.message);
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    setPushError('');
    setPushFeedback('');
    try {
      const res = await sendTestPhonePush();
      if (res.ok) setPushFeedback(res.message);
      else setPushError(res.message);
    } catch {
      setPushError('Failed to send test notification.');
    } finally {
      setPushBusy(false);
    }
  };

  const saveLimits = () => {
    const base = baseText.trim() ? parseMajorToMinor(baseText) : null;
    const weekend = weekendText.trim() ? parseMajorToMinor(weekendText) : null;
    if ((base !== null && base <= 0) || (weekend !== null && weekend <= 0)) {
      setLimitsError('Daily limits must be greater than 0, or leave blank for Auto.');
      setLimitsFeedback('');
      return;
    }
    setLimitsError('');
    onSaveSettings({
      ...settings,
      baseDailyLimitMinor: base,
      weekendDailyLimitMinor: weekend,
      updatedAtUtc: new Date().toISOString(),
    });
    setLimitsFeedback('Daily limits saved.');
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
        {limitsError && (
          <div className="banner banner-bad" role="alert">
            {limitsError}
          </div>
        )}
        {limitsFeedback && (
          <div className="banner banner-good" role="status">
            {limitsFeedback}
          </div>
        )}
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
                if (minor <= 0) {
                  setLimitsError('Enter a positive amount to override today’s limit.');
                  setLimitsFeedback('');
                  return;
                }
                setLimitsError('');
                onSetTodayOverride(minor, 'Special day');
                setLimitsFeedback(
                  `Today's limit overridden to ${formatMoney(minor, settings.currencySymbol)}.`,
                );
                setTodayOverrideText('');
              }}
            >
              Apply Override
            </button>
          </div>
          {todayOverrideText && parseMajorToMinor(todayOverrideText) > 0 && (
            <div className="field-hint tabular-nums">
              New limit for today:{' '}
              {formatMoney(parseMajorToMinor(todayOverrideText), settings.currencySymbol)}
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 className="h3">Phone Due-Date Notifications</h2>
            <div className="muted">
              Mobile-only push alerts for upcoming unpaid bills (not sent to desktop web).
            </div>
          </div>
          {isMobile && (
            <span className="badge" style={{ color: pushEnabled ? 'var(--success)' : 'var(--text-muted)' }}>
              {pushEnabled ? 'Active on this phone' : 'Not enabled'}
            </span>
          )}
        </div>

        {!isMobile ? (
          <div className="banner" role="status">
            Phone-only mode: Desktop web notifications are disabled. Open this app on your phone
            (Android Chrome or iPhone Home Screen app) and enable alerts there.
          </div>
        ) : (
          <div className="stack-tight">
            {!pushEnv.supported && pushEnv.message && (
              <div className="banner banner-warn" role="status">
                {pushEnv.message}
              </div>
            )}

            {pushEnv.supported && isIosDevice() && !isStandalonePwa() && (
              <div className="banner" role="status">
                On iPhone, tap <strong>Share → Add to Home Screen</strong> first, then open the
                installed app to turn on push notifications.
              </div>
            )}

            <div className="field">
              <label htmlFor="settings-push-days" className="field-label">
                Remind me
              </label>
              <select
                id="settings-push-days"
                className="input"
                value={daysBeforeDue}
                onChange={(e) => setDaysBeforeDue(Number(e.target.value))}
              >
                <option value={0}>On the due date</option>
                <option value={1}>1 day before due date</option>
                <option value={3}>3 days before due date</option>
              </select>
            </div>

            {pushError && (
              <div className="banner banner-bad" role="alert">
                {pushError}
              </div>
            )}
            {pushFeedback && (
              <div className="banner banner-good" role="status">
                {pushFeedback}
              </div>
            )}

            <div className="btn-group" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={pushBusy || !pushEnv.supported}
                onClick={handleEnablePush}
              >
                {pushEnabled ? 'Update Phone Alert Settings' : 'Enable Phone Notifications'}
              </button>
              {pushEnabled && (
                <>
                  <button
                    type="button"
                    className="btn"
                    disabled={pushBusy}
                    onClick={handleTestPush}
                  >
                    Send Test Notification
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={pushBusy}
                    onClick={handleDisablePush}
                  >
                    Disable
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <div className="row">
          <div>
            <h2 className="h3">Sync</h2>
            <div className="muted">{syncStatus}</div>
            <div className="caption">Changes are saved locally first and synced when online.</div>
          </div>
          <button type="button" className="btn" onClick={onSyncNow}>
            Sync Now
          </button>
        </div>
      </section>
    </div>
  );
}
