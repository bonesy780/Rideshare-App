import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True when the rider has asked their phone or browser for less motion. */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => !cancelled && setReduce(value))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return reduce;
}
