import { computed, effect, keyboardFrame, PanResponder, Scroll, signal, Text, untracked, View, type ScrollRef, type ViewRef } from "nsh";
import { Input } from "nsh/base";
import { Haptics } from "nsh/mobile";
import closeIcon from "../assets/close.svg";
import leftIcon from "../assets/left.svg";
import rightIcon from "../assets/right.svg";
import { draft, logNow, nav, store, type Draft } from "./app";
import type { Entry } from "./outbox";
import { at, clock, DAY, dayName, duration, minuteOf, previousDays, shiftDay, span } from "./time";
import { dragSlot, overlapping, type Grip, type Slot } from "./timeline";
import { color, Icon, IconButton, page, TextButton, TicketKey } from "./ui";

const HOUR = 52;
const PAD = 12;
const GUTTER = 34;
/** Dragging this close to the edge of the timeline scrolls it. */
const EDGE = 24;
const SCROLL_STEP = 1.5;
const CHOICES = [30, 60, 90, 120];

/** The keyboard is only for the note. */
const isWriting = () => keyboardFrame().height > 0;
const toY = (minutes: number) => PAD + (minutes * HOUR) / 60;

const Timeline = (props: { value: Draft; onSlot: (slot: Slot) => void }) => {
  const isHeld = signal(false);
  let scroller: ScrollRef | undefined;
  let frame: ViewRef | undefined;
  let offset = Math.max(0, toY(props.value.slot.start) - 110);
  let box = { top: 0, height: 0 };

  // Little of the timeline is left above the keyboard: show the entry in it.
  const isShort = computed(isWriting);
  effect(() => {
    if (!isShort()) return;
    offset = Math.max(0, toY(untracked(() => props.value.slot.start)) - 14);
    scroller?.scrollTo({ y: offset, animated: true });
  });

  const others = () => store().dayBlocks(props.value.dateKey).filter((block) => block.id !== props.value.editing?.id);

  const grip = (kind: Grip) => {
    let from = props.value.slot;
    let fromOffset = 0;
    let moved = 0;
    let pointer: number | undefined;

    const follow = () => {
      const next = dragSlot(from, kind, ((moved + offset - fromOffset) * 60) / HOUR);
      const now = props.value.slot;
      if (next.start === now.start && next.length === now.length) return;
      Haptics.selection();
      props.onSlot(next);
    };
    /** Keeps scrolling while the finger rests near an edge it was dragged towards. */
    const scrollAtEdge = () => {
      if (!isHeld()) return;
      requestAnimationFrame(scrollAtEdge);
      if (pointer === undefined || !box.height) return;
      const y = pointer - box.top;
      const by = y < EDGE && moved < 0 ? -SCROLL_STEP : y > box.height - EDGE && moved > 0 ? SCROLL_STEP : 0;
      const next = Math.max(0, Math.min(toY(DAY) + PAD - box.height, offset + by));
      if (next === offset) return;
      offset = next;
      scroller?.scrollTo({ y: next, animated: false });
      follow();
    };
    const drop = () => isHeld.set(false);

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: async () => {
        from = props.value.slot;
        fromOffset = offset;
        moved = 0;
        pointer = undefined;
        isHeld.set(true);
        Haptics.impact("light");
        requestAnimationFrame(scrollAtEdge);
        const place = await frame?.measure();
        if (place) box = { top: place.pagePosition.y, height: place.bounds.size.height };
      },
      onPanResponderMove: (_, gesture) => {
        moved = gesture.dy;
        pointer = gesture.moveY;
        follow();
      },
      onPanResponderRelease: drop,
      onPanResponderTerminate: drop
    }).panHandlers;
  };

  const body = grip("body");
  const top = grip("top");
  const bottom = grip("bottom");
  const slot = () => props.value.slot;

  return (
    <View ref={(view) => (frame = view)} style={{ flex: 1, borderTopWidth: 1, borderColor: color.line }}>
      <Scroll
        ref={(scroll) => (scroller = scroll)}
        testID="timeline"
        style={{ flex: 1 }}
        contentOffset={{ y: offset }}
        scrollEventThrottle={16}
        onScroll={(event) => {
          if (!isHeld()) offset = event.offset.y;
        }}
      >
        <View style={{ height: toY(DAY) + PAD, marginLeft: 8, marginRight: 12 }}>
          <Each of={Array.from({ length: 25 }, (_, hour) => hour)}>
            {(hour) => (
              <View style={{ position: "absolute", left: 0, right: 0, top: toY(hour() * 60) - 8, height: 16, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ width: 24, textAlign: "right", fontSize: 12.5, color: color.muted, fontVariant: ["tabular-nums"] }}>{hour()}</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: color.line }} />
              </View>
            )}
          </Each>
          <Each of={others()} key={(block) => block.id}>
            {(block) => (
              <View style={{ position: "absolute", left: GUTTER, right: 0, top: toY(block().start) + 1, height: Math.max(12, (block().length * HOUR) / 60 - 2), paddingHorizontal: 12, paddingVertical: block().length < 45 ? 2 : 6, borderRadius: 10, backgroundColor: color.card, boxShadow: "0 1px 2px rgba(60,54,40,0.10)", overflow: "hidden" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <TicketKey value={block().key} />
                  <Text style={{ fontSize: 13, color: color.muted, fontVariant: ["tabular-nums"] }}>{duration(block().length)}</Text>
                </View>
                {block().length >= 60 ? <Text style={{ marginTop: 2, fontSize: 13.5, color: color.muted, numberOfLines: 1 }}>{block().title}</Text> : null}
              </View>
            )}
          </Each>
          <View style={{ position: "absolute", left: GUTTER, right: 0, top: toY(slot().start) + 1, height: (slot().length * HOUR) / 60 - 2 }}>
            <View
              {...body}
              testID="slot"
              accessibilityLabel={`New entry, ${span(slot().start, slot().length)}`}
              style={{
                position: "absolute", left: 0, right: 0, top: 0, bottom: 0,
                flexDirection: "row", justifyContent: "space-between", alignItems: slot().length < 45 ? "center" : "flex-start",
                paddingHorizontal: 12, paddingVertical: slot().length < 45 ? 0 : 10,
                borderRadius: 10, backgroundColor: color.accent,
                boxShadow: isHeld() ? "0 12px 26px rgba(60,54,40,0.30)" : "0 5px 14px rgba(60,54,40,0.18)"
              }}
            >
              <If when={slot().length >= 30}>
                <Text style={{ fontSize: 13.5, fontWeight: "600", color: "#ffffff" }}>{props.value.ticket.key}</Text>
                <Text style={{ fontSize: 13.5, color: "#ffffff", fontVariant: ["tabular-nums"] }}>{span(slot().start, slot().length)}</Text>
              </If>
            </View>
            <View {...top} testID="grip:top" style={{ position: "absolute", left: 0, right: 0, top: -28, height: 38, alignItems: "center", justifyContent: "flex-end", paddingBottom: 4 }}>
              <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.75)" }} />
            </View>
            <View {...bottom} testID="grip:bottom" style={{ position: "absolute", left: 0, right: 0, bottom: -28, height: 38, alignItems: "center", paddingTop: 4 }}>
              <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.75)" }} />
            </View>
          </View>
        </View>
      </Scroll>
    </View>
  );
};

const describe = (entry: Entry) => {
  const date = new Date(entry.started);
  return `${duration(Math.round(entry.seconds / 60))} at ${clock(minuteOf(date))}`;
};

export const Log = () => {
  const value = () => draft()!;
  const today = store().todayKey();
  const days = previousDays(today, 7);
  const isBusy = signal(false);
  const problem = signal("");
  /** What Jira holds now, when it is not what this screen was opened with. */
  const theirs = signal<{ entry?: Entry } | undefined>(undefined);

  const change = (next: Partial<Draft>) => draft.set({ ...value(), ...next });
  const others = () => store().dayBlocks(value().dateKey).filter((block) => block.id !== value().editing?.id);
  const clash = () => overlapping(value().slot, others());
  const go = (by: number) => change({ dateKey: shiftDay(value().dateKey, by) });
  const attempt = async (work: () => Promise<void>) => {
    if (isBusy()) return;
    isBusy.set(true);
    problem.set("");
    try {
      await work();
    } catch (error) {
      const status = (error as { status?: number }).status;
      problem.set(status ? (error as Error).message : "No connection. Jira still has the old version, try again later.");
    } finally {
      isBusy.set(false);
    }
  };

  const save = (force = false) =>
    attempt(async () => {
      const { ticket, dateKey, slot, note, editing } = value();
      if (editing?.entry) {
        const entry = theirs()?.entry ?? editing.entry;
        const next: Entry = { ...entry, started: at(dateKey, slot.start).toISOString(), seconds: slot.length * 60, comment: note.trim() || undefined };
        const conflict = await store().edit(entry, next, force);
        if (conflict) return theirs.set({ entry: conflict.theirs });
      } else {
        if (editing?.pending) await store().undo(editing.id);
        await logNow(ticket, dateKey, slot, note);
      }
      nav.popToRoot();
    });

  const drop = () =>
    attempt(async () => {
      const { editing } = value();
      if (editing?.entry) await store().remove(editing.entry);
      else if (editing) await store().undo(editing.id);
      nav.popToRoot();
    });

  const takeTheirs = () => {
    const { entry } = theirs()!;
    const { editing } = value();
    if (entry) void store().replace(entry);
    else if (editing) void store().forget(editing.id);
    nav.popToRoot();
  };

  const isEdit = () => Boolean(value().editing);
  return (
    <View style={{ ...page, paddingBottom: "env(keyboard-inset-height)" }}>
      <View style={{ flex: 1, paddingTop: 8, paddingHorizontal: 20, paddingBottom: isWriting() ? 12 : "calc(env(safe-area-inset-bottom) + 12px)" }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -10 }}>
          <Text role="header" style={{ fontSize: 21, fontWeight: "600", color: color.strong }}>{isEdit() ? "Change entry" : "Log time"}</Text>
          <View style={{ flexDirection: "row" }}>
            <If when={isEdit()}>
              <TextButton label="Delete" danger onPress={() => void drop()} />
            </If>
            <IconButton src={closeIcon} label="Close" onPress={() => nav.pop()} />
          </View>
        </View>

        <View
          role="button"
          testID="ticket"
          accessibilityLabel={`Change ticket, ${value().ticket.key}`}
          disabled={Boolean(value().editing?.entry)}
          onPress={() => nav.push({ name: "search", forDraft: true })}
          activeStyle={{ opacity: 0.6 }}
          style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6, paddingVertical: 11, paddingLeft: 14, paddingRight: 12, borderRadius: 16, backgroundColor: color.card, boxShadow: "0 1px 2px rgba(60,54,40,0.10)" }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <TicketKey value={value().ticket.key} />
            <Text style={{ fontSize: 15, fontWeight: "500", color: color.strong, numberOfLines: 1 }}>{value().ticket.title}</Text>
          </View>
          <If when={!value().editing?.entry}>
            <Icon src={rightIcon} size={18} />
          </If>
        </View>

        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 14, paddingHorizontal: 2 }}>
          <Text testID="length" style={{ fontSize: 30, fontWeight: "600", letterSpacing: -0.3, color: color.strong, fontVariant: ["tabular-nums"] }}>{duration(value().slot.length)}</Text>
          <Text testID="span" style={{ fontSize: 17, fontWeight: "500", color: color.text, fontVariant: ["tabular-nums"] }}>{span(value().slot.start, value().slot.length)}</Text>
        </View>
        {/* Gives the timeline their room while the note is written. */}
        <View style={{ display: isWriting() ? "none" : "flex", flexDirection: "row", gap: 8, marginTop: 8 }}>
          <Each of={CHOICES}>
            {(length) => {
              const isOn = () => value().slot.length === length();
              return (
                <View
                  role="button"
                  accessibilityState={{ selected: isOn() }}
                  onPress={() => change({ slot: { start: Math.min(value().slot.start, DAY - length()), length: length() } })}
                  style={{ flex: 1, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: isOn() ? color.accent : color.soft }}
                >
                  <Text style={{ fontSize: 15, fontWeight: "600", color: isOn() ? "#ffffff" : color.text }}>{duration(length())}</Text>
                </View>
              );
            }}
          </Each>
        </View>

        <View style={{ flex: 1, marginTop: 12, borderRadius: 18, backgroundColor: color.soft, overflow: "hidden" }}>
          <View style={{ flexDirection: "row", alignItems: "center", height: 46, paddingLeft: 2, paddingRight: 14 }}>
            <IconButton src={leftIcon} label="Previous day" tint={color.text} disabled={value().dateKey <= days[0]} onPress={() => go(-1)} />
            <Text testID="day" style={{ fontSize: 15, fontWeight: "600", color: color.strong }}>{dayName(value().dateKey, today)}</Text>
            <IconButton src={rightIcon} label="Next day" tint={color.text} disabled={value().dateKey >= today} onPress={() => go(1)} />
            <Text testID="clash" style={{ flex: 1, textAlign: "right", fontSize: 13, color: color.owed, numberOfLines: 1 }}>{clash() ? `Overlaps ${clash()!.key}` : ""}</Text>
          </View>
          <Timeline value={value()} onSlot={(slot) => change({ slot })} />
        </View>

        <Input
          testID="note"
          accessibilityLabel="Note for the Jira worklog"
          value={value().note}
          onChange={({ value: note }) => change({ note })}
          placeholder="Add a note for Jira"
          returnKeyType="done"
          style={{ height: 46, marginTop: 12, paddingHorizontal: 16, borderRadius: 14, backgroundColor: color.soft, fontSize: 16, color: color.text, placeholderColor: color.muted, caretColor: color.accent }}
        />

        <If when={problem()}>
          <Text style={{ marginTop: 10, fontSize: 13.5, color: color.owed }}>{problem()}</Text>
        </If>
        <If
          when={theirs()}
          else={
            <View
              role="button"
              testID="save"
              disabled={isBusy()}
              onPress={() => void save()}
              activeStyle={{ opacity: 0.8 }}
              disabledStyle={{ opacity: 0.5 }}
              style={{ height: 54, marginTop: 12, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: color.accent }}
            >
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#ffffff", fontVariant: ["tabular-nums"] }}>
                {isEdit() ? "Save" : `Log ${duration(value().slot.length)} to ${value().ticket.key}`}
              </Text>
            </View>
          }
        >
          {(found) => (
            <View testID="conflict" style={{ marginTop: 12, padding: 14, gap: 10, borderRadius: 16, backgroundColor: color.wash }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: color.strong }}>
                {found().entry ? `Changed in Jira meanwhile: ${describe(found().entry!)}` : "Deleted in Jira meanwhile"}
              </Text>
              <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
                <TextButton label={found().entry ? "Use Jira's" : "OK"} onPress={takeTheirs} />
                <If when={found().entry}>
                  <TextButton label="Save mine" onPress={() => void save(true)} />
                </If>
              </View>
            </View>
          )}
        </If>
      </View>
    </View>
  );
};
