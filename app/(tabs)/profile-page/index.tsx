import { useCallback, useMemo, useRef } from "react";
import { TAB_BAR_INSET } from "@/lib/nav";
import { View, StyleSheet, Share, Pressable } from "react-native";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Screen, Txt, IconButton } from "@/components/ui";
import { CompactHeader, LargeTitle, useCollapsingHeader } from "@/components/CollapsingHeader";
import { C, R, SP } from "@/lib/tokens";
import { feel, PRESS_SCALE, PRESS_SPRING } from "@/lib/feel";
import { Ticker } from "@/components/Ticker";
import { TICKER_HISTORY_DAYS, activeDays, currentStreak } from "@/lib/positivity";
import { useHabitLogs, useActivity, useGratitudeEntries } from "@/lib/useSupabase";

// Native screenshot module — lands with the next dev build; guarded so
// the current binary shares text until then.
let ViewShot: any = null;
try { ViewShot = require("react-native-view-shot"); } catch {}

/** Where the back chevron goes, keyed by the `from` the other tabs pass. */
const BACK_TARGET: Record<string, string> = {
  habits: "/habit-track",
  gratitude: "/gratitude",
};

// ─── Stat tiles ──────────────────────────────────────────
// Three squares in a row under the chart: the number big and light, the
// label small beneath it. This is the one place a filled tile is allowed.
// Each one presses down a touch and opens a half sheet that says what the
// number means.
type StatKind = "gratitude" | "mornings" | "streak";

function Tile({ kind, value, label }: { kind: StatKind; value: number; label: string }) {
  const router = useRouter();
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const open = () => {
    feel.tap();
    router.push({ pathname: "/stat-info", params: { kind, value: String(value) } } as any);
  };

  return (
    <Pressable
      style={styles.tileHit}
      onPressIn={() => { scale.value = withSpring(PRESS_SCALE, PRESS_SPRING); }}
      onPressOut={() => { scale.value = withSpring(1, PRESS_SPRING); }}
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityHint="Explains this number"
    >
      <Animated.View style={[styles.tile, pressed]}>
        <Txt kind="stat" maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Txt>
        <Txt kind="caption1" tone="secondary">
          {label}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

// ─── Screen ──────────────────────────────────────────────
export default function ProfileScreen() {
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const chartRef = useRef(null);
  const insets = useSafeAreaInsets();
  const { scrollY, onScroll } = useCollapsingHeader();
  // One set of rows feeds the chart AND the tiles, so the numbers on
  // this page can never disagree with each other.
  const { entries, refresh: refreshGratitude } = useGratitudeEntries();
  const { logs, refresh: refreshLogs } = useHabitLogs(TICKER_HISTORY_DAYS);
  const { activity, refresh: refreshActivity } = useActivity();

  // Back on this tab after ticking a habit or finishing a reading: re-read.
  useFocusEffect(
    useCallback(() => {
      refreshGratitude?.();
      refreshLogs?.();
      refreshActivity?.();
    }, [refreshGratitude, refreshLogs, refreshActivity]),
  );

  const days = useMemo(() => activeDays(entries, logs, activity), [entries, logs, activity]);
  const streak = currentStreak(days);

  // Share your graph like a stock ticker on yourself. With the view-shot
  // module (next build) this attaches the actual chart as an image; until
  // then it falls back to text + link.
  const handleShare = async () => {
    try {
      if (ViewShot?.captureRef && chartRef.current) {
        const uri = await ViewShot.captureRef(chartRef, {
          format: "png",
          quality: 1,
          result: "tmpfile",
        });
        await Share.share({ url: uri, message: "My mornings, trending up. morningque.netlify.app" });
        return;
      }
    } catch {}
    try {
      await Share.share({
        message:
          "I've been waking up with Morning Que. Alarms that ease you awake with real nature sound and guided sessions. https://morningque.netlify.app",
      });
    } catch {}
  };

  // Habits and Journal push this tab with ?from=… so their "see your
  // graph" link has a way back. The param is cleared on the way out so a
  // later visit through the tab bar doesn't inherit a stale chevron.
  const backTarget = from ? BACK_TARGET[from] : undefined;
  const goBack = () => {
    router.setParams({ from: undefined } as any);
    if (backTarget) router.navigate(backTarget as any);
    else if (router.canGoBack()) router.back();
  };

  const openInfo = () => router.push("/score-info" as any);

  return (
    <Screen>
      {/* The page's own bar: the way back (only when another tab sent you
          here) top-left, share and settings top-right, all on glass discs. */}
      <CompactHeader
        title="Progress"
        scrollY={scrollY}
        left={backTarget ? <IconButton icon="chevron-left" label="Back" disc onPress={goBack} /> : undefined}
        right={
          <View style={styles.barItems}>
            <IconButton icon="share" label="Share" disc onPress={handleShare} />
            <IconButton icon="settings" label="Settings" disc onPress={() => router.push("/settings" as any)} />
          </View>
        }
      />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        // Our bar does not inset the content, so the home indicator is paid
        // for here along with the floating tab bar.
        contentContainerStyle={[styles.scroll, { paddingBottom: TAB_BAR_INSET + insets.bottom }]}
      >
        <LargeTitle title="Progress" scrollY={scrollY} />
        <Ticker
          gratitude={entries}
          habitLogs={logs}
          sessions={activity}
          lifetimeScore={0}
          chartRef={chartRef}
          onInfo={openInfo}
        />

        <View style={styles.tiles}>
          <Tile kind="streak" value={streak} label="Day streak" />
          <Tile kind="mornings" value={days.size} label="Mornings" />
          <Tile kind="gratitude" value={entries.length} label="Gratitude" />
        </View>
      </Animated.ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: SP.xxxl,
  },
  barItems: {
    flexDirection: "row",
  },

  tiles: {
    flexDirection: "row",
    gap: SP.md,
    paddingHorizontal: SP.screen,
    marginTop: SP.xl,
  },
  tileHit: {
    flex: 1,
  },
  tile: {
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: SP.xs,
    paddingHorizontal: SP.sm,
    backgroundColor: C.fill,
    borderRadius: R.md,
    // Apple's continuous (squircle) corner, not a plain arc.
    borderCurve: "continuous",
  },
});
