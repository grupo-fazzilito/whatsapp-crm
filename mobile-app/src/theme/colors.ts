/**
 * Whasalia palette — the web dashboard's emerald theme
 * (../src/app/globals.css, oklch converted to hex).
 */
export const palette = {
  dark: {
    background: '#04090a',
    surface: '#0e1414',
    surfaceAlt: '#161d1e',
    elevated: '#091010',
    text: '#fafafa',
    textMuted: '#899191',
    border: '#252c2c',
    primary: '#00a267',
    primaryPressed: '#00b47b',
    onPrimary: '#06100b',
    primarySoft: 'rgba(0, 162, 103, 0.14)',
    primarySoftStrong: 'rgba(0, 162, 103, 0.24)',
    danger: '#f04438',
    dangerSoft: 'rgba(240, 68, 56, 0.14)',
    warning: '#f5a524',
    warningSoft: 'rgba(245, 165, 36, 0.14)',
    bubbleIn: '#161d1e',
    bubbleOut: '#0b4a35',
    bubbleOutText: '#eafff6',
    bubbleBot: '#1a2330',
  },
  light: {
    background: '#f9fafc',
    surface: '#ffffff',
    surfaceAlt: '#eceff2',
    elevated: '#ffffff',
    text: '#0f1216',
    textMuted: '#5a5e63',
    border: '#dfe1e5',
    primary: '#00784f',
    primaryPressed: '#006743',
    onPrimary: '#ffffff',
    primarySoft: 'rgba(0, 120, 79, 0.10)',
    primarySoftStrong: 'rgba(0, 120, 79, 0.18)',
    danger: '#d92d20',
    dangerSoft: 'rgba(217, 45, 32, 0.10)',
    warning: '#b54708',
    warningSoft: 'rgba(181, 71, 8, 0.10)',
    bubbleIn: '#ffffff',
    bubbleOut: '#d9f7ea',
    bubbleOutText: '#0f1216',
    bubbleBot: '#e8eefc',
  },
} as const;

export type Palette = { [K in keyof typeof palette.dark]: string };

/** Brand colors that do not change with the mode. */
export const brand = {
  emerald: '#10b981',
  emeraldDark: '#059669',
  slate: '#0f172a',
} as const;
