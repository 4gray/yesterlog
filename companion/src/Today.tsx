import { Scroll, Text, View } from "nsh";
import { DEFAULT_SETTINGS } from "../../src/domain/week";
import { addDays, fromLocalDateKey, SHORT_WEEKDAY_LABELS, startOfWeekMonday, toLocalDateKey } from "../../src/utils/date";
import checkIcon from "../assets/check.svg";
import cloudIcon from "../assets/cloud.svg";
import gearIcon from "../assets/gear.svg";
import plusIcon from "../assets/plus.svg";
import searchIcon from "../assets/search.svg";
import { draft, logNow, nav, selectedDay, store } from "./app";
import type { Block } from "./store";
import { dayName, duration, span } from "./time";
import { color, Heading, Icon, IconButton, Notice, page, Pill, TextButton, TicketKey } from "./ui";

const TARGET = (DEFAULT_SETTINGS.weeklyTargetHours / 5) * 60;
const BAR = 56;

const minutesOn = (dateKey: string) => store().dayBlocks(dateKey).reduce((sum, block) => sum + block.length, 0);

const weekOf = (dateKey: string) => {
  const monday = startOfWeekMonday(fromLocalDateKey(dateKey));
  const days = [0, 1, 2, 3, 4].map((offset) => toLocalDateKey(addDays(monday, offset)));
  // A weekend has no column of its own unless it is the day being looked at.
  return days.includes(dateKey) ? days : [...days.slice(1), dateKey];
};

const DayBar = (props: { dateKey: string }) => {
  const isOn = () => selectedDay() === props.dateKey;
  const date = fromLocalDateKey(props.dateKey);
  const label = `${SHORT_WEEKDAY_LABELS[(date.getDay() + 6) % 7]} ${date.getDate()}`;
  return (
    <View
      role="button"
      testID={`day:${props.dateKey}`}
      accessibilityLabel={`${label}, ${duration(minutesOn(props.dateKey))} logged`}
      accessibilityState={{ selected: isOn() }}
      onPress={() => selectedDay.set(props.dateKey)}
      style={{ flex: 1, alignItems: "center", gap: 7, paddingTop: 10, paddingBottom: 8, borderRadius: 16, backgroundColor: isOn() ? color.accentSoft : "transparent" }}
    >
      <View style={{ width: 26, height: BAR, justifyContent: "flex-end", borderRadius: 7, overflow: "hidden", backgroundColor: isOn() ? color.card : color.line }}>
        <View style={{ height: Math.min(BAR, (minutesOn(props.dateKey) / TARGET) * BAR), borderRadius: 7, backgroundColor: color.accent }} />
      </View>
      <Text style={{ fontSize: 13, fontWeight: isOn() ? "600" : "500", color: isOn() ? color.strong : color.muted, fontVariant: ["tabular-nums"] }}>{label}</Text>
    </View>
  );
};

const openBlock = (block: Block) => {
  draft.set({
    ticket: { key: block.key, title: block.title },
    dateKey: toLocalDateKey(new Date((block.entry ?? block.pending)!.started)),
    slot: { start: block.start, length: block.length },
    note: (block.entry ?? block.pending)!.comment ?? "",
    editing: block
  });
  nav.push({ name: "log" });
};

const LoggedRow = (props: { block: Block }) => (
  <View
    role="button"
    onPress={() => openBlock(props.block)}
    activeStyle={{ opacity: 0.6 }}
    style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 9, paddingHorizontal: 2, borderTopWidth: 1, borderColor: color.line }}
  >
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 14.5, color: color.text, numberOfLines: 1 }}>{props.block.title}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginTop: 2 }}>
        <TicketKey value={props.block.key} />
        <Text style={{ fontSize: 13, color: color.muted, fontVariant: ["tabular-nums"] }}>{span(props.block.start, props.block.length)}</Text>
      </View>
      {props.block.pending?.problem ? (
        <Text style={{ fontSize: 13, color: color.owed, marginTop: 2 }}>{props.block.pending.problem}</Text>
      ) : null}
    </View>
    {props.block.pending ? (
      <Text style={{ fontSize: 13, color: color.owed }}>{props.block.pending.problem ? "Not accepted" : "Waiting"}</Text>
    ) : null}
    <Text style={{ fontSize: 14.5, fontWeight: "600", color: color.strong, fontVariant: ["tabular-nums"] }}>{duration(props.block.length)}</Text>
  </View>
);

const startLog = () => {
  const current = store();
  const suggested = current.open().find((item) => item.dateKey === selectedDay());
  const ticket = suggested ?? current.recent()[0] ?? current.index()[0];
  if (!ticket) return nav.push({ name: "search", forDraft: false });
  draft.set({
    ticket: { key: ticket.key, title: ticket.title },
    dateKey: selectedDay(),
    slot: suggested ? { start: suggested.start, length: suggested.length } : current.slotFor(selectedDay(), 60),
    note: suggested?.note ?? ""
  });
  nav.push({ name: "log" });
};

const syncedText = () => {
  const { loadedAt, isLoading } = store();
  if (isLoading()) return "Updating…";
  const time = loadedAt();
  return time ? `Updated ${new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "";
};

export const Today = () => {
  const day = () => selectedDay();
  const logged = () => minutesOn(day());
  const left = () => Math.max(0, TARGET - logged());
  const suggestions = () => store().open().filter((item) => item.dateKey === day());
  return (
    <View style={page}>
      <Scroll
        style={{ flex: 1 }}
        contentStyle={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 24 }}
        refreshing={store().isLoading()}
        onRefresh={() => void store().refresh()}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -10 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 9 }}>
            <Text role="header" style={{ fontSize: 25, fontWeight: "600", letterSpacing: -0.25, color: color.strong }}>
              {fromLocalDateKey(day()).toLocaleDateString("en-US", { weekday: "long" })}
            </Text>
            <Text style={{ fontSize: 15, color: color.muted }}>
              {fromLocalDateKey(day()).toLocaleDateString("en-US", { month: "long", day: "numeric" })}
            </Text>
          </View>
          <IconButton src={gearIcon} label="Settings" onPress={() => nav.push({ name: "settings" })} />
        </View>

        <View style={{ flexDirection: "row", gap: 4, marginTop: 8, marginHorizontal: -6 }}>
          <Each of={weekOf(store().todayKey())}>{(dateKey) => <DayBar dateKey={dateKey()} />}</Each>
        </View>

        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 12, paddingHorizontal: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 5 }}>
            <Text testID="logged" style={{ fontSize: 16, fontWeight: "600", color: color.strong, fontVariant: ["tabular-nums"] }}>{duration(logged())}</Text>
            <Text style={{ fontSize: 16, color: color.muted }}>of {duration(TARGET)}</Text>
          </View>
          <Text testID="left" style={{ fontSize: 16, fontWeight: "600", color: left() ? color.owed : color.accent, fontVariant: ["tabular-nums"] }}>
            {left() ? `${duration(left())} to log` : "All logged"}
          </Text>
        </View>

        <If when={store().needsSignIn()}>
          <View style={{ marginTop: 14 }}>
            <Notice title="Jira needs you to sign in again" detail="Nothing is lost, waiting entries stay here.">
              <TextButton label="Sign in" onPress={() => nav.push({ name: "settings" })} />
            </Notice>
          </View>
        </If>
        <If when={!store().needsSignIn() && store().waiting().some((item) => !item.problem)}>
          <View style={{ marginTop: 14 }} testID="waiting">
            <Notice
              icon={cloudIcon}
              title={`${store().waiting().length === 1 ? "1 entry is" : `${store().waiting().length} entries are`} waiting for a connection`}
              detail="Saved on this phone, sent to Jira by itself."
            />
          </View>
        </If>
        <If when={store().done()}>
          {(done) => (
            <View style={{ marginTop: 14 }}>
              <Notice icon={checkIcon} title={done().title} detail={done().detail}>
                <TextButton label="Undo" onPress={() => void done().undo().catch((error) => store().problem.set(String(error)))} />
              </Notice>
            </View>
          )}
        </If>
        <If when={store().problem() && !store().needsSignIn()}>
          <Text style={{ marginTop: 12, paddingHorizontal: 2, fontSize: 13.5, color: color.muted }}>
            {store().loadedAt() ? "Jira can't be reached, showing the last known state." : `Jira can't be reached: ${store().problem()}`}
          </Text>
        </If>

        <If when={suggestions().length > 0}>
          <View style={{ marginTop: 18, gap: 8 }}>
            <Heading>Suggested</Heading>
            <Each of={suggestions()} key={(item) => item.key}>
              {(item) => (
                <View style={{ gap: 10, paddingVertical: 13, paddingHorizontal: 14, borderRadius: 16, backgroundColor: color.card, boxShadow: "0 1px 2px rgba(60,54,40,0.10)" }}>
                  <View style={{ gap: 4 }}>
                    <TicketKey value={item().key} />
                    <Text style={{ fontSize: 15, fontWeight: "500", color: color.strong, numberOfLines: 1 }}>{item().title}</Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 13, color: color.muted, fontVariant: ["tabular-nums"] }}>{span(item().start, item().length)}</Text>
                      <Text style={{ fontSize: 13, color: color.muted, numberOfLines: 1 }}>{item().reason}</Text>
                    </View>
                    <Pill label={`Log ${duration(item().length)}`} onPress={() => void logNow(item(), item().dateKey, item(), item().note)} />
                  </View>
                </View>
              )}
            </Each>
          </View>
        </If>

        <View style={{ marginTop: 18, gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <Heading>Logged</Heading>
            <Text style={{ fontSize: 13, color: color.muted, paddingRight: 2, fontVariant: ["tabular-nums"] }}>{syncedText()}</Text>
          </View>
          <View>
            <Each of={store().dayBlocks(day())} key={(block) => block.id}>{(block) => <LoggedRow block={block()} />}</Each>
            <If when={store().dayBlocks(day()).length === 0}>
              <Text style={{ paddingVertical: 12, paddingHorizontal: 2, fontSize: 15, color: color.muted }}>
                {`Nothing logged ${dayName(day(), store().todayKey()) === "Today" ? "today" : "on this day"} yet.`}
              </Text>
            </If>
          </View>
        </View>
      </Scroll>

      <View style={{ flexDirection: "row", gap: 8, paddingTop: 12, paddingHorizontal: 16, paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)", borderTopWidth: 1, borderColor: color.line }}>
        <View
          role="button"
          onPress={() => nav.push({ name: "search", forDraft: false })}
          activeStyle={{ opacity: 0.6 }}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 52, paddingHorizontal: 18, borderRadius: 26, backgroundColor: color.soft }}
        >
          <Icon src={searchIcon} />
          <Text style={{ fontSize: 15, color: color.muted }}>Find a ticket</Text>
        </View>
        <View
          role="button"
          onPress={startLog}
          activeStyle={{ opacity: 0.8 }}
          style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 52, paddingLeft: 16, paddingRight: 20, borderRadius: 26, backgroundColor: color.accent }}
        >
          <Icon src={plusIcon} size={18} tint="#ffffff" />
          <Text style={{ fontSize: 15, fontWeight: "600", color: "#ffffff" }}>Log time</Text>
        </View>
      </View>
    </View>
  );
};
