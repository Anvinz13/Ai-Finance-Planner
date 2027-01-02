import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrashIcon } from '../components/Icons';
import { ScreenContainer } from '../components/ScreenContainer';
import { ActionButton, Card, EmptyState, Field, KpiCard, StaggeredItem } from '../components/ui';
import { formatDate, formatMoney, getPetrolSummary, parseMajorToMinor, todayIso } from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

export function PetrolScreen() {
  const { palette } = useTheme();
  const { settings, activeCycle, petrolExpenses, addPetrolExpense, deletePetrolExpense, confirmAction } =
    useAppState();

  const [amountText, setAmountText] = useState('');
  const [litersText, setLitersText] = useState('');
  const [odometerText, setOdometerText] = useState('');
  const [stationName, setStationName] = useState('');
  const [vehicleName, setVehicleName] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sym = settings.currencySymbol;
  const summary = getPetrolSummary(petrolExpenses, activeCycle, todayIso());

  const handleSubmit = async () => {
    const amountMinor = parseMajorToMinor(amountText);
    if (amountMinor <= 0) {
      setError('Enter a fuel amount greater than 0.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const liters = litersText.trim() ? Number(litersText) : null;
      const odometerKm = odometerText.trim() ? Number(odometerText) : null;
      const pricePerLiterMinor =
        liters && liters > 0 ? Math.round(amountMinor / liters) : null;

      await addPetrolExpense({
        amountMinor,
        liters: liters && !Number.isNaN(liters) ? liters : null,
        pricePerLiterMinor,
        odometerKm: odometerKm && !Number.isNaN(odometerKm) ? odometerKm : null,
        stationName: stationName.trim() || null,
        vehicleName: vehicleName.trim() || null,
        expenseDate,
        note: note.trim() || null,
      });
      setAmountText('');
      setLitersText('');
      setOdometerText('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.kpiRow}>
        <KpiCard
          label="Petrol Spent"
          value={formatMoney(summary.totalSpentMinor, sym)}
          meta={`${summary.fillUpsCount} fill-ups`}
          style={{ flex: 1 }}
        />
        <KpiCard
          label="Total Liters"
          value={`${summary.totalLiters.toFixed(1)} L`}
          meta={
            summary.estimatedMileageKmPerL
              ? `${summary.estimatedMileageKmPerL.toFixed(1)} km/L`
              : 'Add odometer for mileage'
          }
          style={{ flex: 1 }}
        />
      </View>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Log Petrol Fill-up</Text>
        <Field
          label="Amount"
          prefix={sym}
          value={amountText}
          onChangeText={setAmountText}
          keyboardType="decimal-pad"
          error={error}
        />
        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <Field
              label="Liters (optional)"
              value={litersText}
              onChangeText={setLitersText}
              keyboardType="decimal-pad"
              placeholder="e.g. 5.5"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Odometer km"
              value={odometerText}
              onChangeText={setOdometerText}
              keyboardType="number-pad"
              placeholder="e.g. 12450"
            />
          </View>
        </View>
        <Field label="Station (optional)" value={stationName} onChangeText={setStationName} />
        <Field label="Vehicle (optional)" value={vehicleName} onChangeText={setVehicleName} />
        <Field label="Date (YYYY-MM-DD)" value={expenseDate} onChangeText={setExpenseDate} />
        <Field label="Note (optional)" value={note} onChangeText={setNote} />
        <ActionButton label="Save Petrol Expense" loading={submitting} onPress={() => void handleSubmit()} />
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Fill-up History</Text>
        {petrolExpenses.length === 0 ? (
          <EmptyState title="No fill-ups yet" message="Log your petrol fill-ups above." />
        ) : (
          <View style={{ gap: 10 }}>
            {petrolExpenses.map((p, idx) => (
              <StaggeredItem key={p.id} index={idx}>
                <View
                  style={[
                    styles.rowCard,
                    { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>
                      {p.stationName || p.vehicleName || 'Petrol Fill-up'}
                    </Text>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {formatDate(p.expenseDate, settings.dateFormat)}
                      {p.liters ? ` · ${p.liters} L` : ''}
                      {p.odometerKm ? ` · ${p.odometerKm} km` : ''}
                    </Text>
                  </View>
                  <Text style={[TYPOGRAPHY.label, { color: palette.text, fontVariant: ['tabular-nums'] }]}>
                    {formatMoney(p.amountMinor, sym)}
                  </Text>
                  <Pressable
                    onPress={() =>
                      confirmAction({
                        title: 'Delete petrol entry?',
                        message: 'This also removes the linked spend entry.',
                        confirmLabel: 'Delete',
                        destructive: true,
                        onConfirm: () => void deletePetrolExpense(p),
                      })
                    }
                    hitSlop={8}
                  >
                    <TrashIcon size={16} color={palette.error} />
                  </Pressable>
                </View>
              </StaggeredItem>
            ))}
          </View>
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', gap: SPACING.md },
  twoCol: { flexDirection: 'row', gap: SPACING.md },
  rowCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
});
