import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenContainer } from '../components/ScreenContainer';
import { ActionButton, Badge, Card, Field, SubCard } from '../components/ui';
import { calculatePaydaySplit, formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import { createInitialPaydayDraft, useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { SPACING, TYPOGRAPHY } from '../theme/tokens';

export function PaydayWizardScreen() {
  const navigation = useNavigation<any>();
  const { palette } = useTheme();
  const { settings, paydayDraft, updatePaydayDraft, completePayday, skipPayday } = useAppState();

  const [draft, setDraft] = useState(paydayDraft ?? createInitialPaydayDraft());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sym = settings.currencySymbol;

  const setStep = (step: number) => {
    const next = { ...draft, step };
    setDraft(next);
    updatePaydayDraft(next);
  };

  const updateField = (patch: Partial<typeof draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    updatePaydayDraft(next);
  };

  const salaryMinor = parseMajorToMinor(draft.salaryText);
  const needsPct = Number(draft.needsPctText) || 0;
  const wantsPct = Number(draft.wantsPctText) || 0;
  const savingsPct = Number(draft.savingsPctText) || 0;
  const pctSum = needsPct + wantsPct + savingsPct;
  const dailyLimitMinor = draft.dailyLimitText.trim()
    ? parseMajorToMinor(draft.dailyLimitText)
    : null;

  const handleNext = () => {
    if (draft.step === 1 && salaryMinor <= 0) {
      setError('Enter your salary amount greater than 0.');
      return;
    }
    if (draft.step === 3 && pctSum !== 100) {
      setError('Needs + Wants + Savings must equal 100%.');
      return;
    }
    setError('');
    setStep(Math.min(5, draft.step + 1));
  };

  const handleFinish = async () => {
    if (salaryMinor <= 0 || pctSum !== 100) {
      setError('Verify salary and 100% split before saving.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await completePayday(
        {
          salaryMinor,
          paydayDate: draft.paydayDate || todayIso(),
          needsPercent: needsPct,
          wantsPercent: wantsPct,
          savingsPercent: savingsPct,
          dailyLimitMinor,
        },
        true,
      );
      navigation.goBack();
    } finally {
      setSubmitting(false);
    }
  };

  const splitPreview =
    salaryMinor > 0 && pctSum === 100
      ? calculatePaydaySplit(salaryMinor, needsPct, wantsPct, savingsPct)
      : null;

  return (
    <ScreenContainer>
      <Card hero>
        <View style={styles.stepHeader}>
          <Text style={[TYPOGRAPHY.h2, { color: palette.text }]}>5-Minute Payday Plan</Text>
          <Badge label={`Step ${draft.step} of 5`} tone="primary" />
        </View>

        {draft.step === 1 ? (
          <View style={{ gap: 12 }}>
            <Field
              label="Monthly Salary Received"
              prefix={sym}
              value={draft.salaryText}
              onChangeText={(t) => updateField({ salaryText: t })}
              keyboardType="decimal-pad"
              placeholder="e.g. 50000"
              error={error}
            />
            <Field
              label="Payday Date (YYYY-MM-DD)"
              value={draft.paydayDate}
              onChangeText={(t) => updateField({ paydayDate: t })}
            />
          </View>
        ) : null}

        {draft.step === 2 ? (
          <View style={{ gap: 10 }}>
            <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
              Salary: {formatMoney(salaryMinor, sym)}. Next, choose how to split it into Needs,
              Wants, and Savings.
            </Text>
          </View>
        ) : null}

        {draft.step === 3 ? (
          <View style={{ gap: 12 }}>
            <Field
              label="Needs %"
              value={draft.needsPctText}
              onChangeText={(t) => updateField({ needsPctText: t })}
              keyboardType="number-pad"
            />
            <Field
              label="Wants %"
              value={draft.wantsPctText}
              onChangeText={(t) => updateField({ wantsPctText: t })}
              keyboardType="number-pad"
            />
            <Field
              label="Savings %"
              value={draft.savingsPctText}
              onChangeText={(t) => updateField({ savingsPctText: t })}
              keyboardType="number-pad"
              error={error}
            />
            {splitPreview ? (
              <SubCard>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                  Needs: {formatMoney(splitPreview.needsAmountMinor, sym)} · Wants:{' '}
                  {formatMoney(splitPreview.wantsAmountMinor, sym)} · Savings:{' '}
                  {formatMoney(splitPreview.savingsAmountMinor, sym)}
                </Text>
              </SubCard>
            ) : null}
          </View>
        ) : null}

        {draft.step === 4 ? (
          <Field
            label="Base Daily Spending Limit (optional)"
            prefix={sym}
            value={draft.dailyLimitText}
            onChangeText={(t) => updateField({ dailyLimitText: t })}
            keyboardType="decimal-pad"
            placeholder="e.g. 800"
          />
        ) : null}

        {draft.step === 5 ? (
          <SubCard>
            <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Review Your Plan</Text>
            <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
              Salary: {formatMoney(salaryMinor, sym)}
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
              Split: {needsPct}% Needs / {wantsPct}% Wants / {savingsPct}% Savings
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
              Daily Limit: {dailyLimitMinor ? formatMoney(dailyLimitMinor, sym) : 'Auto / Unset'}
            </Text>
          </SubCard>
        ) : null}

        <View style={styles.btnRow}>
          {draft.step > 1 ? (
            <ActionButton
              label="Back"
              variant="outline"
              onPress={() => setStep(draft.step - 1)}
              style={{ flex: 1 }}
            />
          ) : (
            <ActionButton
              label="Skip"
              variant="outline"
              onPress={() => {
                void skipPayday(draft.paydayDate || todayIso());
                navigation.goBack();
              }}
              style={{ flex: 1 }}
            />
          )}

          {draft.step < 5 ? (
            <ActionButton label="Next" onPress={handleNext} style={{ flex: 1 }} />
          ) : (
            <ActionButton
              label="Save Plan"
              loading={submitting}
              onPress={() => void handleFinish()}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
});
