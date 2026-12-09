import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { C } from "@/lib/tokens";
import { feel } from "@/lib/feel";

/**
 * QueIntro — the Q lights up from within.
 *
 * The first thing on a cold launch: black, then a soft sunrise glow
 * blooms and the Q appears inside it, filled with a luminous gradient
 * (rose, coral, amber, sky blue). The colors sweep once, settle into the
 * white brand Q, and the whole mark lifts and dissolves into the app.
 * About 1.6 seconds, once per launch.
 *
 * The gradient comes from an image made in ChatGPT, masked to the app
 * icon's Q (see assets/intro).
 */

const GRAD_A = require("../assets/intro/q-grad-a.png");
const GRAD_B = require("../assets/intro/q-grad-b.png");
const WHITE = require("../assets/intro/q-white.png");
const GLOW = require("../assets/intro/q-glow.png");

// Timeline, in ms.
const GLOW_IN = 500;
const Q_AT = 100;
const Q_IN = 420;
const SWEEP_AT = 480;
const SWEEP_MS = 400;
const WHITE_AT = 880;
const WHITE_MS = 320;
const GLOW_OUT_AT = 950;
const GLOW_OUT_MS = 400;
const EXIT_AT = 1300;
const EXIT_MS = 300;

const out = Easing.out(Easing.cubic);
const inOut = Easing.inOut(Easing.quad);

let shownThisLaunch = false;

export default function QueIntro() {
  const [done, setDone] = useState(shownThisLaunch);
  const { width } = useWindowDimensions();
  const size = Math.min(width * 0.4, 180);

  const glow = useSharedValue(0);
  const glowScale = useSharedValue(0.65);
  const qIn = useSharedValue(0);
  const qScale = useSharedValue(0.88);
  const sweep = useSharedValue(0);
  const white = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    if (shownThisLaunch) return;
    shownThisLaunch = true;

    glow.value = withSequence(
      withTiming(0.9, { duration: GLOW_IN, easing: out }),
      withDelay(GLOW_OUT_AT - GLOW_IN, withTiming(0, { duration: GLOW_OUT_MS, easing: inOut })),
    );
    glowScale.value = withTiming(1.05, { duration: 700, easing: out });

    qIn.value = withDelay(Q_AT, withTiming(1, { duration: Q_IN, easing: out }));
    qScale.value = withDelay(Q_AT, withTiming(1, { duration: 550, easing: out }));
    sweep.value = withDelay(SWEEP_AT, withTiming(1, { duration: SWEEP_MS, easing: inOut }));
    white.value = withDelay(WHITE_AT, withTiming(1, { duration: WHITE_MS, easing: inOut }));
    exit.value = withDelay(
      EXIT_AT,
      withTiming(1, { duration: EXIT_MS, easing: inOut }, (finished) => {
        if (finished) runOnJS(setDone)(true);
      }),
    );

    const tick = setTimeout(() => feel.tick(), WHITE_AT + WHITE_MS);
    return () => clearTimeout(tick);
  }, [glow, glowScale, qIn, qScale, sweep, white, exit]);

  const overlay = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const lift = useAnimatedStyle(() => ({
    transform: [{ scale: (1 + 0.06 * exit.value) * qScale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: glowScale.value * (1 + 0.06 * exit.value) }],
  }));
  const aStyle = useAnimatedStyle(() => ({ opacity: qIn.value * (1 - white.value) }));
  const bStyle = useAnimatedStyle(() => ({ opacity: sweep.value * (1 - white.value) }));
  const wStyle = useAnimatedStyle(() => ({ opacity: white.value }));

  if (done) return null;

  const glowSize = size * 1.5;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, overlay]} pointerEvents="none">
      <Animated.Image
        source={GLOW}
        style={[{ position: "absolute", width: glowSize, height: glowSize }, glowStyle]}
      />
      <Animated.View style={[{ width: size, height: size }, lift]}>
        <Animated.Image source={GRAD_A} style={[styles.layer, aStyle]} />
        <Animated.Image source={GRAD_B} style={[styles.layer, bStyle]} />
        <Animated.Image source={WHITE} style={[styles.layer, wStyle]} />
      </Animated.View>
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
  layer: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
});
