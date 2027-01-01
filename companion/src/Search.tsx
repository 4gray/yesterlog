import { cleanup, computed, effect, linkedSignal, Scroll, signal, Text, View } from "nsh";
import { Input } from "nsh/base";
import checkIcon from "../assets/check.svg";
import closeIcon from "../assets/close.svg";
import plusIcon from "../assets/plus.svg";
import searchIcon from "../assets/search.svg";
import { draft, logNow, nav, selectedDay, store } from "./app";
import { parseQuery, type Ticket } from "./ticketSearch";
import { dayName, duration, shiftDay, span } from "./time";
import type { Slot } from "./timeline";
import { Heading, Icon, IconButton, Notice, page, Pill, TextButton, TicketKey } from "./ui";
import { color } from "./theme";

interface Row {
  ticket: Ticket;
  detail?: string;
  /** What one tap logs, when the time is known. */
  slot?: Slot;
  note?: string;
}

export const Search = (props: { forDraft: boolean }) => {
  const text = signal("");
  const query = () => parseQuery(text());
  const asked = computed(() => {
    const { words } = query();
    return { words, client: store(), isLongEnough: words.some((word) => word.length > 1) };
  });
  // Each new question starts over.
  const far = linkedSignal<Ticket[]>(() => (asked(), []));
  const isUnreachable = linkedSignal(() => (asked(), false));
  const isAsking = linkedSignal(() => asked().isLongEnough);

  const day = () => (query().yesterday ? shiftDay(store().todayKey(), -1) : props.forDraft ? draft()!.dateKey : selectedDay());
  const slot = () => (query().minutes ? store().slotFor(day(), query().minutes) : undefined);

  // My own tickets answer at once and offline; the rest of Jira follows after a short pause in typing.
  effect(() => {
    const { words, client, isLongEnough } = asked();
    if (!isLongEnough) return;
    let isStale = false;
    const timer = setTimeout(async () => {
      try {
        const found = await client.findRemote(words);
        if (!isStale) far.set(found);
      } catch {
        if (!isStale) isUnreachable.set(true);
      } finally {
        if (!isStale) isAsking.set(false);
      }
    }, 300);
    cleanup(() => {
      isStale = true;
      clearTimeout(timer);
    });
  });

  const near = () => store().findLocal(query().words).slice(0, 8);
  const elsewhere = () => {
    const known = new Set(store().index().map((ticket) => ticket.key));
    return far().filter((ticket) => !known.has(ticket.key)).slice(0, 10);
  };
  const toRow = (ticket: Ticket): Row => ({ ticket, detail: ticket.status, slot: slot() });
  const groups = (): { name: string; rows: Row[] }[] => {
    if (query().words.length) {
      return [
        { name: "Your tickets", rows: near().map(toRow) },
        { name: "Everything in Jira", rows: elsewhere().map(toRow) }
      ].filter((group) => group.rows.length);
    }
    const forgotten = store()
      .open()
      .filter((item) => item.dateKey === day())
      .map((item): Row => ({
        ticket: { key: item.key, title: item.title, mine: true },
        detail: item.reason,
        slot: slot() ?? { start: item.start, length: item.length },
        note: item.note
      }));
    const taken = new Set(forgotten.map((row) => row.ticket.key));
    const recent = store().recent().filter((ticket) => !taken.has(ticket.key));
    return [
      { name: "Worked on, not logged", rows: forgotten },
      { name: "Recent", rows: recent.map(toRow) }
    ].filter((group) => group.rows.length);
  };

  const choose = ({ ticket, slot: known, note }: Row) => {
    const chosen = { key: ticket.key, title: ticket.title };
    if (props.forDraft) {
      draft.update((current) => current && { ...current, ticket: chosen });
      return nav.pop();
    }
    draft.set({ ticket: chosen, dateKey: day(), slot: known ?? store().slotFor(day(), 60), note: note ?? "" });
    nav.push({ name: "log" });
  };
  const logRow = (row: Row) => {
    void logNow(row.ticket, day(), row.slot!, row.note);
    text.set("");
  };

  return (
    <View style={{ ...page(), paddingBottom: "env(keyboard-inset-height)" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingTop: 8, paddingLeft: 16, paddingRight: 8 }}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingLeft: 16, paddingRight: 2, borderRadius: 24, backgroundColor: color.soft }}>
          <Icon src={searchIcon} />
          <Input
            testID="query"
            accessibilityLabel="Find a ticket"
            value={text()}
            onChange={({ value }) => {
              text.set(value);
              if (value) store().done.set(undefined);
            }}
            placeholder="45m 204, or a word"
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={{ flex: 1, minWidth: 0, height: 48, fontSize: 16, color: color.text, placeholderColor: color.muted, caretColor: color.accent }}
          />
          <If when={text().length > 0}>
            <IconButton src={closeIcon} label="Clear" onPress={() => text.set("")} />
          </If>
        </View>
        <TextButton label="Done" onPress={() => nav.pop()} />
      </View>

      <Scroll style={{ flex: 1 }} contentStyle={{ paddingHorizontal: 20, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <If
          when={store().done()}
          else={
            <Text testID="hint" style={{ marginTop: 12, paddingHorizontal: 2, fontSize: 13.5, color: color.muted, fontVariant: ["tabular-nums"] }}>
              {slot()
                ? `${duration(slot()!.length)} goes to ${dayName(day(), store().todayKey()).toLowerCase()}, ${span(slot()!.start, slot()!.length)}`
                : "Add a time, like 45m or 1h 30m, to log in one tap."}
            </Text>
          }
        >
          {(done) => (
            <View style={{ marginTop: 12 }}>
              <Notice icon={checkIcon} title={done().title} detail={done().detail}>
                <TextButton label="Undo" onPress={() => void done().undo().catch((error) => store().problem.set(String(error)))} />
              </Notice>
            </View>
          )}
        </If>

        <Each of={groups()} key={(group) => group.name}>
          {(group) => (
            <View style={{ marginTop: 18, gap: 8 }}>
              <Heading>{group().name}</Heading>
              <View>
                <Each of={group().rows} key={(row) => row.ticket.key}>
                  {(row) => (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderColor: color.line }}>
                      <View role="button" testID={`ticket:${row().ticket.key}`} onPress={() => choose(row())} activeStyle={{ opacity: 0.6 }} style={{ flex: 1, minWidth: 0, gap: 3, paddingVertical: 10, paddingLeft: 2 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                          <TicketKey value={row().ticket.key} />
                          <Text style={{ flex: 1, fontSize: 13, color: color.muted, numberOfLines: 1 }}>{row().detail ?? ""}</Text>
                        </View>
                        <Text style={{ fontSize: 15, color: color.text, numberOfLines: 1 }}>{row().ticket.title}</Text>
                      </View>
                      <If
                        when={!props.forDraft && row().slot}
                        else={
                          <View role="button" accessibilityLabel="Choose a time" onPress={() => choose(row())} activeStyle={{ opacity: 0.6 }} style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: color.accentSoft }}>
                            <Icon src={plusIcon} size={18} tint={color.accentText} />
                          </View>
                        }
                      >
                        <Pill id={`log:${row().ticket.key}`} label={`Log ${duration(row().slot?.length ?? 0)}`} onPress={() => logRow(row())} />
                      </If>
                    </View>
                  )}
                </Each>
              </View>
            </View>
          )}
        </Each>

        <If when={query().words.length > 0}>
          <Text style={{ marginTop: 18, paddingHorizontal: 2, fontSize: 14, color: color.muted }}>
            {isAsking()
              ? "Looking in Jira…"
              : isUnreachable()
                ? "No connection, showing your tickets only."
                : near().length + elsewhere().length === 0
                  ? "Nothing found. Try the ticket number or another word from the title."
                  : ""}
          </Text>
        </If>
      </Scroll>
    </View>
  );
};
