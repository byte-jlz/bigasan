import { useState } from 'react';
import { Text } from 'react-native';
import { AuthField, AuthScreen, ErrorText } from '@/components/auth-ui';
import { Button } from '@/components/ui';
import { PLACE_ROLE, useAuth } from '@/lib/auth';
import { usingSupabase } from '@/lib/backend';
import { colors } from '@/lib/theme';

/** Shown once, when no account exists yet on this device/browser. */
export default function Setup() {
  const { setup } = useAuth();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const owner = PLACE_ROLE === 'owner';

  const submit = async () => {
    if (!name.trim()) return setError('Enter your name.');
    if (password !== confirm) return setError('The two passwords don’t match.');
    setBusy(true);
    setError(await setup({ name, username, password }));
    setBusy(false);
  };

  return (
    <AuthScreen
      title={owner ? 'Welcome to Bigasan' : 'Set up the developer console'}
      subtitle={owner ? 'Create the owner account for this store.' : 'Create the first developer account. It will manage users.'}
    >
      <AuthField label="Your name" value={name} onChangeText={setName} autoCapitalize="words" placeholder={owner ? 'e.g. Aling Nena' : 'e.g. Julz'} />
      <AuthField label="Username" value={username} onChangeText={setUsername} placeholder="letters and numbers, no spaces" autoComplete="username" />
      <AuthField label="Password (at least 8 characters)" secret value={password} onChangeText={setPassword} autoComplete="new-password" textContentType="newPassword" />
      <AuthField label="Type the password again" secret value={confirm} onChangeText={setConfirm} autoComplete="new-password" onSubmitEditing={submit} />
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? 'Creating…' : owner ? 'Create owner account' : 'Create developer account'} onPress={submit} disabled={busy} />
      <Text style={{ fontSize: 13, color: colors.muted, textAlign: 'center' }}>
        {usingSupabase
          ? 'Your account is saved in the Bigasan database, so it works on the phone app and the web console.'
          : `Accounts are saved on this ${owner ? 'phone' : 'browser'} only (no database connected).`}
      </Text>
    </AuthScreen>
  );
}
