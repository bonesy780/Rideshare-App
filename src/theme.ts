// Colours for the app's night-drive look. Provider colours hint at each
// company without copying their branding.
export const colors = {
  night: '#16213e',
  nightDeep: '#0f172e',
  dusk: '#2a3a68',
  road: '#2b2f3a',
  laneMark: '#ffd23f',
  page: '#fff8ec',
  card: '#ffffff',
  ink: '#1c1c28',
  muted: '#5f6473',
  line: '#ece4d4',
  taxi: '#ffc72c',
  uber: '#1c1c28',
  lyft: '#e0218a',
  cheapest: '#1a9f57',
  link: '#2160c4',
  windowLight: '#ffe08a',
};

export const providerColors = {
  uber: colors.uber,
  lyft: colors.lyft,
  taxi: colors.taxi,
} as const;
