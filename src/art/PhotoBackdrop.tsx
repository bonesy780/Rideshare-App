import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '../theme';
import { useReduceMotion } from './motion';

// A rainy night out: friends leave the bar, book a ride on a phone and hop in.
const SCENES = [
  require('../../assets/background/scene-1.jpg'),
  require('../../assets/background/scene-2.jpg'),
  require('../../assets/background/scene-3.jpg'),
  require('../../assets/background/scene-4.jpg'),
  require('../../assets/background/scene-5.jpg'),
  require('../../assets/background/scene-6.jpg'),
  require('../../assets/background/scene-7.jpg'),
  require('../../assets/background/scene-8.jpg'),
];
const HOLD_MS = 3200;
const FADE_MS = 900;
const native = Platform.OS !== 'web';

// The page behind everything: the night-out story crossfading scene to scene,
// under a dark tint so text and fare cards stay easy to read. It shows a single
// still scene when the rider has asked for less motion.
export function PhotoBackdrop() {
  const { width, height } = useWindowDimensions();
  const still = useReduceMotion();
  const opacities = useRef(SCENES.map((_, i) => new Animated.Value(i === 0 ? 1 : 0))).current;
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => {
      const next = (current + 1) % SCENES.length;
      Animated.parallel([
        Animated.timing(opacities[current], { toValue: 0, duration: FADE_MS, useNativeDriver: native }),
        Animated.timing(opacities[next], { toValue: 1, duration: FADE_MS, useNativeDriver: native }),
      ]).start();
      setCurrent(next);
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [current, still, opacities]);

  // The source images are small, so soften them a touch on big screens.
  const blur = width > 700 ? 2 : 0;

  return (
    <View style={[StyleSheet.absoluteFill, styles.base]} pointerEvents="none">
      {SCENES.map((source, i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity: opacities[i] }]}>
          <Image source={source} style={styles.photo} resizeMode="cover" blurRadius={blur} />
        </Animated.View>
      ))}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="tint" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.night} stopOpacity="0.45" />
            <Stop offset="0.35" stopColor={colors.night} stopOpacity="0.62" />
            <Stop offset="1" stopColor="#140d33" stopOpacity="0.82" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#tint)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.night, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
});
