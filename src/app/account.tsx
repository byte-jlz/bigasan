import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { Avatar, Card } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { shortDate } from '@/lib/format';
import { colors, isIOS, radius } from '@/lib/theme';

export default function Account() {
  const { user, signOut } = useAuth();
  if (!user) return null;

  const confirmSignOut = () =>
    showAlert('Sign out?', 'Your store records stay saved in your account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: isIOS ? 20 : 16, gap: 16 }}>
      {isIOS ? <Text style={s.title}>Account</Text> : null}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={user.name} size={56} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>{user.name}</Text>
          <Text style={{ fontSize: 14, color: colors.muted }}>@{user.username}</Text>
        </View>
        <View style={[s.badge, { backgroundColor: isIOS ? colors.greenSoft : colors.greenTonal }]}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: isIOS ? colors.greenDark : colors.greenInk }}>{isIOS ? 'OWNER' : 'Owner'}</Text>
        </View>
      </Card>
      <Text style={{ fontSize: 14, color: colors.muted, paddingHorizontal: 4 }}>
        As the owner you can sell, manage utang, change prices and stock, and see every record.
      </Text>

      <Card style={{ padding: 0, backgroundColor: isIOS ? colors.card : 'transparent' }}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/change-password')} style={[s.row, isIOS && s.divider]}>
          <Ionicons name="lock-closed-outline" size={22} color={isIOS ? colors.green : colors.subtle} />
          <Text style={s.rowText}>Change password</Text>
          {isIOS ? <Ionicons name="chevron-forward" size={16} color="#9AA29D" /> : null}
        </Pressable>
        <View style={s.row}>
          <Ionicons name="phone-portrait-outline" size={22} color={isIOS ? colors.green : colors.subtle} />
          <Text style={s.rowText}>Last signed in</Text>
          <Text style={{ fontSize: 14, color: colors.muted }}>{user.lastSignInAt ? shortDate(new Date(user.lastSignInAt)) : '—'}</Text>
        </View>
      </Card>

      <Pressable accessibilityRole="button" onPress={confirmSignOut} style={[s.signOut, { borderRadius: radius.button }]}>
        <Text style={{ fontSize: isIOS ? 17 : 15, fontWeight: '600', color: colors.red }}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 34, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: isIOS ? 16 : 8, minHeight: 54 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  rowText: { flex: 1, fontSize: 16, color: colors.ink },
  signOut: {
    height: isIOS ? 50 : 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: isIOS ? colors.line : '#727B75',
    backgroundColor: isIOS ? colors.card : 'transparent',
  },
});
