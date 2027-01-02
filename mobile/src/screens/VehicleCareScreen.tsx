import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrashIcon } from '../components/Icons';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  ActionButton,
  Badge,
  Card,
  EmptyState,
  Field,
  FilterChip,
  KpiCard,
  StaggeredItem,
} from '../components/ui';
import { formatDate, formatMoney, parseMajorToMinor, todayIso } from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { VehicleServiceType } from '../types/models';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

const SERVICE_TYPES: VehicleServiceType[] = [
  'Service / Oil Change',
  'Insurance',
  'PUC / Fitness',
  'Tyres / Battery',
  'Repair',
  'Other',
];

export function VehicleCareScreen() {
  const { palette } = useTheme();
  const { settings, vehicleCareRecords, addVehicleCare, deleteVehicleCare, confirmAction } =
    useAppState();

  const [vehicleName, setVehicleName] = useState('');
  const [serviceType, setServiceType] = useState<VehicleServiceType>('Service / Oil Change');
  const [amountText, setAmountText] = useState('');
  const [odometerText, setOdometerText] = useState('');
  const [serviceDate, setServiceDate] = useState(todayIso());
  const [nextDueDate, setNextDueDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sym = settings.currencySymbol;
  const totalSpent = vehicleCareRecords.reduce((sum, r) => sum + r.amountMinor, 0);

  const handleSubmit = async () => {
    const amountMinor = parseMajorToMinor(amountText);
    if (!vehicleName.trim() || amountMinor <= 0) {
      setError('Enter a vehicle name and amount greater than 0.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const odo = odometerText.trim() ? Number(odometerText) : null;
      await addVehicleCare({
        vehicleName: vehicleName.trim(),
        serviceType,
        amountMinor,
        odometerKm: odo && !Number.isNaN(odo) ? odo : null,
        serviceDate,
        nextDueDate: nextDueDate.trim() || null,
        nextDueOdometerKm: null,
        note: note.trim() || null,
      });
      setAmountText('');
      setOdometerText('');
      setNextDueDate('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <KpiCard
        label="Total Vehicle Maintenance"
        value={formatMoney(totalSpent, sym)}
        meta={`${vehicleCareRecords.length} service records`}
      />

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Add Service / Care Record</Text>
        <Field label="Vehicle Name" value={vehicleName} onChangeText={setVehicleName} placeholder="e.g. Honda Activa" />
        <View style={styles.chipRow}>
          {SERVICE_TYPES.map((st) => (
            <FilterChip key={st} label={st} selected={serviceType === st} onPress={() => setServiceType(st)} />
          ))}
        </View>
        <Field
          label="Cost"
          prefix={sym}
          value={amountText}
          onChangeText={setAmountText}
          keyboardType="decimal-pad"
          error={error}
        />
        <Field
          label="Odometer km (optional)"
          value={odometerText}
          onChangeText={setOdometerText}
          keyboardType="number-pad"
        />
        <Field label="Service Date (YYYY-MM-DD)" value={serviceDate} onChangeText={setServiceDate} />
        <Field label="Next Due Date (optional, YYYY-MM-DD)" value={nextDueDate} onChangeText={setNextDueDate} />
        <Field label="Note (optional)" value={note} onChangeText={setNote} />
        <ActionButton label="Save Record" loading={submitting} onPress={() => void handleSubmit()} />
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Service History</Text>
        {vehicleCareRecords.length === 0 ? (
          <EmptyState title="No records yet" message="Track oil changes, insurance, and repairs above." />
        ) : (
          <View style={{ gap: 10 }}>
            {vehicleCareRecords.map((rec, idx) => (
              <StaggeredItem key={rec.id} index={idx}>
                <View
                  style={[
                    styles.rowCard,
                    { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                  ]}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.titleRow}>
                      <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{rec.vehicleName}</Text>
                      <Badge label={rec.serviceType} tone="secondary" />
                    </View>
                    <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                      {formatDate(rec.serviceDate, settings.dateFormat)}
                      {rec.nextDueDate ? ` · Next ${formatDate(rec.nextDueDate, settings.dateFormat)}` : ''}
                    </Text>
                  </View>
                  <Text style={[TYPOGRAPHY.label, { color: palette.text, fontVariant: ['tabular-nums'] }]}>
                    {formatMoney(rec.amountMinor, sym)}
                  </Text>
                  <Pressable
                    onPress={() =>
                      confirmAction({
                        title: 'Delete record?',
                        message: `Remove ${rec.vehicleName} ${rec.serviceType}?`,
                        confirmLabel: 'Delete',
                        destructive: true,
                        onConfirm: () => void deleteVehicleCare(rec),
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});
