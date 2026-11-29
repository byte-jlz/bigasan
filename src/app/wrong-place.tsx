import { Text } from 'react-native';
import { AuthScreen } from '@/components/auth-ui';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

/** An Owner signed in on the web console, or a Developer signed in on the phone app. */
export default function WrongPlace() {
  const { user, signOut } = useAuth();
  const dev = user?.role === 'developer';
  return (
    <AuthScreen
      title={dev ? 'Use the web console' : 'Use the phone app'}
      subtitle={
        dev
          ? 'Developer accounts manage users from the Bigasan web console in a browser. The store app is for owners.'
          : 'Owner accounts use the Bigasan app on your phone. This website is only for developers.'
      }
    >
      <Text style={{ fontSize: 14, color: colors.muted, textAlign: 'center' }}>Signed in as @{user?.username}</Text>
      <Button title="Sign out" onPress={signOut} />
    </AuthScreen>
  );
}
