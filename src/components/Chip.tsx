import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { radius, type ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: (label: string) => void;
  /** solid = 一级类目（选中为实心莓果粉）；soft = 二级类目（选中为浅粉+粉边） */
  variant?: 'solid' | 'soft';
}

/** 胶囊 chip：Pressable（不用 TouchableOpacity），触控高度 ≥44px */
export const Chip = memo(function Chip({
  label,
  selected,
  onPress,
  variant = 'solid',
}: ChipProps) {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => onPress(label)}
      style={({ pressed }) => [
        styles.base,
        variant === 'solid' ? styles.solidBase : styles.softBase,
        selected
          ? variant === 'solid'
            ? styles.solidSelected
            : styles.softSelected
          : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text
        style={[
          styles.label,
          selected
            ? variant === 'solid'
              ? styles.labelSelectedSolid
              : styles.labelSelectedSoft
            : styles.labelDefault,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
});

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  base: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  solidBase: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  softBase: {
    backgroundColor: colors.chipBackground,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  solidSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  softSelected: {
    backgroundColor: colors.chipBackground,
    borderColor: colors.primary,
  },
  pressed: { opacity: 0.75 },
  label: { fontSize: 15 },
  labelDefault: { color: colors.text },
  labelSelectedSolid: { color: '#FFFFFF', fontWeight: '600' },
  labelSelectedSoft: { color: colors.primaryDeep, fontWeight: '600' },
});
