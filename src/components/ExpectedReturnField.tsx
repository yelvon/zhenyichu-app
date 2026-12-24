import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { addDaysISO, todayLocalISO } from '../lib/dates';
import { radius, type ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';

interface ExpectedReturnFieldProps {
  /** YYYY-MM-DD，空字符串表示未填 */
  value: string;
  onChange: (value: string) => void;
}

const QUICK_DAYS = [3, 7, 14];

/**
 * 预计取回日输入（送洗中/维修中/借出时用）：
 * 快捷选项从今天起算，也可以手填 YYYY-MM-DD；填了会排本地提醒。
 */
export function ExpectedReturnField({ value, onChange }: ExpectedReturnFieldProps) {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const today = todayLocalISO();
  return (
    <View>
      <Text style={styles.label}>预计取回日（可选）</Text>
      <View style={styles.quickRow}>
        {QUICK_DAYS.map((days) => {
          const target = addDaysISO(today, days);
          const selected = value === target;
          return (
            <Pressable
              key={days}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChange(selected ? '' : target)}
              style={({ pressed }) => [
                styles.quickChip,
                selected ? styles.quickChipSelected : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text
                style={[
                  styles.quickChipText,
                  selected ? styles.quickChipTextSelected : null,
                ]}
              >
                {days} 天后
              </Text>
            </Pressable>
          );
        })}
        {value ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange('')}
            style={({ pressed }) => [styles.clearButton, pressed ? styles.pressed : null]}
          >
            <Text style={styles.clearText}>清除</Text>
          </Pressable>
        ) : null}
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="比如：2026-12-31"
        placeholderTextColor={colors.textMuted}
        keyboardType="numbers-and-punctuation"
        style={styles.textField}
      />
      <Text style={styles.hint}>填了会在取回日上午提醒你（只用手机本地通知）</Text>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginTop: 16,
    marginBottom: 10,
  },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  quickChip: {
    backgroundColor: colors.chipBackground,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: radius.chip,
    minHeight: 40,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipSelected: {
    borderColor: colors.primary,
  },
  quickChipText: { fontSize: 14, color: colors.text },
  quickChipTextSelected: { color: colors.primaryDeep, fontWeight: '600' },
  clearButton: {
    minHeight: 40,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: { fontSize: 14, color: colors.textSecondary },
  textField: {
    backgroundColor: colors.inputBackground,
    borderRadius: radius.input,
    minHeight: 48,
    paddingHorizontal: 18,
    fontSize: 15,
    color: colors.text,
  },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: 8 },
  pressed: { opacity: 0.75 },
});
