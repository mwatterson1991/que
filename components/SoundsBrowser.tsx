import { useMemo, useState, useCallback, ReactNode } from "react";
import { useRouter } from "expo-router";
import { View, StyleSheet, ActivityIndicator } from "react-native";
import Animated, { type ScrollHandlerProcessed } from "react-native-reanimated";
import { Txt, Empty, SearchField } from "@/components/ui";
import { C, SP } from "@/lib/tokens";
import { useSessions } from "@/lib/useSupabase";
import { groupIntoRails, displayTitle, displayDescription, hasAudio, type Rail as RailData } from "@/lib/catalog";
import { usePremium, isLocked } from "@/lib/premium";
import SessionCard from "@/components/SessionCard";
import ChannelCard from "@/components/ChannelCard";
import { RAIL_EDGE, RAIL_GAP } from "@/components/cardLayout";
import type { Session } from "@/lib/types";

// One browser, two jobs: the Sounds tab (tap → player) and the alarm
// editor's picker (tap → select, nothing plays). Same rails, same tiles.
//
// Every rail lists its featured SOUND cards first and ends with the
// CHANNEL card — the upsell sits at the end of the shelf, after you
// have heard what is free. A channel card never plays anything; it
// opens the paywall for that channel.
//
// One vertical FlatList carries both modes — shelves while browsing, a
// column of wide tiles while searching — with the search field as its
// header, so the field never remounts (and never drops the keyboard)
// when the first character is typed.
//
// The Sounds tab draws its own collapsing bar (CollapsingHeader), so it
// hands in the large title as `header` and listens to the scroll through
// `onScroll`; the list then leaves the top inset to the caller. Under a
// native header (the alarm editor's picker) both are absent and the list
// insets itself the usual way.

type RailItem =
  | { kind: "channel"; channel: string; count: number }
  | { kind: "session"; session: Session };

type ListItem =
  | { kind: "rail"; rail: RailData }
  | { kind: "result"; session: Session };

// ─── One channel shelf ─────────────────────────────────────
// A heading and a two-column grid. Every card is whole on screen; a
// sideways carousel cropped the next card at the edge and read as broken.

function Rail({
  channel,
  items,
  renderItem,
}: {
  channel: string;
  items: RailItem[];
  renderItem: (item: RailItem) => ReactNode;
}) {
  return (
    <View style={styles.rail}>
      <Txt kind="title2" style={styles.railLabel} maxFontSizeMultiplier={1.3}>
        {channel}
      </Txt>
      <View style={styles.grid}>
        {items.map((item) => (
          <View key={item.kind === "channel" ? `ch:${item.channel}` : item.session.id}>
            {renderItem(item)}
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Browser ───────────────────────────────────────────────

export default function SoundsBrowser({
  onPressSession,
  selectedId,
  header,
  onScroll,
  footer,
  bottomInset = SP.xxxl,
}: {
  onPressSession: (session: Session) => void;
  /** When given, the browser is a picker: the matching card wears a tick. */
  selectedId?: string;
  /**
   * Rendered above the search field (the tab's large title). When given the
   * caller owns the bar, so the list does not inset itself for a native one.
   */
  header?: ReactNode;
  /** A Reanimated scroll handler, so the caller's bar can follow the list. */
  onScroll?: ScrollHandlerProcessed;
  footer?: ReactNode;
  /** Room to leave under the list (the floating tab bar, or a picker's action bar). */
  bottomInset?: number;
}) {
  const { sessions, loading } = useSessions();
  const { unlocked } = usePremium();
  const router = useRouter();
  const [query, setQuery] = useState("");

  // Locked sessions route to the paywall instead of playing/selecting.
  // A session with no audio yet is shown but never opened. Stable
  // identity so a card only re-renders when its own data moves.
  const handlePress = useCallback(
    (session: Session) => {
      if (!hasAudio(session)) return;
      if (isLocked(session, unlocked)) {
        router.push(`/paywall?id=${session.id}` as any);
      } else {
        onPressSession(session);
      }
    },
    [unlocked, router, onPressSession],
  );

  // The channel card is the upsell: it opens the paywall for that
  // channel and never picks a session on your behalf.
  const openChannel = useCallback(
    (channel: string) => {
      router.push(`/paywall?channel=${encodeURIComponent(channel)}` as any);
    },
    [router],
  );

  // Only recordings that can actually play are shown: nothing reads
  // "coming soon" in a shipping build.
  const playable = useMemo(() => sessions.filter((s) => hasAudio(s)), [sessions]);
  const rails = useMemo(
    () => groupIntoRails(playable).filter((rail) => rail.all.length > 0),
    [playable],
  );

  const searchResults = useMemo(() => {
    if (!query) return [];
    const q = query.toLowerCase();
    return playable.filter(
      (s) =>
        displayTitle(s).toLowerCase().includes(q) ||
        displayDescription(s).toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q),
    );
  }, [playable, query]);

  const items = useMemo<ListItem[]>(
    () =>
      query
        ? searchResults.map((session) => ({ kind: "result" as const, session }))
        : rails.map((rail) => ({ kind: "rail" as const, rail })),
    [query, searchResults, rails],
  );

  const renderRailItem = (item: RailItem) =>
    item.kind === "channel" ? (
      <ChannelCard channel={item.channel} count={item.count} onPress={openChannel} />
    ) : (
      <SessionCard
        session={item.session}
        variant="grid"
        selected={selectedId !== undefined ? item.session.id === selectedId : undefined}
        locked={isLocked(item.session, unlocked)}
        onPress={handlePress}
      />
    );

  const renderItem = ({ item }: { item: ListItem }) =>
    item.kind === "rail" ? (
      <Rail
        channel={item.rail.channel}
        items={
          // With purchases on, a rail is its featured few plus the channel
          // card (the upsell). With purchases off there is nothing to sell,
          // so the rail simply holds every recording in the channel.
          item.rail.all.map((session) => ({ kind: "session" as const, session }))
        }
        renderItem={renderRailItem}
      />
    ) : (
      <View style={styles.result}>
        <SessionCard
          session={item.session}
          variant="wide"
          selected={selectedId !== undefined ? item.session.id === selectedId : undefined}
          locked={isLocked(item.session, unlocked)}
          onPress={handlePress}
        />
      </View>
    );

  return (
    <Animated.FlatList
      data={items}
      keyExtractor={(item) => (item.kind === "rail" ? `rail:${item.rail.channel}` : item.session.id)}
      renderItem={renderItem}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentInsetAdjustmentBehavior={header ? "never" : "automatic"}
      contentContainerStyle={{ paddingBottom: bottomInset }}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          {header}
          <SearchField
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery("")}
            placeholder="Search sounds, topics, goals"
            accessibilityLabel="Search sounds"
            style={styles.search}
          />
        </>
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={C.labelSecondary} style={styles.loading} />
        ) : query ? (
          <View style={styles.empty}>
            <Empty title="No Results" body="No sounds match your search." />
          </View>
        ) : null
      }
      ListFooterComponent={footer ? <>{footer}</> : null}
    />
  );
}

const styles = StyleSheet.create({
  search: {
    marginHorizontal: SP.screen,
    marginTop: SP.sm,
    marginBottom: SP.xl,
  },

  // Rails
  rail: {
    marginBottom: SP.xl,
  },
  railLabel: {
    paddingHorizontal: SP.screen,
    marginBottom: SP.md,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: RAIL_EDGE,
    columnGap: RAIL_GAP,
    rowGap: RAIL_GAP,
  },

  // Search results
  result: {
    paddingHorizontal: RAIL_EDGE,
  },

  loading: {
    marginTop: SP.xxxl,
  },
  empty: {
    paddingTop: SP.xxxl,
  },
});
