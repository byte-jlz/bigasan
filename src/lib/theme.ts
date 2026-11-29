import { Platform } from 'react-native';

export const colors = {
  green: '#1F6B4F',
  greenDark: '#164D39',
  greenSoft: '#E3F0E8',
  greenTonal: '#CFE6D7',
  greenInk: '#0E3426',
  orange: '#9A3412',
  orangeDark: '#7C2D12',
  orangeSoft: '#FCEBDD',
  red: '#B42318',
  redSoft: '#FDE7E4',
  paid: '#166534',
  ink: '#17201C',
  muted: '#5B6460',
  subtle: '#3F4743',
  line: '#E1E5DF',
  lineSoft: '#EEF0EC',
  bg: Platform.OS === 'ios' ? '#F6F7F4' : '#F7F9F5',
  card: '#FFFFFF',
  chip: '#E3E7E1',
};

/** Corner radius differs a little per platform so each feels native. */
export const radius = {
  card: Platform.OS === 'ios' ? 18 : 24,
  button: Platform.OS === 'ios' ? 14 : 24,
  field: Platform.OS === 'ios' ? 14 : 6,
};

export const isIOS = Platform.OS === 'ios';
