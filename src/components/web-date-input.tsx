import { createElement } from 'react';
import { colors } from '@/lib/theme';

/**
 * Browser date/time picker for the web app (uses the phone's own picker in Safari/Chrome).
 * Only rendered on the web; phones use @react-native-community/datetimepicker.
 */
export function WebDateInput({
  type,
  value,
  min,
  onChange,
  label,
}: {
  type: 'date' | 'time';
  value: string; // 'YYYY-MM-DD' or 'HH:MM'
  min?: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return createElement('input', {
    type,
    value,
    min,
    'aria-label': label,
    onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
    style: {
      width: '100%',
      boxSizing: 'border-box',
      height: 52,
      padding: '0 14px',
      fontSize: 17,
      fontFamily: 'inherit',
      color: colors.ink,
      background: colors.card,
      border: `1px solid ${colors.line}`,
      borderRadius: 14,
    },
  });
}

export const toDateValue = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toTimeValue = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
