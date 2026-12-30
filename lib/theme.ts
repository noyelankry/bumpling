export const colors = {
  primary: '#E8927C',
  primaryDark: '#DD7C63',
  primaryLight: '#F3B7A4',
  background: '#FDFBF8',
  card: '#FFFFFF',
  textPrimary: '#2B2420',
  textSecondary: '#8C8078',
  textOnPrimary: '#FFFFFF',
  textMuted: '#756A62',
  accentText: '#9A5230',

  peach: '#F8E3D4',
  peachDeep: '#F2CDB4',
  sage: '#E4ECE1',
  sageDeep: '#9BBB9C',
  lavender: '#EAE3F5',
  lavenderDeep: '#B6A2D9',
  cream: '#F3EAD8',
  creamDeep: '#D8B978',

  moodOkay: '#CDA23A',

  border: '#EFE4D8',

  urgent: '#D9634A',
  urgentBg: '#FBE7E1',
  neutralChip: '#EDE8E1',
  neutralChipDeep: '#9C948A',
  scheduledDot: '#3E5C3A',
}

export const radius = { sm: 10, md: 16, lg: 20, xl: 26, pill: 999 }
export const spacing = { xs: 8, sm: 12, md: 28, lg: 36 }

// Body: DM Sans. Headline (week/day hero numbers, appointment titles): Poppins
// SemiBold. Both bundled via @expo-google-fonts so they render identically on
// every device rather than depending on the OS/browser having a match.
//
// Neither has Hebrew glyphs. On web a font stack falls back to Noto Sans Hebrew;
// native can't stack fonts, so components/Text.tsx gives Hebrew headlines the
// system font (SF Hebrew on iPhone).
import { Platform } from 'react-native'

const stack = (base: string, hebrew: string) => (Platform.OS === 'web' ? `${base}, ${hebrew}` : base)

export const fonts = {
  sans:         stack('DMSans_400Regular', 'NotoSansHebrew_400Regular'),
  headline:     stack('Poppins_600SemiBold', 'NotoSansHebrew_600SemiBold'),
  headlineBold: stack('Poppins_600SemiBold', 'NotoSansHebrew_700Bold'),
}
