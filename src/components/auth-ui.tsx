import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, isIOS } from '@/lib/theme';

const isWeb = Platform.OS === 'web';

/** Rice-grain logo mark */
export function Logo({ size = 80 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: isIOS || isWeb ? colors.green : colors.greenTonal,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name="leaf" size={size * 0.52} color={isIOS || isWeb ? '#FFFFFF' : colors.greenInk} />
    </View>
  );
}

/** Centered screen for sign in / setup / change password; a card on the web. */
export function AuthScreen({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={isIOS ? 'padding' : undefined} style={{ flex: 1, backgroundColor: isWeb ? '#F4F6F2' : colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
      >
        <View style={[s.inner, isWeb && s.webCard]}>
          <View style={{ alignItems: isIOS || isWeb ? 'center' : 'flex-start', gap: 12, marginBottom: 8 }}>
            <Logo size={isWeb ? 56 : 72} />
            <Text style={[s.title, !isIOS && !isWeb && { fontWeight: '500' }]}>{title}</Text>
            {subtitle ? <Text style={[s.subtitle, { textAlign: isIOS || isWeb ? 'center' : 'left' }]}>{subtitle}</Text> : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Text field with optional show/hide for passwords */
export function AuthField({ label, secret, ...props }: TextInputProps & { label: string; secret?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <View style={s.field}>
      <View style={{ flex: 1 }}>
        <Text style={s.fieldLabel}>{label}</Text>
        <TextInput
          placeholderTextColor="#8A928E"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={secret && !show}
          style={s.fieldInput}
          {...props}
        />
      </View>
      {secret ? (
        <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} style={{ padding: 10 }}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <View accessibilityRole="alert" style={s.error}>
      <Ionicons name="alert-circle" size={18} color={colors.red} />
      <Text style={{ flex: 1, color: colors.red, fontSize: 14 }}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  inner: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 14 },
  webCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 28 },
  title: { fontSize: isWeb ? 24 : 32, fontWeight: '800', color: colors.ink },
  subtitle: { fontSize: 15, color: colors.muted, lineHeight: 21 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isIOS || isWeb ? colors.card : 'transparent',
    borderWidth: 1,
    borderColor: isIOS || isWeb ? colors.line : '#727B75',
    borderRadius: isIOS ? 14 : isWeb ? 10 : 6,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 6,
  },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  fieldInput: { fontSize: 17, color: colors.ink, paddingVertical: 4 },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.redSoft, borderRadius: 10, padding: 10 },
});
