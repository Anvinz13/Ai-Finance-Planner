import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { CloseIcon, SearchIcon } from './Icons';

export interface SearchItem {
  id: string;
  label: string;
  group: string;
  keywords: string;
  onSelect: () => void;
}

export function SearchModal({
  open,
  items,
  onClose,
}: {
  open: boolean;
  items: SearchItem[];
  onClose: () => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.keywords.toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { paddingTop: insets.top + 24 }]}
        onPress={onClose}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.dialog,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={[styles.searchRow, { borderBottomColor: palette.borderSubtle }]}>
            <SearchIcon size={18} color={palette.textMuted} />
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder="Search screens or quick actions..."
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text }]}
            />
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close search">
              <CloseIcon size={18} color={palette.textMuted} />
            </Pressable>
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setQuery('');
                  onClose();
                  item.onSelect();
                }}
                style={({ pressed }) => [
                  styles.option,
                  pressed && { backgroundColor: palette.selectedBg },
                ]}
              >
                <Text style={[styles.optionLabel, { color: palette.text }]}>{item.label}</Text>
                <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>{item.group}</Text>
              </Pressable>
            )}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={[TYPOGRAPHY.body, { color: palette.textMuted }]}>
                  No matching screens or actions.
                </Text>
              </View>
            }
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 10, 12, 0.6)',
    paddingHorizontal: SPACING.lg,
  },
  dialog: {
    borderRadius: RADII.md,
    borderWidth: 1,
    maxHeight: '75%',
    overflow: 'hidden',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 42,
    fontSize: 16,
  },
  list: {
    padding: 8,
  },
  option: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: RADII.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  empty: {
    padding: SPACING.lg,
    alignItems: 'center',
  },
});
