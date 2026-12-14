import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text,
} from 'react-native-svg';

type Props = {
  color: string;
  /** Width in points; height follows the 200 x 80 drawing. */
  width?: number;
  /** Adds a roof sign and checker stripe, for a cab. */
  taxi?: boolean;
  /** Draws motion streaks behind the car. */
  speed?: boolean;
};

// A sleek side-on car. Original artwork, not any company's vehicle or logo.
export function Car({ color, width = 120, taxi = false, speed = false }: Props) {
  const id = `car-${color.replace(/[^a-z0-9]/gi, '')}-${taxi ? 't' : 'c'}`;
  return (
    <Svg width={width} height={(width * 80) / 200} viewBox="0 0 200 80">
      <Defs>
        <LinearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0.45" />
          <Stop offset="0.35" stopColor={color} stopOpacity="1" />
          <Stop offset="1" stopColor={color} stopOpacity="1" />
        </LinearGradient>
        <LinearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#bfe9ff" />
          <Stop offset="1" stopColor="#5d7cc4" />
        </LinearGradient>
        <LinearGradient id={`${id}-beam`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff6c8" stopOpacity="0.8" />
          <Stop offset="1" stopColor="#fff6c8" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <G>
        {speed && (
          <G stroke={color} strokeLinecap="round" opacity={0.7}>
            <Line x1="2" y1="34" x2="26" y2="34" strokeWidth="3" />
            <Line x1="8" y1="46" x2="30" y2="46" strokeWidth="4" />
            <Line x1="0" y1="58" x2="20" y2="58" strokeWidth="3" />
          </G>
        )}
        <Path d="M184 46 L200 40 L200 62 L184 56 Z" fill={`url(#${id}-beam)`} />
        {/* Shadow */}
        <Rect x="36" y="68" width="146" height="6" rx="3" fill="#000" opacity="0.35" />
        {taxi && (
          <G>
            <Rect
              x="92"
              y="6"
              width="30"
              height="11"
              rx="3"
              fill="#fff4b8"
              stroke="#c98d00"
              strokeWidth="1.5"
            />
            <Text x="107" y="14.5" fontSize="8" fontWeight="900" textAnchor="middle" fill="#2a2100">
              TAXI
            </Text>
          </G>
        )}
        {/* Roof and cabin */}
        <Path
          d="M62 38 C 72 22, 86 16, 104 16 L 132 16 C 146 16, 156 24, 166 38 Z"
          fill={`url(#${id}-body)`}
        />
        <Path d="M74 37 C 82 26, 92 21, 104 21 L 112 21 L 112 37 Z" fill={`url(#${id}-glass)`} />
        <Path d="M118 37 L 118 21 L 132 21 C 142 21, 149 27, 156 37 Z" fill={`url(#${id}-glass)`} />
        {/* Body */}
        <Path
          d="M30 44 C 32 38, 40 36, 58 36 L 168 36 C 182 36, 190 42, 192 50 L 193 58 C 193 62, 190 64, 186 64 L 36 64 C 32 64, 29 61, 29 57 Z"
          fill={`url(#${id}-body)`}
        />
        {taxi ? (
          <G>
            <Rect x="34" y="48" width="156" height="6" fill="#2a2100" opacity="0.85" />
            {Array.from({ length: 13 }, (_, i) => (
              <Rect key={i} x={36 + i * 12} y="48" width="6" height="6" fill={color} />
            ))}
          </G>
        ) : (
          <Path d="M36 52 L 188 50" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="2" />
        )}
        {/* Lights */}
        <Rect x="182" y="42" width="10" height="5" rx="2.5" fill="#fff6c8" />
        <Rect x="29" y="44" width="6" height="6" rx="2" fill="#ff4d5e" />
        {/* Wheels */}
        {[64, 156].map((cx) => (
          <G key={cx}>
            <Circle cx={cx} cy="64" r="13" fill="#15171f" />
            <Circle cx={cx} cy="64" r="6.5" fill="#b9c0d4" />
            <Circle cx={cx} cy="64" r="2.5" fill="#15171f" />
          </G>
        ))}
      </G>
    </Svg>
  );
}
