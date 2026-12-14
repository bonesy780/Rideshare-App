import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors } from '../theme';
import { CarIcon } from './CarIcon';

// Building heights and lit windows for the skyline, left to right.
const BUILDINGS = [
  { w: 34, h: 46, lit: [1, 4] },
  { w: 24, h: 69, lit: [0, 3, 5] },
  { w: 40, h: 51, lit: [2] },
  { w: 22, h: 86, lit: [1, 2, 6] },
  { w: 30, h: 59, lit: [0, 4] },
  { w: 46, h: 42, lit: [3] },
  { w: 26, h: 77, lit: [2, 5] },
  { w: 36, h: 56, lit: [1] },
  { w: 28, h: 94, lit: [0, 3, 7] },
  { w: 42, h: 48, lit: [2, 4] },
  { w: 24, h: 66, lit: [1, 5] },
  { w: 38, h: 53, lit: [0] },
];

// Banner layout, in points from the top.
const HERO_HEIGHT = 300;
const ROAD_HEIGHT = 66;
const ROAD_TOP = HERO_HEIGHT - ROAD_HEIGHT;

const STARS = [
  [8, 14],
  [22, 30],
  [37, 10],
  [55, 24],
  [68, 8],
  [82, 34],
  [93, 16],
  [47, 40],
  [15, 44],
];

type Lane = {
  color: string;
  taxi?: boolean;
  size: number;
  duration: number;
  delay: number;
  reverse?: boolean;
};

// The pink car and the dark car share the top lane at the same speed, half a
// lap apart; the cab drives the other way in the bottom lane.
const CARS: Lane[] = [
  { color: colors.lyft, size: 50, duration: 9000, delay: 0 },
  { color: colors.taxi, size: 48, duration: 11000, delay: 2000, taxi: true, reverse: true },
  { color: '#3a3f52', size: 48, duration: 9000, delay: 4500 },
];

function DrivingCar({ lane, width, top }: { lane: Lane; width: number; top: number }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => !cancelled && setStill(reduce))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (still || width === 0) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(lane.delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: lane.duration,
          easing: Easing.linear,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [still, width, lane, progress]);

  const start = lane.reverse ? width + 20 : -lane.size - 20;
  const end = lane.reverse ? -lane.size - 20 : width + 20;
  const translateX = still
    ? lane.reverse
      ? width * 0.7
      : width * (lane.taxi ? 0.45 : 0.15)
    : progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] });

  return (
    <Animated.View style={[styles.car, { top, transform: [{ translateX }] }]}>
      <CarIcon color={lane.color} size={lane.size} taxi={lane.taxi} facingLeft={lane.reverse} />
    </Animated.View>
  );
}

// The night-city banner at the top of the screen, with cars and a cab
// driving along the road. Purely decorative.
export function HeroScene() {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.hero} onLayout={onLayout}>
      <View style={styles.glow} />
      {STARS.map(([x, y]) => (
        <View key={`${x}-${y}`} style={[styles.star, { left: `${x}%`, top: y }]} />
      ))}
      <View style={styles.moon} />

      <View style={styles.titleBlock}>
        <Text style={styles.kicker}>EDMONTON</Text>
        <Text style={styles.title}>Rideshare</Text>
        <Text style={styles.subtitle}>Uber, Lyft or a cab? See who's cheapest, then ride.</Text>
      </View>

      <View style={styles.skyline} accessible={false}>
        {BUILDINGS.map((b, i) => (
          <View key={i} style={[styles.building, { width: b.w, height: b.h }]}>
            {b.lit.map((n) => (
              <View
                key={n}
                style={[
                  styles.window,
                  { top: 8 + Math.floor(n / 2) * 12, left: n % 2 ? b.w - 12 : 5 },
                ]}
              />
            ))}
          </View>
        ))}
      </View>

      <View style={styles.road}>
        <View style={styles.laneLine}>
          {Array.from({ length: 19 }, (_, i) => (
            <View key={i} style={styles.dash} />
          ))}
        </View>
      </View>

      <DrivingCar lane={CARS[0]} width={width} top={ROAD_TOP + 2} />
      <DrivingCar lane={CARS[1]} width={width} top={ROAD_TOP + 30} />
      <DrivingCar lane={CARS[2]} width={width} top={ROAD_TOP + 2} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: HERO_HEIGHT,
    backgroundColor: colors.night,
    overflow: 'hidden',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    marginBottom: 16,
  },
  glow: {
    // A wide circle peeking over the skyline, like city light on the clouds.
    position: 'absolute',
    alignSelf: 'center',
    top: 120,
    width: 760,
    height: 760,
    borderRadius: 380,
    backgroundColor: colors.dusk,
    opacity: 0.55,
  },
  star: {
    position: 'absolute',
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#fff',
    opacity: 0.8,
  },
  moon: {
    position: 'absolute',
    right: 26,
    top: 22,
    width: 24,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#fff3c4',
    shadowColor: '#fff3c4',
    shadowOpacity: 0.8,
    shadowRadius: 12,
  },
  titleBlock: { paddingHorizontal: 22, paddingTop: 40, zIndex: 1 },
  kicker: { color: colors.taxi, fontWeight: '800', letterSpacing: 3, fontSize: 12 },
  title: { color: '#fff', fontSize: 36, fontWeight: '800', marginTop: 2 },
  subtitle: { color: '#c9d1e8', fontSize: 15, marginTop: 4, maxWidth: 240 },
  skyline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: ROAD_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
    opacity: 0.9,
  },
  building: { backgroundColor: colors.nightDeep, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  window: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 1,
    backgroundColor: colors.windowLight,
  },
  road: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: ROAD_HEIGHT,
    backgroundColor: colors.road,
  },
  laneLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 31,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  dash: { width: 14, height: 3, borderRadius: 2, backgroundColor: colors.laneMark },
  car: { position: 'absolute', left: 0 },
});
