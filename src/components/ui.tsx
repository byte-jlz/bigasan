import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { colors, isIOS, radius } from '@/lib/theme';
import { initials } from '@/lib/format';

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.sectionLabel}>{isIOS ? children.toUpperCase() : children}</Text>;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'soft' | 'outline' | 'text';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, kind = 'primary', icon, disabled, style }: ButtonProps) {
  const bg =
    kind === 'primary' ? colors.green : kind === 'soft' ? colors.greenSoft : 'transparent';
  const fg = kind === 'primary' ? '#FFFFFF' : colors.greenDark;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        kind === 'outline' && styles.buttonOutline,
        kind === 'text' && { height: 44, paddingHorizontal: 12 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

/** iOS-style segmented control on iPhone, Material segmented buttons on Android. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  activeColor,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  activeColor?: string;
}) {
  if (isIOS) {
    return (
      <View style={styles.segIOS}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(o.value)}
              style={[styles.segIOSItem, on && styles.segIOSOn]}
            >
              <Text style={[styles.segText, on && { fontWeight: '700', color: activeColor ?? colors.ink }]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View style={styles.segAndroid}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[
              styles.segAndroidItem,
              i > 0 && { borderLeftWidth: 1, borderLeftColor: '#727B75' },
              on && { backgroundColor: colors.greenTonal },
            ]}
          >
            {on ? <Ionicons name="checkmark" size={16} color={colors.greenInk} /> : null}
            <Text style={[styles.segText, on && { fontWeight: '600', color: colors.greenInk }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
    >
      {on && !isIOS ? <Ionicons name="checkmark" size={16} color={colors.greenInk} /> : null}
      <Text style={[styles.chipText, on && { color: isIOS ? colors.greenDark : colors.greenInk, fontWeight: '700' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={[styles.field, style as StyleProp<ViewStyle>]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor="#8A928E" style={styles.fieldInput} {...props} />
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: isIOS ? colors.lineSoft : '#DCE8DF',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: size * 0.36, fontWeight: '700', color: isIOS ? colors.subtle : colors.greenDark }}>
        {initials(name)}
      </Text>
    </View>
  );
}

export function Tag({ label, tone }: { label: string; tone: 'cash' | 'utang' | 'late' }) {
  const map = {
    cash: { fg: colors.greenDark, bg: colors.greenSoft },
    utang: { fg: colors.orange, bg: colors.orangeSoft },
    late: { fg: colors.red, bg: colors.redSoft },
  }[tone];
  return (
    <View style={{ backgroundColor: map.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
      <Text style={{ color: map.fg, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Empty({ icon, title, body }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; body: string }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
      <Ionicons name={icon} size={40} color={colors.muted} />
      <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>{title}</Text>
      <Text style={{ fontSize: 15, color: colors.muted, textAlign: 'center' }}>{body}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: isIOS ? 1 : 0,
    borderColor: colors.line,
    padding: 16,
  },
  sectionLabel: {
    fontSize: isIOS ? 13 : 14,
    fontWeight: '600',
    color: isIOS ? colors.muted : colors.subtle,
    letterSpacing: isIOS ? 0.5 : 0,
    paddingLeft: 4,
    marginBottom: 8,
  },
  button: {
    height: isIOS ? 52 : 48,
    borderRadius: radius.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  buttonOutline: { borderWidth: 1, borderColor: '#727B75' },
  buttonText: { fontSize: isIOS ? 17 : 15, fontWeight: isIOS ? '700' : '600' },
  segIOS: { flexDirection: 'row', backgroundColor: colors.chip, borderRadius: 9, padding: 2 },
  segIOSItem: { flex: 1, height: 34, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  segIOSOn: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  segAndroid: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#727B75',
    borderRadius: 20,
    overflow: 'hidden',
    height: 40,
  },
  segAndroidItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 14, color: colors.ink, fontWeight: '500' },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: isIOS ? 18 : 8,
    borderWidth: 1,
    borderColor: isIOS ? '#DDE1DB' : '#C3CAC1',
    backgroundColor: isIOS ? '#FFFFFF' : 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipOn: isIOS
    ? { borderWidth: 2, borderColor: colors.green, backgroundColor: colors.greenSoft }
    : { borderColor: colors.greenTonal, backgroundColor: colors.greenTonal },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  field: {
    backgroundColor: isIOS ? colors.card : 'transparent',
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: isIOS ? colors.line : '#727B75',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  fieldInput: { fontSize: 17, color: colors.ink, paddingVertical: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: isIOS ? 14 : 4,
    minHeight: 56,
  },
  rowDivider: { borderBottomWidth: isIOS ? 1 : 0, borderBottomColor: colors.lineSoft },
  rowTitle: { fontSize: isIOS ? 15 : 16, fontWeight: isIOS ? '600' : '500', color: colors.ink },
  rowSub: { fontSize: isIOS ? 13 : 14, color: colors.muted },
  amount: { fontSize: 15, fontWeight: '700', color: colors.ink },
});
