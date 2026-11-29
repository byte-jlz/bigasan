import { Alert, AlertButton, Platform } from 'react-native';

/**
 * Same as Alert.alert, but also works in the web app (where Alert.alert does nothing).
 * On the web: one button → a simple message; a Cancel + action pair → a confirm box.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  const text = message ? `${title}\n\n${message}` : title;
  const action = buttons?.find((b) => b.style !== 'cancel');
  const hasCancel = buttons?.some((b) => b.style === 'cancel');
  if (typeof window === 'undefined') return;
  if (action && hasCancel) {
    if (window.confirm(text)) action.onPress?.();
    else buttons?.find((b) => b.style === 'cancel')?.onPress?.();
    return;
  }
  window.alert(text);
  action?.onPress?.();
}
