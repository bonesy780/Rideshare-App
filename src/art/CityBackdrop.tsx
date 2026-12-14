import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { colors } from '../theme';

// The page behind everything: a night-time city map with glowing streets and
// a route winding down it, so the theme runs the full length of the page.
export function CityBackdrop() {
  const { width, height } = useWindowDimensions();
  const grid = 56;
  const cols = Math.ceil(width / grid) + 1;
  const rows = Math.ceil(height / grid) + 1;
  // A route that zig-zags down the screen like a trip on a map.
  const route = `M ${width * 0.85} -20 C ${width * 0.95} ${height * 0.15}, ${width * 0.1} ${height * 0.2}, ${width * 0.2} ${height * 0.42} S ${width * 0.95} ${height * 0.62}, ${width * 0.75} ${height * 0.8} S ${width * 0.15} ${height * 0.95}, ${width * 0.1} ${height + 20}`;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.night} />
            <Stop offset="0.5" stopColor={colors.nightMid} />
            <Stop offset="1" stopColor="#1a1240" />
          </LinearGradient>
          <RadialGradient id="bloomPink" cx="0.9" cy="0.35" r="0.6">
            <Stop offset="0" stopColor={colors.lyft} stopOpacity="0.22" />
            <Stop offset="1" stopColor={colors.lyft} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bloomCyan" cx="0.05" cy="0.75" r="0.6">
            <Stop offset="0" stopColor={colors.cyan} stopOpacity="0.16" />
            <Stop offset="1" stopColor={colors.cyan} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#bg)" />
        <Rect width={width} height={height} fill="url(#bloomPink)" />
        <Rect width={width} height={height} fill="url(#bloomCyan)" />
        {/* Street grid, tilted a little like a real city map */}
        <G opacity={0.16} transform={`rotate(-8 ${width / 2} ${height / 2})`}>
          {Array.from({ length: cols + 6 }, (_, i) => (
            <Line
              key={`v${i}`}
              x1={(i - 3) * grid}
              y1={-grid * 2}
              x2={(i - 3) * grid}
              y2={height + grid * 2}
              stroke="#8fa2ff"
              strokeWidth={i % 4 === 0 ? 2 : 0.8}
            />
          ))}
          {Array.from({ length: rows + 6 }, (_, i) => (
            <Line
              key={`h${i}`}
              x1={-grid * 2}
              y1={(i - 3) * grid}
              x2={width + grid * 2}
              y2={(i - 3) * grid}
              stroke="#8fa2ff"
              strokeWidth={i % 4 === 0 ? 2 : 0.8}
            />
          ))}
        </G>
        {/* Glowing route */}
        <Path d={route} stroke={colors.lyft} strokeOpacity={0.18} strokeWidth={22} fill="none" />
        <Path d={route} stroke={colors.lyft} strokeOpacity={0.55} strokeWidth={4} fill="none" />
        <Path
          d={route}
          stroke={colors.laneMark}
          strokeOpacity={0.5}
          strokeWidth={2}
          strokeDasharray="10 12"
          fill="none"
        />
        {[
          [0.2, 0.42],
          [0.75, 0.8],
        ].map(([x, y]) => (
          <G key={`${x}-${y}`}>
            <Circle cx={width * x} cy={height * y} r={14} fill={colors.cyan} opacity={0.15} />
            <Circle cx={width * x} cy={height * y} r={5} fill={colors.cyan} opacity={0.7} />
          </G>
        ))}
      </Svg>
    </View>
  );
}
