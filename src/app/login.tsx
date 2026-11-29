import { useState } from 'react';
import { Platform, Text } from 'react-native';
import { AuthField, AuthScreen, ErrorText } from '@/components/auth-ui';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

export default function Login() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const web = Platform.OS === 'web';

  const submit = async () => {
    if (!username.trim() || !password) return setError('Enter your username and password.');
    setBusy(true);
    setError(await signIn(username, password));
    setBusy(false);
  };

  return (
    <AuthScreen title="Bigasan" subtitle={web ? 'Sign in to your store or the developer console' : 'Sign in to your store'}>
      <AuthField label="Username" value={username} onChangeText={setUsername} autoComplete="username" textContentType="username" returnKeyType="next" />
      <AuthField
        label="Password"
        secret
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? 'Signing in…' : 'Sign in'} onPress={submit} disabled={busy} />
      <Text style={{ fontSize: 14, color: colors.muted, textAlign: 'center' }}>
        Forgot your password? Ask your developer to reset it.
      </Text>
    </AuthScreen>
  );
}
