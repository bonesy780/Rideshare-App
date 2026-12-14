import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '../theme';
import { Car } from './Car';
import { useReduceMotion } from './motion';

const HERO_HEIGHT = 330;
const ROAD_HEIGHT = 92;
const ROAD_TOP = HERO_HEIGHT - ROAD_HEIGHT;
const DASH_PERIOD = 56;
const native = Platform.OS !== 'web';


/** A value that runs 0 to 1 over `duration` forever, after `delay`. */
function useLoop(duration: number, delay: number, enabled: boolean) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(value, {
          toValue: 1,
          duration,
          easing: Easing.linear,
          useNativeDriver: native,
        }),
        Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [duration, delay, enabled, value]);
  return value;
}

type Racer = {
  color: string;
  width: number;
  duration: number;
  delay: number;
  top: number;
  taxi?: boolean;
  /** Where the car sits when motion is turned off, as a share of the width. */
  parked: number;
};

function RacingCar({
  racer,
  sceneWidth,
  still,
}: {
  racer: Racer;
  sceneWidth: number;
  still: boolean;
}) {
  const progress = useLoop(racer.duration, racer.delay, !still && sceneWidth > 0);
  const translateX = still
    ? sceneWidth * racer.parked
    : progress.interpolate({
        inputRange: [0, 1],
        outputRange: [-racer.width - 40, sceneWidth + 40],
      });
  return (
    <Animated.View style={[styles.racer, { top: racer.top, transform: [{ translateX }] }]}>
      <Car color={racer.color} width={racer.width} taxi={racer.taxi} speed />
    </Animated.View>
  );
}

// The top of the page: the title over a busy road, with cars and a cab
// racing past. Purely decorative; it holds still for reduced-motion users.
export function HeroScene() {
  const [width, setWidth] = useState(0);
  const still = useReduceMotion();
  const dashes = useLoop(380, 0, !still);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const racers: Racer[] = [
    { color: colors.lyft, width: 130, duration: 3600, delay: 0, top: ROAD_TOP - 14, parked: 0.04 },
    {
      color: colors.uber,
      width: 120,
      duration: 3600,
      delay: 1800,
      top: ROAD_TOP - 12,
      parked: 0.6,
    },
    {
      color: colors.taxi,
      width: 136,
      duration: 4400,
      delay: 700,
      top: ROAD_TOP + 32,
      taxi: true,
      parked: 0.3,
    },
  ];

  const dashShift = dashes.interpolate({ inputRange: [0, 1], outputRange: [0, -DASH_PERIOD] });

  return (
    <View style={styles.hero} onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={HERO_HEIGHT} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="road" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#2a2f4d" stopOpacity="0.78" />
              <Stop offset="1" stopColor={colors.road} stopOpacity="0.9" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={ROAD_TOP} width={width} height={ROAD_HEIGHT} fill="url(#road)" />
          <Rect x={0} y={ROAD_TOP} width={width} height={3} fill={colors.cyan} opacity={0.7} />
          <Rect
            x={0}
            y={HERO_HEIGHT - 3}
            width={width}
            height={3}
            fill={colors.lyft}
            opacity={0.7}
          />
        </Svg>
      )}

      {/* Lane markings rush past to give a sense of speed. */}
      <Animated.View style={[styles.lane, { transform: [{ translateX: dashShift }] }]}>
        {Array.from({ length: Math.ceil((width || 400) / DASH_PERIOD) + 2 }, (_, i) => (
          <View key={i} style={styles.dash} />
        ))}
      </Animated.View>

      <View style={styles.titleBlock}>
        <View style={styles.kickerRow}>
          <View style={styles.kickerStripe} />
          <Text style={styles.kicker}>UBER · LYFT · TAXIS · SIDE BY SIDE</Text>
        </View>
        <Text style={styles.title}>RIDESHARE</Text>
        <Text style={styles.subtitle}>
          Compare every ride. <Text style={styles.sloganPunch}>Pay less, ride better.</Text>
        </Text>
      </View>

      {racers.map((racer, i) => (
        <RacingCar key={i} racer={racer} sceneWidth={width} still={still} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: HERO_HEIGHT, overflow: 'hidden', marginBottom: 18 },
  titleBlock: {
    paddingHorizontal: 20,
    paddingTop: 36,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerStripe: {
    width: 26,
    height: 6,
    backgroundColor: colors.taxi,
    transform: [{ skewX: '-20deg' }],
  },
  kicker: {
    color: colors.taxi,
    fontWeight: '800',
    letterSpacing: 2,
    fontSize: 11,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 1 },
  },
  title: {
    color: colors.text,
    fontSize: 46,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1,
    marginTop: 4,
    textShadowColor: colors.lyft,
    textShadowRadius: 18,
    textShadowOffset: { width: 0, height: 0 },
  },
  subtitle: {
    color: colors.text,
    fontSize: 17,
    marginTop: 2,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 1 },
  },
  sloganPunch: { color: colors.cyan },
  lane: {
    position: 'absolute',
    top: ROAD_TOP + ROAD_HEIGHT / 2 - 2,
    left: 0,
    flexDirection: 'row',
  },
  dash: {
    width: DASH_PERIOD - 22,
    marginRight: 22,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.laneMark,
    opacity: 0.9,
  },
  racer: { position: 'absolute', left: 0 },
});
