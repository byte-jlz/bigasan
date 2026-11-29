import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, Slot, usePathname } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { WebButton } from '@/components/console-ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

const TABS = [
  { href: '/console', label: 'Users' },
  { href: '/console/audit', label: 'Audit trail' },
] as const;

export default function ConsoleLayout() {
  const { user, signOut } = useAuth();
  const path = usePathname();

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F6F2' }}>
      <View style={{ backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <View style={{ width: '100%', maxWidth: 1280, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 14, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexGrow: 1 }}>
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="leaf" size={20} color="#FFFFFF" />
            </View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.ink }}>Bigasan</Text>
            <Text style={{ fontSize: 14, color: colors.muted }}>Developer console</Text>
          </View>
          <Text style={{ fontSize: 14, color: colors.subtle }}>
            Signed in as <Text style={{ fontWeight: '700' }}>@{user?.username}</Text> · Developer
          </Text>
          <Link href="/change-password" asChild>
            <Pressable accessibilityRole="link">
              <Text style={{ fontSize: 14, color: colors.green, fontWeight: '600' }}>Change password</Text>
            </Pressable>
          </Link>
          <WebButton title="Sign out" onPress={signOut} />
        </View>
        <View accessibilityRole="tablist" style={{ width: '100%', maxWidth: 1280, alignSelf: 'center', paddingHorizontal: 24, flexDirection: 'row', gap: 4, marginTop: 8 }}>
          {TABS.map((t) => {
            const on = t.href === '/console' ? path === '/console' : path.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href} asChild>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={{ paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 3, borderBottomColor: on ? colors.green : 'transparent' }}
                >
                  <Text style={{ fontSize: 14, fontWeight: on ? '700' : '600', color: on ? colors.ink : colors.muted }}>{t.label}</Text>
                </Pressable>
              </Link>
            );
          })}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 1280, alignSelf: 'center', padding: 24, paddingTop: 32, gap: 16 }}>
        <Slot />
      </ScrollView>
    </View>
  );
}
