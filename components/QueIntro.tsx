import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { C } from "@/lib/tokens";
import { feel } from "@/lib/feel";

/**
 * QueIntro: the white Q, quietly.
 *
 * The first thing on a cold launch: black, then the brand Q (the app
 * icon's mark, one color, white) fades up while settling to size, holds
 * a breath, and dissolves into the app. About 1.3 seconds, once per launch.
 */

const WHITE = require("../assets/intro/q-white.png");

// Timeline, in ms.
const Q_IN = 520;
const EXIT_AT = 1000;
const EXIT_MS = 320;

const out = Easing.out(Easing.cubic);
const inOut = Easing.inOut(Easing.quad);

let shownThisLaunch = false;

export default function QueIntro() {
  const [done, setDone] = useState(shownThisLaunch);
  const { width } = useWindowDimensions();
  const size = Math.min(width * 0.28, 120);

  const qIn = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    if (shownThisLaunch) return;
    shownThisLaunch = true;

    qIn.value = withTiming(1, { duration: Q_IN, easing: out });
    exit.value = withDelay(
      EXIT_AT,
      withTiming(1, { duration: EXIT_MS, easing: inOut }, (finished) => {
        if (finished) runOnJS(setDone)(true);
      }),
    );

    const tick = setTimeout(() => feel.tick(), Q_IN);
    return () => clearTimeout(tick);
  }, [qIn, exit]);

  const overlay = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const mark = useAnimatedStyle(() => ({
    opacity: qIn.value,
    transform: [{ scale: 0.94 + 0.06 * qIn.value + 0.04 * exit.value }],
  }));

  if (done) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, overlay]} pointerEvents="none">
      <Animated.Image source={WHITE} style={[{ width: size, height: size }, mark]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    elevation: 1000,
  },
});
