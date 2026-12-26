import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { radius, type ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';

interface AddCategoryProps {
  /** 输入框提示，如「新类目名，如：配饰」 */
  placeholder: string;
  /** 保存新分类，成功返回分类名，已存在/不合法返回 null */
  onAdd: (name: string) => Promise<string | null>;
  /** 添加成功后选中它 */
  onAdded: (name: string) => void;
}

/**
 * 「＋ 添加分类」入口：点开变输入框，填好保存即出现在类目里，
 * 只存本机。添加单品、批量建档、衣橱筛选共用。
 */
export function AddCategory({ placeholder, onAdd, onAdded }: AddCategoryProps) {
  const colors = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = useCallback(async () => {
    const name = text.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      const added = await onAdd(name);
      if (!added) {
        Alert.alert('没加上', '这个分类已经有了，或者名字太长（最多 12 个字）。');
        return;
      }
      setText('');
      setEditing(false);
      onAdded(added);
    } catch {
      Alert.alert('没加上', '分类没能存到本机，再试一次吧。');
    } finally {
      setBusy(false);
    }
  }, [text, busy, onAdd, onAdded]);

  if (!editing) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="添加分类"
        onPress={() => setEditing(true)}
        style={({ pressed }) => [styles.addChip, pressed ? styles.pressed : null]}
      >
        <Ionicons name="add" size={16} color={colors.primaryDeep} />
        <Text style={styles.addChipText}>添加分类</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.editRow}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        maxLength={12}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => void submit()}
        style={styles.saveButton}
      >
        <Text style={styles.saveText}>{busy ? '保存中…' : '保存'}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="取消添加分类"
        onPress={() => {
          setText('');
          setEditing(false);
        }}
        style={styles.cancelButton}
      >
        <Ionicons name="close" size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    addChip: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: radius.chip,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      marginRight: 10,
    },
    addChipText: { fontSize: 15, fontWeight: '600', color: colors.primaryDeep },
    pressed: { opacity: 0.75 },
    editRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      width: '100%',
      marginTop: 4,
    },
    input: {
      flex: 1,
      minHeight: 44,
      backgroundColor: colors.inputBackground,
      borderRadius: radius.input,
      paddingHorizontal: 16,
      fontSize: 15,
      color: colors.text,
    },
    saveButton: {
      minHeight: 44,
      paddingHorizontal: 18,
      borderRadius: radius.input,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
    cancelButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
