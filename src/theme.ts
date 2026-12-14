// Colours for the app's neon night-drive look. Provider colours hint at each
// company without copying their branding.
export const colors = {
  night: '#0b1027',
  nightMid: '#141c3f',
  dusk: '#2a2f7a',
  glass: 'rgba(22, 30, 66, 0.88)',
  glassBorder: 'rgba(140, 160, 255, 0.22)',
  field: '#0e1533',
  fieldBorder: '#34407a',
  road: '#1d2138',
  laneMark: '#ffd23f',
  text: '#ffffff',
  muted: '#a9b3d9',
  faint: '#6f7aa8',
  taxi: '#ffc72c',
  uber: '#f2f4ff',
  lyft: '#ff3fa4',
  cyan: '#38e1ff',
  cheapest: '#3ddc84',
  danger: '#ff7b7b',
  windowLight: '#ffe08a',
  ink: '#10132a',
  // Kept for the light-on-dark text inside yellow buttons.
  onTaxi: '#1a1400',
};

export const providerColors = {
  uber: colors.uber,
  lyft: colors.lyft,
  taxi: colors.taxi,
} as const;

/** Text colour that reads on a provider-coloured button. */
export const onProviderColors = {
  uber: colors.ink,
  lyft: '#ffffff',
  taxi: colors.onTaxi,
} as const;
