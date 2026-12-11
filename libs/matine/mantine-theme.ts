import { createTheme } from '@mantine/core'
import {
  PRIMARY_COLOR_PALETTE,
  SECONDARY_COLOR_PALETTE,
  TERTIARY_COLOR_PALETTE,
  colorVariations
} from '../../shared/constants/colors'

// Neutros do tema escuro iguais ao web (neutral do Tailwind), do texto claro ao fundo.
const DARK_SCALE = [
  '#e5e5e5',
  '#d4d4d4',
  '#a3a3a3',
  '#737373',
  '#525252',
  '#404040',
  '#262626',
  '#171717',
  '#0a0a0a',
  '#050505',
]

export const mantineTheme = createTheme({
  primaryColor: 'primary',
  primaryShade: 5,
  colors: {
    primary: Object.values(PRIMARY_COLOR_PALETTE) as any,
    secondary: Object.values(SECONDARY_COLOR_PALETTE) as any,
    tertiary: Object.values(TERTIARY_COLOR_PALETTE) as any,
    red: Object.values(colorVariations('#dc2626')) as any,
    dark: DARK_SCALE as any,
  },
  fontFamily: 'var(--font-sans), system-ui, sans-serif',
  fontFamilyMonospace: 'var(--font-mono), ui-monospace, monospace',
  headings: {
    fontFamily: 'var(--font-sans), system-ui, sans-serif',
    fontWeight: '600',
  },
  radius: {
    xs: '0px',
    sm: '0px',
    md: '0px',
    lg: '0px',
    xl: '0px',
  },
  defaultRadius: 'sm',
  cursorType: 'pointer',
  components: {
    Modal: {
      defaultProps: {
        overlayProps: { backgroundOpacity: 0.4 },
      },
      classNames: {
        header: 'border-b border-gray-200 dark:border-neutral-800 mb-5',
        title: 'text-lg! font-semibold! grow text-gray-900 dark:text-gray-100',
      },
    },
    Button: {
      classNames: {
        root: 'font-medium! transition-colors! duration-150!',
      },
    },
    Tooltip: {
      defaultProps: { openDelay: 250 },
    },
    Badge: {
      defaultProps: { variant: 'light' },
      classNames: {
        root: 'normal-case! font-medium!',
      },
    },
    Popover: {
      defaultProps: { shadow: 'md' },
    },
  },
})
