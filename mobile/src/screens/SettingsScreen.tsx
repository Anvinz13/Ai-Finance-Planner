import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  AccordionSection,
  ActionButton,
  Badge,
  Card,
  Field,
  FilterChip,
  SegmentedPills,
} from '../components/ui';
import { loadApiBaseUrl, saveApiBaseUrl, type ThemePreference } from '../db/localDb';
import { checkApiHealth, isValidApiUrl } from '../db/syncService';
import { parseMajorToMinor } from '../domain/finance';
import { sendTestLocalNotification } from '../services/notificationService';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { DateFormatOption } from '../types/models';
import { SPACING, TYPOGRAPHY } from '../theme/tokens';

const CURRENCIES = [
  { code: 'INR', symbol: '₹' },
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
];

const DATE_FORMATS: DateFormatOption[] = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];

export function SettingsScreen() {
  const { palette, themeMode, setThemeMode } = useTheme();
  const {
    settings,
    syncStatus,
    syncing,
    notificationsEnabled,
    daysBeforeDue,
    saveSettings,
    setTodayOverride,
    setNotificationSettings,
    runSync,
    showToast,
  } = useAppState();

  const [baseText, setBaseText] = useState(
    settings.baseDailyLimitMinor ? String(settings.baseDailyLimitMinor / 100) : '',
  );
  const [weekendText, setWeekendText] = useState(
    settings.weekendDailyLimitMinor ? String(settings.weekendDailyLimitMinor / 100) : '',
  );
  const [overrideText, setOverrideText] = useState('');
  const [apiUrl, setApiUrl] = useState('');
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    void loadApiBaseUrl().then(setApiUrl);
  }, []);

  const sym = settings.currencySymbol;

  const handleSaveLimits = async () => {
    const base = baseText.trim() ? parseMajorToMinor(baseText) : null;
    const weekend = weekendText.trim() ? parseMajorToMinor(weekendText) : null;
    await saveSettings({
      ...settings,
      baseDailyLimitMinor: base,
      weekendDailyLimitMinor: weekend,
    });
  };

  const handleSetOverride = async () => {
    const minor = parseMajorToMinor(overrideText);
    if (minor <= 0) return;
    await setTodayOverride(minor, 'Manual override from Settings');
    setOverrideText('');
  };

  const handleSaveApiUrl = async () => {
    if (!isValidApiUrl(apiUrl)) {
      setApiError('Enter a valid http:// or https:// URL (e.g. http://192.168.1.10:5288).');
      return;
    }
    setApiError('');
    const saved = await saveApiBaseUrl(apiUrl);
    setApiUrl(saved);
    const health = await checkApiHealth(saved);
    showToast(health.message, health.ok ? 'good' : 'info');
  };

  const handleTestNotification = async () => {
    const res = await sendTestLocalNotification();
    showToast(res.message, res.ok ? 'good' : 'bad');
  };

  return (
    <ScreenContainer>
      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Appearance</Text>
        <SegmentedPills<ThemePreference>
          value={themeMode}
          onChange={setThemeMode}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'system', label: 'System' },
          ]}
        />
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Daily Spending Limits</Text>
        <Field
          label="Base Daily Limit"
          prefix={sym}
          value={baseText}
          onChangeText={setBaseText}
          keyboardType="decimal-pad"
          placeholder="Optional"
        />
        <Field
          label="Weekend Daily Limit"
          prefix={sym}
          value={weekendText}
          onChangeText={setWeekendText}
          keyboardType="decimal-pad"
          placeholder="Optional"
        />
        <ActionButton label="Save Limits" onPress={() => void handleSaveLimits()} />

        <View style={styles.divider} />
        <Field
          label="Override Today's Limit Only"
          prefix={sym}
          value={overrideText}
          onChangeText={setOverrideText}
          keyboardType="decimal-pad"
          placeholder="e.g. 1500"
        />
        <ActionButton
          label="Apply Today's Override"
          variant="outline"
          onPress={() => void handleSetOverride()}
        />
      </Card>

      <Card>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Bill Due Reminders</Text>
            <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
              Native Android local notifications (no internet required)
            </Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={(val) => void setNotificationSettings(val, daysBeforeDue)}
            trackColor={{ false: palette.border, true: palette.primary }}
            thumbColor={palette.onPrimary}
          />
        </View>

        <View style={styles.chipRow}>
          {[0, 1, 2, 3].map((d) => (
            <FilterChip
              key={d}
              label={d === 0 ? 'Same day' : `${d}d before`}
              selected={daysBeforeDue === d}
              onPress={() => void setNotificationSettings(notificationsEnabled, d)}
            />
          ))}
        </View>

        <ActionButton
          label="Send Test Notification"
          variant="outline"
          compact
          onPress={() => void handleTestNotification()}
        />
      </Card>

      <AccordionSection title="Currency & Date Format" subtitle={`${settings.currencyCode} · ${settings.dateFormat}`}>
        <View style={styles.chipRow}>
          {CURRENCIES.map((c) => (
            <FilterChip
              key={c.code}
              label={`${c.symbol} ${c.code}`}
              selected={settings.currencyCode === c.code}
              onPress={() =>
                void saveSettings({ ...settings, currencyCode: c.code, currencySymbol: c.symbol })
              }
            />
          ))}
        </View>
        <View style={styles.chipRow}>
          {DATE_FORMATS.map((fmt) => (
            <FilterChip
              key={fmt}
              label={fmt}
              selected={settings.dateFormat === fmt}
              onPress={() => void saveSettings({ ...settings, dateFormat: fmt })}
            />
          ))}
        </View>
      </AccordionSection>

      <AccordionSection title="Backend Sync & Server URL" subtitle={syncStatus}>
        <View style={styles.rowBetween}>
          <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>Status</Text>
          <Badge label={syncStatus} tone={syncStatus === 'Synced' ? 'good' : 'neutral'} />
        </View>
        <Field
          label="ASP.NET Core API URL"
          value={apiUrl}
          onChangeText={setApiUrl}
          placeholder="http://192.168.1.10:5288"
          hint="Use 10.0.2.2:5288 for Android Emulator or your PC LAN IP for Motorola Edge 60 Pro."
          error={apiError}
        />
        <View style={styles.btnRow}>
          <ActionButton
            label="Save & Test URL"
            variant="outline"
            compact
            onPress={() => void handleSaveApiUrl()}
            style={{ flex: 1 }}
          />
          <ActionButton
            label="Sync Now"
            loading={syncing}
            compact
            onPress={() =>
              void runSync().then((r) => showToast(r.message, r.ok ? 'good' : 'info'))
            }
            style={{ flex: 1 }}
          />
        </View>
      </AccordionSection>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  divider: {
    height: 4,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
});
