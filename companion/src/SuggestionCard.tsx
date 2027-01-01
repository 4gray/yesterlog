import { createAnimatedValue, signal, Text, View, windowSize } from "nsh";
import { dismiss, logNow } from "./app";
import type { Suggestion } from "./client";
import { color } from "./theme";
import { duration, span } from "./time";
import { Pill, TicketKey } from "./ui";

/** How far a card has to be thrown, in points, before it leaves. */
const AWAY = 120;
const ACTIONS = [{ name: "dismiss", label: "Dismiss suggestion" }];

/** A suggestion to log in one tap, or to swipe away to either side. */
export const SuggestionCard = (props: { item: Suggestion }) => {
  const x = createAnimatedValue(0);
  /** The words behind the card are gone before it is, or they would fade out over its neighbours. */
  const isHeld = signal(false);
  let isLeaving = false;
  const leave = () => {
    isLeaving = true;
    isHeld.set(false);
    dismiss(props.item);
  };
  const settle = (end: { value?: { x?: number }; velocity: { x: number }; cancelled?: boolean }) => {
    if (isLeaving) return;
    const reached = end.cancelled ? 0 : (end.value?.x ?? 0) + end.velocity.x * 0.1;
    if (Math.abs(reached) < AWAY) return void x.spring(0, { velocity: end.velocity.x }).then(({ finished }) => finished && !isLeaving && isHeld.set(false));
    isLeaving = true;
    void x.timing(Math.sign(reached) * windowSize().width, { duration: 180, easing: "easeOut" }).then(leave);
  };
  return (
    <View>
      <If when={isHeld()}>
        <View accessibilityElementsHidden style={{ position: "absolute", left: 16, right: 16, top: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: 14, fontWeight: "600", color: color.muted }}>Dismiss</Text>
          <Text style={{ fontSize: 14, fontWeight: "600", color: color.muted }}>Dismiss</Text>
        </View>
      </If>
      <View
        testID={`suggestion:${props.item.key}`}
        pan={{ x }}
        onPanStart={() => isHeld.set(true)}
        onPanEnd={settle}
        style={{ gap: 10, paddingVertical: 13, paddingHorizontal: 14, borderRadius: 16, backgroundColor: color.card, boxShadow: color.shadow, translate: [x, 0] }}
      >
        <View accessible accessibilityLabel={`${props.item.key}, ${props.item.title}`} accessibilityActions={ACTIONS} onAccessibilityAction={leave} style={{ gap: 4 }}>
          <TicketKey value={props.item.key} />
          <Text style={{ fontSize: 15, fontWeight: "500", color: color.strong, numberOfLines: 1 }}>{props.item.title}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 13, color: color.muted, fontVariant: ["tabular-nums"] }}>{span(props.item.start, props.item.length)}</Text>
            <Text style={{ fontSize: 13, color: color.muted, numberOfLines: 1 }}>{props.item.reason}</Text>
          </View>
          <Pill label={`Log ${duration(props.item.length)}`} onPress={() => void logNow(props.item, props.item.dateKey, props.item, props.item.note)} />
        </View>
      </View>
    </View>
  );
};
