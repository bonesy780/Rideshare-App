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

import { colors } from '../theme';
import { Car } from './Car';

// Shown while the route is looked up: a little car racing along a road.
export function LoadingRoad({ label = 'Finding your route…' }: { label?: string }) {
  const [width, setWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1400,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-90, width] });
  return (
    <View
      style={styles.wrap}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <View style={styles.road}>
        <Animated.View style={{ transform: [{ translateX }] }}>
          <Car color={colors.taxi} width={86} taxi speed />
        </Animated.View>
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginVertical: 12 },
  road: {
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: colors.road,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderTopColor: colors.cyan,
    borderBottomColor: colors.lyft,
  },
  label: { color: colors.muted, textAlign: 'center', marginTop: 8, fontWeight: '600' },
});
