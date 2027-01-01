import { signal, Text, View, WebView } from "nsh";
import { AppSettings } from "nsh/mobile";
import closeIcon from "../assets/close.svg";
import { parsePairingCode } from "../../shared/phonePairing";
import { nav, useCode } from "./app";
import { scannerPage } from "./scannerPage";
import { IconButton, page } from "./ui";

const dark = { page: "#201f1c", camera: "#121110", text: "#f3f1ec", muted: "#a8a59d", button: "#33312d" };

const DarkButton = (props: { label: string; onPress: () => void }) => (
  <View
    role="button"
    onPress={() => props.onPress()}
    activeStyle={{ opacity: 0.6 }}
    style={{ height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: dark.button }}
  >
    <Text style={{ fontSize: 15, fontWeight: "600", color: dark.text }}>{props.label}</Text>
  </View>
);

/** The camera runs in a web view: Native Shell itself has no code scanner. */
export const Scan = () => {
  const problem = signal<string | undefined>(undefined);
  const isOther = signal(false);
  const canOpenSettings = signal(false);
  void AppSettings.available().then(canOpenSettings.set);
  /** Until then the web view is white. */
  const isCameraOn = signal(false);
  let isDone = false;

  const onMessage = ({ data }: { data: string }) => {
    if (isDone) return;
    const message = JSON.parse(data) as { text?: string; problem?: string; ready?: boolean };
    if (message.problem) return problem.set(message.problem);
    if (message.ready) return isCameraOn.set(true);
    const code = parsePairingCode(message.text ?? "");
    if (!code) return isOther.set(true);
    isDone = true;
    useCode(code);
  };

  return (
    <View style={{ ...page(), backgroundColor: dark.page, paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
      <View style={{ flex: 1, paddingTop: 8, paddingHorizontal: 20, gap: 18 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginRight: -10 }}>
            <Text role="header" style={{ flex: 1, fontSize: 25, fontWeight: "600", letterSpacing: -0.25, color: dark.text }}>Scan the code</Text>
            <IconButton src={closeIcon} label="Close" tint={dark.muted} onPress={() => nav.pop()} />
          </View>
          <Text style={{ fontSize: 15, color: dark.muted }}>In Yesterlog on your computer, open Settings › Phone. If it is missing, turn on Phone companion in Labs.</Text>
        </View>
        <View style={{ flex: 1, borderRadius: 24, overflow: "hidden", backgroundColor: dark.camera, justifyContent: "center" }}>
          <If
            when={!problem()}
            else={
              <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, color: dark.text, textAlign: "center", paddingHorizontal: 28 }}>
                {problem() === "NotAllowedError"
                  ? "Yesterlog may not use the camera. Allow it in the phone's settings, or enter the Jira details by hand."
                  : "There is no camera to scan with here. Enter the Jira details by hand."}
              </Text>
            }
          >
            <WebView
              html={scannerPage}
              baseUrl="https://localhost/"
              scrollable={false}
              incognito
              onMessage={onMessage}
              onError={() => problem.set("NotSupportedError")}
              style={{ flex: 1, backgroundColor: dark.camera }}
            />
            <If when={!isCameraOn()}>
              <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center", backgroundColor: dark.camera }}>
                <Text style={{ fontSize: 15, color: dark.muted, textAlign: "center" }}>Starting the camera…</Text>
              </View>
            </If>
          </If>
        </View>
        <If when={isOther()}>
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: dark.muted, textAlign: "center" }}>That is a different code. Look for the one in Yesterlog.</Text>
        </If>
        <If when={problem() === "NotAllowedError" && canOpenSettings()}>
          <DarkButton label="Open settings" onPress={() => void AppSettings.open()} />
        </If>
      </View>
    </View>
  );
};
