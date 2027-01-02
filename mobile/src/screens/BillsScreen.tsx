import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import {
  ActionButton,
  Badge,
  Card,
  EmptyState,
  Field,
  FilterChip,
  StaggeredItem,
} from '../components/ui';
import {
  addDaysIso,
  daysBetweenIso,
  formatBillRepeat,
  formatDate,
  formatMoney,
  getDueBillAlerts,
  getNextMonthKey,
  getPreviousMonthKey,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import { useAppState } from '../state/AppStateContext';
import { useTheme } from '../theme/ThemeContext';
import type { Bill, BillCategory, BillRepeat } from '../types/models';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

const BILL_CATEGORIES: BillCategory[] = ['Rent', 'EMI', 'Recharge', 'Money Borrowed', 'Google Split', 'Other'];
const NEED_CATEGORIES: BillCategory[] = ['Groceries', 'Household', 'Health', 'Transport', 'Personal Care', 'Utilities', 'Other'];
const REPEATS: BillRepeat[] = ['None', 'Monthly', 'Weekly'];

export function BillsScreen({ mode = 'bills' }: { mode?: 'bills' | 'needs' }) {
  const isNeeds = mode === 'needs';
  const categories = isNeeds ? NEED_CATEGORIES : BILL_CATEGORIES;
  const { palette } = useTheme();
  const { settings, bills, needs, addBill, updateBill, markBillPaid, deleteBill, confirmAction } =
    useAppState();

  const items = isNeeds ? needs : bills;
  const sym = settings.currencySymbol;
  const today = todayIso();
  const thisMonthKey = today.slice(0, 7);
  const lastMonthKey = getPreviousMonthKey(today);
  const nextMonthKey = getNextMonthKey(today);

  const [view, setView] = useState<'active' | 'nextMonth' | 'thisMonth' | 'lastMonth'>('active');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BillCategory>(categories[0]);
  const [amountText, setAmountText] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [repeat, setRepeat] = useState<BillRepeat>('Monthly');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { dueToday, dueSoon } = useMemo(() => getDueBillAlerts(items, today), [items, today]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory(categories[0]);
    setAmountText('');
    setDueDate(today);
    setRepeat('Monthly');
    setError('');
  };

  const handleEdit = (b: Bill) => {
    setEditingId(b.id);
    setName(b.name);
    setCategory(b.category);
    setAmountText(String(b.amountMinor / 100));
    setDueDate(b.dueDate);
    setRepeat(b.repeat);
    setError('');
  };

  const handleSubmit = async () => {
    const amountMinor = parseMajorToMinor(amountText);
    if (!name.trim() || amountMinor <= 0) {
      setError(`Enter a ${isNeeds ? 'need' : 'bill'} name and amount greater than 0.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (editingId) {
        await updateBill(editingId, {
          name: name.trim(),
          category,
          amountMinor,
          dueDate,
          repeat,
        });
      } else {
        await addBill({
          kind: isNeeds ? 'Need' : 'Bill',
          name: name.trim(),
          category,
          amountMinor,
          dueDate,
          repeat,
        });
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (view === 'active') {
      return items
        .filter((b) => !b.isPaid)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    }
    if (view === 'nextMonth') {
      return items
        .filter((b) => !b.isPaid && b.dueDate.startsWith(nextMonthKey))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    }
    const targetMonth = view === 'thisMonth' ? thisMonthKey : lastMonthKey;
    return items
      .filter((b) => b.isPaid && (b.paidDate ?? b.dueDate).startsWith(targetMonth))
      .sort((a, b) => (b.paidDate ?? b.dueDate).localeCompare(a.paidDate ?? a.dueDate));
  }, [items, view, nextMonthKey, thisMonthKey, lastMonthKey]);

  return (
    <ScreenContainer>
      {!isNeeds && (dueToday.length > 0 || dueSoon.length > 0) ? (
        <Card hero>
          <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>Upcoming Due Alerts</Text>
          <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
            {dueToday.length > 0 ? `${dueToday.length} due today` : ''}
            {dueToday.length > 0 && dueSoon.length > 0 ? ' · ' : ''}
            {dueSoon.length > 0 ? `${dueSoon.length} due within 3 days` : ''}
          </Text>
        </Card>
      ) : null}

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>
          {isNeeds ? 'Needs List' : 'Bills & Due Dates'}
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.filterRow}>
            <FilterChip label="Active" selected={view === 'active'} onPress={() => setView('active')} />
            <FilterChip
              label="Next Month"
              selected={view === 'nextMonth'}
              onPress={() => setView('nextMonth')}
            />
            <FilterChip
              label={isNeeds ? 'This Month Done' : 'This Month Paid'}
              selected={view === 'thisMonth'}
              onPress={() => setView('thisMonth')}
            />
            <FilterChip
              label={isNeeds ? 'Last Month Done' : 'Last Month Paid'}
              selected={view === 'lastMonth'}
              onPress={() => setView('lastMonth')}
            />
          </View>
        </ScrollView>

        {filteredItems.length === 0 ? (
          <EmptyState
            title={`No ${isNeeds ? 'needs' : 'bills'} in this view`}
            message={`Add a new ${isNeeds ? 'need' : 'bill'} below or switch filter tabs.`}
          />
        ) : (
          <View style={{ gap: 10 }}>
            {filteredItems.map((b, idx) => {
              const daysLeft = daysBetweenIso(today, b.dueDate);
              const dueTone =
                b.isPaid ? 'good' : daysLeft <= 0 ? 'bad' : daysLeft <= 3 ? 'warn' : 'neutral';
              const dueLabel = b.isPaid
                ? `Paid ${b.paidDate ? formatDate(b.paidDate, settings.dateFormat) : ''}`
                : daysLeft < 0
                  ? `${Math.abs(daysLeft)}d overdue`
                  : daysLeft === 0
                    ? 'Due today'
                    : `In ${daysLeft}d`;

              return (
                <StaggeredItem key={b.id} index={idx}>
                  <View
                    style={[
                      styles.billCard,
                      { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>{b.name}</Text>
                        <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>
                          {b.category} · {formatBillRepeat(b.repeat)} ·{' '}
                          {formatDate(b.dueDate, settings.dateFormat)}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <Text
                          style={[
                            TYPOGRAPHY.h3,
                            { color: palette.text, fontVariant: ['tabular-nums'] },
                          ]}
                        >
                          {formatMoney(b.amountMinor, sym)}
                        </Text>
                        <Badge label={dueLabel} tone={dueTone} />
                      </View>
                    </View>

                    <View style={styles.actionsRow}>
                      {!b.isPaid ? (
                        <ActionButton
                          label={isNeeds ? 'Mark Done' : 'Mark Paid'}
                          compact
                          onPress={() => void markBillPaid(b)}
                          style={{ flex: 1 }}
                        />
                      ) : null}
                      <ActionButton
                        label="Edit"
                        variant="outline"
                        compact
                        onPress={() => handleEdit(b)}
                      />
                      <ActionButton
                        label="Delete"
                        variant="ghost"
                        compact
                        onPress={() =>
                          confirmAction({
                            title: `Delete ${b.name}?`,
                            message: 'This removes the record and cancels any scheduled reminder.',
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => void deleteBill(b.id),
                          })
                        }
                      />
                    </View>
                  </View>
                </StaggeredItem>
              );
            })}
          </View>
        )}
      </Card>

      <Card>
        <Text style={[TYPOGRAPHY.h3, { color: palette.text }]}>
          {editingId ? `Edit ${isNeeds ? 'Need' : 'Bill'}` : `Add ${isNeeds ? 'Need' : 'Bill'}`}
        </Text>

        <Field
          label="Name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (error) setError('');
          }}
          placeholder={isNeeds ? 'e.g. Monthly Groceries' : 'e.g. House Rent'}
        />

        <View style={{ gap: 6 }}>
          <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Category</Text>
          <View style={styles.filterRow}>
            {categories.map((cat) => (
              <FilterChip
                key={cat}
                label={cat}
                selected={category === cat}
                onPress={() => setCategory(cat)}
              />
            ))}
          </View>
        </View>

        <Field
          label="Amount"
          prefix={sym}
          value={amountText}
          onChangeText={(t) => {
            setAmountText(t);
            if (error) setError('');
          }}
          keyboardType="decimal-pad"
          placeholder="0.00"
          error={error}
        />

        <View style={styles.filterRow}>
          <FilterChip label="Today" selected={dueDate === today} onPress={() => setDueDate(today)} />
          <FilterChip
            label="+7d"
            selected={dueDate === addDaysIso(today, 7)}
            onPress={() => setDueDate(addDaysIso(today, 7))}
          />
          <FilterChip
            label="+30d"
            selected={dueDate === addDaysIso(today, 30)}
            onPress={() => setDueDate(addDaysIso(today, 30))}
          />
        </View>
        <Field
          label={isNeeds ? 'Target Date (YYYY-MM-DD)' : 'Due Date (YYYY-MM-DD)'}
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="2027-01-05"
        />

        <View style={{ gap: 6 }}>
          <Text style={[TYPOGRAPHY.label, { color: palette.text }]}>Repeat</Text>
          <View style={styles.filterRow}>
            {REPEATS.map((r) => (
              <FilterChip
                key={r}
                label={r}
                selected={repeat === r}
                onPress={() => setRepeat(r)}
              />
            ))}
          </View>
        </View>

        <View style={styles.actionsRow}>
          <ActionButton
            label={editingId ? 'Save Changes' : `Add ${isNeeds ? 'Need' : 'Bill'}`}
            loading={submitting}
            onPress={() => void handleSubmit()}
            style={{ flex: 1 }}
          />
          {editingId ? (
            <ActionButton label="Cancel" variant="outline" onPress={resetForm} />
          ) : null}
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  billCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
});
