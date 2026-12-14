import { StyleSheet, View } from 'react-native';

type Props = {
  color: string;
  /** Width in points; height follows. */
  size?: number;
  /** Adds a roof sign, for a cab. */
  taxi?: boolean;
  /** Draws the car facing left instead of right. */
  facingLeft?: boolean;
};

// A small side-on car drawn with plain views, so it renders the same on the
// website, iPhone and Android without image files.
export function CarIcon({ color, size = 44, taxi = false, facingLeft = false }: Props) {
  const s = size / 44;
  const wheel = 10 * s;
  return (
    <View
      style={{ width: size, height: 26 * s, transform: facingLeft ? [{ scaleX: -1 }] : [] }}
      accessible={false}
    >
      {taxi && (
        <View
          style={[
            styles.sign,
            { left: 17 * s, top: 0, width: 10 * s, height: 4 * s, borderRadius: 1.5 * s },
          ]}
        />
      )}
      {/* Cabin */}
      <View
        style={{
          position: 'absolute',
          left: 9 * s,
          top: 4 * s,
          width: 24 * s,
          height: 10 * s,
          backgroundColor: color,
          borderTopLeftRadius: 7 * s,
          borderTopRightRadius: 9 * s,
        }}
      />
      {/* Windows */}
      <View
        style={[
          styles.window,
          { left: 12 * s, top: 6 * s, width: 8 * s, height: 6 * s, borderTopLeftRadius: 4 * s },
        ]}
      />
      <View
        style={[
          styles.window,
          { left: 22 * s, top: 6 * s, width: 8 * s, height: 6 * s, borderTopRightRadius: 5 * s },
        ]}
      />
      {/* Body */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 12 * s,
          width: size,
          height: 9 * s,
          backgroundColor: color,
          borderTopLeftRadius: 4 * s,
          borderTopRightRadius: 6 * s,
          borderBottomLeftRadius: 3 * s,
          borderBottomRightRadius: 3 * s,
        }}
      />
      {/* Headlight */}
      <View
        style={[
          styles.headlight,
          { right: 1 * s, top: 14 * s, width: 3 * s, height: 2.5 * s, borderRadius: 1.25 * s },
        ]}
      />
      {/* Wheels */}
      {[6, 28].map((left) => (
        <View
          key={left}
          style={[
            styles.wheel,
            {
              left: left * s,
              top: 16 * s,
              width: wheel,
              height: wheel,
              borderRadius: wheel / 2,
              borderWidth: 2.5 * s,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sign: {
    position: 'absolute',
    backgroundColor: '#ffef9a',
    borderWidth: 1,
    borderColor: '#d9a400',
  },
  window: { position: 'absolute', backgroundColor: '#cfe8ff', borderRadius: 1 },
  headlight: { position: 'absolute', backgroundColor: '#fff3b0' },
  wheel: { position: 'absolute', backgroundColor: '#9aa0ad', borderColor: '#22252d' },
});
