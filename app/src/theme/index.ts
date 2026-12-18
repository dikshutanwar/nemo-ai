// Nemo design tokens. Warm cream canvas + Nemo's mint-teal, with gold and blush
// accents taken from the character art. Light theme only: financial data reads
// most trustworthy on a calm, bright surface.

export const colors = {
  bg: '#FBF6F1',
  surface: '#FFFFFF',
  surfaceAlt: '#F4EEE7',
  border: '#ECE4DB',

  ink: '#14201E',
  inkSoft: '#4A5856',
  inkMuted: '#8A9593',

  teal: '#2FCDB2',
  tealDeep: '#159C86',
  tealDark: '#0E5E52',
  tealSoft: '#DDF7F1',

  gold: '#F5C23E',
  goldSoft: '#FFF3D1',
  blush: '#F59C9C',
  blushSoft: '#FDE6E4',

  success: '#1FA97A',
  danger: '#E2554F',
  dangerSoft: '#FDE8E6',
  warning: '#E89B1C',

  white: '#FFFFFF',
} as const;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const shadow = {
  card: {
    shadowColor: '#3B2A1A',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  button: {
    shadowColor: colors.tealDeep,
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
} as const;

export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  h1: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  h2: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  h3: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.6 },
} as const;

export type TypeVariant = keyof typeof type;
