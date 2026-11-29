import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';
import { showAlert } from '@/lib/dialog';
import { AuthField, AuthScreen, ErrorText } from '@/components/auth-ui';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth';

export default function ChangePassword() {
  const { user, changePassword, signOut } = useAuth();
  const forced = !!user?.mustChangePassword;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (next !== confirm) return setError('The new passwords don’t match.');
    setBusy(true);
    const err = await changePassword(current, next);
    setBusy(false);
    if (err) return setError(err);
    // After a forced change, go to the right home for this account (store app, console, or "wrong place")
    if (forced) return router.replace('/');
    {
      if (Platform.OS !== 'web') showAlert('Password changed', 'Use your new password next time you sign in.');
      if (router.canGoBack()) router.back();
    }
  };

  return (
    <AuthScreen
      title={forced ? 'Set your own password' : 'Change password'}
      subtitle={forced ? `Hi ${user?.name ?? ''}! You signed in with a temporary password. Choose a new one to continue.` : undefined}
    >
      <AuthField label={forced ? 'Temporary password' : 'Current password'} secret value={current} onChangeText={setCurrent} autoComplete="current-password" />
      <AuthField label="New password (at least 8 characters)" secret value={next} onChangeText={setNext} autoComplete="new-password" textContentType="newPassword" />
      <AuthField label="Type the new password again" secret value={confirm} onChangeText={setConfirm} autoComplete="new-password" onSubmitEditing={submit} />
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? 'Saving…' : 'Save new password'} onPress={submit} disabled={busy} />
      {forced ? <Button title="Sign out" kind="text" onPress={signOut} /> : null}
    </AuthScreen>
  );
}
