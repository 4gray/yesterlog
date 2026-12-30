import { Image, Text, View, type ImageAsset, type JSX } from "nsh";
import mono from "../assets/ibm-plex-mono-latin-400-normal.woff2";
import sans from "../assets/archivo-latin-wght-normal.woff2";

/** The desktop app's calm light theme. */
export const color = {
  page: "#f8f7f4",
  card: "#ffffff",
  soft: "#f0efea",
  line: "#e4e2dc",
  strong: "#1f1e1b",
  text: "#2f2e2a",
  muted: "#6a6861",
  accent: "#4f6b55",
  accentSoft: "#dfe8df",
  wash: "#eef2ec",
  owed: "#a8552f"
};

export { mono, sans };

const PROJECTS = [
  { dot: "#8fcfc5", ink: "#2f7d72" },
  { dot: "#9db1ea", ink: "#4a66b8" },
  { dot: "#c1b0ec", ink: "#7359b8" },
  { dot: "#e6c98e", ink: "#8a6420" },
  { dot: "#eeb3c3", ink: "#b04f6c" }
];

export const projectColor = (key: string) => {
  const project = key.split("-")[0];
  let hash = 0;
  for (const letter of project) hash = (hash * 29 + letter.charCodeAt(0)) % 9973;
  return PROJECTS[hash % PROJECTS.length];
};

export const Icon = (props: { src: ImageAsset; size?: number; tint?: string }) => (
  <Image src={props.src} style={{ width: props.size ?? 20, height: props.size ?? 20, tintColor: props.tint ?? color.muted }} />
);

export const IconButton = (props: { src: ImageAsset; label: string; tint?: string; disabled?: boolean; onPress: () => void }) => (
  <View
    role="button"
    accessibilityLabel={props.label}
    disabled={props.disabled}
    onPress={() => props.onPress()}
    activeStyle={{ backgroundColor: color.line }}
    disabledStyle={{ opacity: 0.35 }}
    style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" }}
  >
    <Icon src={props.src} tint={props.tint} />
  </View>
);

export const Pill = (props: { label: string; id?: string; strong?: boolean; disabled?: boolean; onPress: () => void }) => (
  <View
    role="button"
    testID={props.id}
    disabled={props.disabled}
    onPress={() => props.onPress()}
    activeStyle={{ opacity: 0.6 }}
    disabledStyle={{ opacity: 0.45 }}
    style={{
      height: 44,
      paddingHorizontal: 16,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: props.strong ? color.accent : color.accentSoft
    }}
  >
    <Text style={{ fontSize: 14, fontWeight: "600", color: props.strong ? "#ffffff" : color.accent, fontVariant: ["tabular-nums"] }}>
      {props.label}
    </Text>
  </View>
);

export const TicketKey = (props: { value: string }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: projectColor(props.value).dot }} />
    <Text style={{ fontFamily: mono, fontSize: 12.5, color: projectColor(props.value).ink, numberOfLines: 1 }}>{props.value}</Text>
  </View>
);

export const Heading = (props: { children: string }) => (
  <Text role="header" style={{ fontSize: 14, fontWeight: "600", color: color.muted, paddingHorizontal: 2 }}>
    {props.children}
  </Text>
);

export const Notice = (props: { title: string; detail?: string; icon?: ImageAsset; children?: JSX.Element }) => (
  <View
    accessibilityLiveRegion="polite"
    style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56, paddingVertical: 6, paddingLeft: 14, paddingRight: 6, borderRadius: 16, backgroundColor: color.wash }}
  >
    {props.icon ? <Icon src={props.icon} size={18} tint={color.accent} /> : null}
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: color.strong }}>{props.title}</Text>
      {props.detail ? <Text style={{ fontSize: 13, color: color.muted, marginTop: 1 }}>{props.detail}</Text> : null}
    </View>
    {props.children}
  </View>
);

export const TextButton = (props: { label: string; danger?: boolean; onPress: () => void }) => (
  <View role="button" onPress={() => props.onPress()} activeStyle={{ opacity: 0.5 }} style={{ height: 44, paddingHorizontal: 14, justifyContent: "center" }}>
    <Text style={{ fontSize: 14, fontWeight: "600", color: props.danger ? color.owed : color.accent }}>{props.label}</Text>
  </View>
);

export const page = {
  flex: 1,
  backgroundColor: color.page,
  paddingTop: "env(safe-area-inset-top)"
} as const;
