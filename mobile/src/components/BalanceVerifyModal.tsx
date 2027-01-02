import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMoney, parseMajorToMinor } from '../domain/finance';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { ActionButton, Field, SubCard } from './ui';

function parseSignedMajorToMinor(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isNegative = trimmed.startsWith('-');
  const unsigned = trimmed.replace(/^-/, '');
  if (!/[0-9]/.test(unsigned)) return null;
  const absMinor = parseMajorToMinor(unsigned);
  return isNegative ? -absMinor : absMinor;
}

export function BalanceVerifyModal({
  open,
  displayedBalanceMinor,
  currencySymbol,
  onConfirmMatch,
  onAdjustBalance,
  onVerifyWithoutAdjust,
  onGoToManualEntry,
  onClose,
}: {
  open: boolean;
  displayedBalanceMinor: number;
  currencySymbol: string;
  onConfirmMatch: () => void;
  onAdjustBalance: (diffMinor: number) => void;
  onVerifyWithoutAdjust: (actualMinor: number) => void;
  onGoToManualEntry: (kind: 'spend' | 'add-money') => void;
  onClose: () => void;
}) {
  const { palette } = useTheme();
  const [actualText, setActualText] = useState('');

  useEffect(() => {
    if (open) setActualText('');
  }, [open]);

  const parsedActualMinor = useMemo(() => parseSignedMajorToMinor(actualText), [actualText]);
  const diffMinor =
    parsedActualMinor !== null ? parsedActualMinor - displayedBalanceMinor : null;
  const isExactMatch = diffMinor === 0;
  const hasDiscrepancy = diffMinor !== null && diffMinor !== 0;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.dialog,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[TYPOGRAPHY.h2, { color: palette.text }]}>Verify My Balance</Text>
          <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
            Compare your tracked balance with your actual bank or cash balance.
          </Text>

          <SubCard>
            <View style={styles.rowBetween}>
              <Text style={[TYPOGRAPHY.label, { color: palette.textMuted }]}>
                Displayed Balance
              </Text>
              <Text style={[TYPOGRAPHY.kpiValue, { color: palette.text }]}>
                {formatMoney(displayedBalanceMinor, currencySymbol)}
              </Text>
            </View>
          </SubCard>

          <Field
            label="Actual Current Balance"
            prefix={currencySymbol}
            value={actualText}
            onChangeText={setActualText}
            keyboardType="decimal-pad"
            placeholder={String(Math.round(displayedBalanceMinor / 100))}
          />

          {isExactMatch ? (
            <SubCard style={{ borderColor: palette.success, backgroundColor: palette.successBg }}>
              <Text style={[TYPOGRAPHY.body, { color: palette.success, fontWeight: '600' }]}>
                Exact match! Your tracked balance matches your actual balance.
              </Text>
            </SubCard>
          ) : null}

          {hasDiscrepancy && diffMinor !== null ? (
            <SubCard
              style={{
                borderColor: diffMinor < 0 ? palette.warning : palette.secondary,
                backgroundColor: diffMinor < 0 ? palette.warningBg : palette.secondarySoft,
              }}
            >
              <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>
                Discrepancy:{' '}
                {diffMinor > 0
                  ? `+${formatMoney(diffMinor, currencySymbol)} higher`
                  : `-${formatMoney(Math.abs(diffMinor), currencySymbol)} lower`}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                {diffMinor < 0
                  ? 'Likely an unlogged spend or fee.'
                  : 'Could be a refund, gift, or opening balance.'}
              </Text>
            </SubCard>
          ) : null}

          {!hasDiscrepancy ? (
            <View style={styles.row}>
              <ActionButton label="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
              <ActionButton
                label={parsedActualMinor === null ? 'Matches' : 'Mark Verified'}
                onPress={onConfirmMatch}
                disabled={parsedActualMinor !== null && !isExactMatch}
                style={{ flex: 1 }}
              />
            </View>
          ) : diffMinor !== null && parsedActualMinor !== null ? (
            <View style={{ gap: 8 }}>
              <ActionButton
                label={`Adjust Balance (${diffMinor > 0 ? '+' : '-'}${formatMoney(Math.abs(diffMinor), currencySymbol)})`}
                onPress={() => onAdjustBalance(diffMinor)}
              />
              <View style={styles.row}>
                <ActionButton
                  label={diffMinor < 0 ? 'Log Spend' : 'Add Money'}
                  variant="outline"
                  compact
                  onPress={() => onGoToManualEntry(diffMinor < 0 ? 'spend' : 'add-money')}
                  style={{ flex: 1 }}
                />
                <ActionButton
                  label="Verify Only"
                  variant="outline"
                  compact
                  onPress={() => onVerifyWithoutAdjust(parsedActualMinor)}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 10, 12, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
});
