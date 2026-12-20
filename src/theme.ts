import { Platform } from 'react-native';

export const colors = {
  background: '#F4F7FB',
  surface: '#FFFFFF',
  text: '#102A43',
  muted: '#486581',
  primary: '#0B5FFF',
  primaryDark: '#084CBB',
  border: '#BCCCDC',
  danger: '#B42318',
  dangerBackground: '#FEF3F2',
  success: '#067647',
  successBackground: '#ECFDF3',
  warningBackground: '#FFFAEB',
  warningText: '#854A0E',
  white: '#FFFFFF',
  overlay: 'rgba(16, 42, 67, 0.65)',
} as const;

/** Ein Systemfont für Felder, Buttons und Beschriftungen auf beiden Plattformen. */
export const appFontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});

export const minimumButtonHeight = 52;
