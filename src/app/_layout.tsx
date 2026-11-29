import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Platform, View } from 'react-native';
import { AuthProvider, useAuth } from '@/lib/auth';
import { StoreProvider } from '@/lib/store';
import { colors } from '@/lib/theme';
import '@/lib/notify';

function RootStack() {
  const { ready, user, needsSetup } = useAuth();

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }

  const signedIn = !!user;
  const mustChange = !!user?.mustChangePassword;
  const ok = signedIn && !mustChange;
  const web = Platform.OS === 'web';
  // Owners: phone app, or the web app (for iPhones). Developers: web console only.
  const isOwnerApp = ok && user!.role === 'owner';
  const isDevConsole = ok && user!.role === 'developer' && web;
  const wrongPlace = ok && user!.role === 'developer' && !web;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.green,
        headerTitleStyle: { color: colors.ink },
        contentStyle: { backgroundColor: colors.bg },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
      }}
    >
      {/* Order matters: when a screen is locked, the app goes to the first one that's open. */}
      <Stack.Protected guard={needsSetup}>
        <Stack.Screen name="setup" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!needsSetup && !signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>

      {/* Owner: the store app (phone app, or web app on iPhone) */}
      <Stack.Protected guard={isOwnerApp}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
        <Stack.Screen name="customer/[id]" options={{ title: '' }} />
        <Stack.Screen name="payment/[id]" options={{ presentation: 'modal', title: 'Record payment' }} />
        <Stack.Screen name="reminder/[id]" options={{ presentation: 'modal', title: 'Set reminder' }} />
        <Stack.Screen name="old-utang/[id]" options={{ presentation: 'modal', title: 'Add utang' }} />
        <Stack.Screen name="restock" options={{ presentation: 'modal', title: 'Add stock' }} />
        <Stack.Screen name="rice/[id]" options={{ presentation: 'modal', title: 'Rice variety' }} />
        <Stack.Screen name="account" options={{ title: Platform.OS === 'ios' ? '' : 'Account' }} />
      </Stack.Protected>

      {/* Developer: users + audit trail (web console) */}
      <Stack.Protected guard={isDevConsole}>
        <Stack.Screen name="console" options={{ headerShown: false, title: 'Bigasan developer console' }} />
      </Stack.Protected>

      <Stack.Protected guard={wrongPlace}>
        <Stack.Screen name="wrong-place" options={{ headerShown: false }} />
      </Stack.Protected>

      {/* Forced after a reset/new account; also reachable from Account */}
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="change-password" options={{ title: 'Change password', headerShown: !mustChange }} />
      </Stack.Protected>
    </Stack>
  );
}

/** Shop records load fresh for each signed-in Owner; nobody else gets them. */
function StoreGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const owner = !!user && user.role === 'owner' && !user.mustChangePassword;
  return (
    <StoreProvider key={owner ? user!.id : 'signed-out'} enabled={owner}>
      {children}
    </StoreProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StoreGate>
        <StatusBar style="dark" />
        <RootStack />
      </StoreGate>
    </AuthProvider>
  );
}
