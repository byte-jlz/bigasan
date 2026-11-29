import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle, StyleProp } from 'react-native';
import { colors } from '@/lib/theme';

/** Small building blocks for the web developer console (desktop-style). */

export function Panel({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[c.panel, style]}>{children}</View>;
}

export function WebButton({
  title,
  onPress,
  tone = 'plain',
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  tone?: 'primary' | 'plain' | 'danger' | 'good';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = tone === 'primary';
  const color = primary ? '#FFFFFF' : tone === 'danger' ? colors.red : tone === 'good' ? colors.paid : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        c.btn,
        primary ? { backgroundColor: colors.green, borderColor: colors.green } : { backgroundColor: hovered ? '#F4F6F2' : '#FFFFFF' },
        (pressed || disabled) && { opacity: disabled ? 0.5 : 0.85 },
        style,
      ]}
    >
      <Text style={{ color, fontSize: 13, fontWeight: primary ? '700' : '600' }}>{title}</Text>
    </Pressable>
  );
}

export function WebField({ label, help, ...props }: TextInputProps & { label: string; help?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={c.label}>{label}</Text>
      <TextInput placeholderTextColor="#8A928E" autoCapitalize="none" autoCorrect={false} style={c.input} {...props} />
      {help ? <Text style={{ fontSize: 12, color: colors.muted }}>{help}</Text> : null}
    </View>
  );
}

export function Pill({ label, tone }: { label: string; tone: 'green' | 'red' | 'blue' | 'orange' | 'gray' }) {
  const t = {
    green: { fg: colors.paid, bg: colors.greenSoft },
    red: { fg: colors.red, bg: colors.redSoft },
    blue: { fg: '#23415F', bg: '#E4ECF6' },
    orange: { fg: colors.orange, bg: colors.orangeSoft },
    gray: { fg: colors.muted, bg: colors.lineSoft },
  }[tone];
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: t.bg, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 }}>
      <Text style={{ color: t.fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Segment<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={c.segment} accessibilityRole="radiogroup">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[c.segItem, i > 0 && { borderLeftWidth: 1, borderLeftColor: '#D5D9D2' }, on && { backgroundColor: colors.greenSoft }]}
          >
            <Text style={{ fontSize: 13, fontWeight: on ? '700' : '500', color: on ? colors.greenDark : colors.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Notice({ tone, children, onClose }: { tone: 'good' | 'bad' | 'info'; children: React.ReactNode; onClose?: () => void }) {
  const t = {
    good: { bg: colors.greenSoft, border: '#B7D9C3', fg: colors.greenInk },
    bad: { bg: colors.redSoft, border: '#F3C9C3', fg: colors.red },
    info: { bg: '#EEF3FA', border: '#CFDCEC', fg: '#23415F' },
  }[tone];
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: t.bg, borderWidth: 1, borderColor: t.border, borderRadius: 12, padding: 12 }}>
      <Text style={{ flex: 1, color: t.fg, fontSize: 14 }}>{children}</Text>
      {onClose ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose} style={{ padding: 4 }}>
          <Text style={{ color: t.fg, fontSize: 16, fontWeight: '700' }}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const c = StyleSheet.create({
  panel: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.line, borderRadius: 16 },
  btn: { height: 36, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: '#D5D9D2', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: colors.subtle },
  input: { height: 40, borderWidth: 1, borderColor: '#D5D9D2', borderRadius: 10, paddingHorizontal: 12, fontSize: 15, color: colors.ink, backgroundColor: '#FFFFFF' },
  segment: { flexDirection: 'row', borderWidth: 1, borderColor: '#D5D9D2', borderRadius: 10, overflow: 'hidden', backgroundColor: '#FFFFFF', alignSelf: 'flex-start' },
  segItem: { height: 38, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  th: { fontSize: 12, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  h1: { fontSize: 28, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 15, color: colors.muted },
});
