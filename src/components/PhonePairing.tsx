import { Check, ChevronRight, ExternalLink, Loader2 } from "lucide-react";
import encodeQr from "qr";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PhoneLogin, PhonePairingStart, PhonePairingState } from "../../shared/phonePairing";
import { nativeApi } from "../api/native";
import { PHONE_APP_LINKS, type PhoneAppLinks } from "../domain/phoneApp";
import { APP_LOCALE } from "../utils/locale";
import { Button } from "./Button";
import { PhoneAppIntro } from "./PhoneAppIntro";
import { Switch } from "./Switch";

const PhoneCode = ({ code, label }: { code: string; label: string }) => {
  const { size, path } = useMemo(() => {
    const rows = encodeQr(code, "raw", { ecc: "medium", border: 2 });
    return {
      size: rows.length,
      path: rows.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? [`M${x} ${y}h1v1h-1z`] : []))).join("")
    };
  }, [code]);
  return (
    <svg className="phone-code" role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
      <path d={path} />
    </svg>
  );
};

/** A numbered step; without a number when it is the only one. */
const StepTitle = ({ step, isDone, children }: { step?: number; isDone?: boolean; children: ReactNode }) => (
  <h2 className="phone-step-title">
    {step && (
      <span className={isDone ? "is-done" : undefined} aria-hidden="true">
        {isDone ? <Check size={14} strokeWidth={2.4} /> : step}
      </span>
    )}
    {children}
  </h2>
);

const GetPhoneApp = ({ links }: { links: PhoneAppLinks }) => (
  <section className="phone-step">
    <StepTitle step={1}>Get the app</StepTitle>
    <div className="phone-get">
      <PhoneCode code={links.download} label="QR code that opens the download page" />
      <div>
        <p>Point the phone camera at the code. It opens the right store.</p>
        <a className="secondary-button" href={links.appStore} target="_blank" rel="noreferrer">
          App Store
          <ExternalLink size={15} />
        </a>
        <a className="secondary-button" href={links.googlePlay} target="_blank" rel="noreferrer">
          Google Play
          <ExternalLink size={15} />
        </a>
      </div>
    </div>
  </section>
);

const formatTime = (time: number) =>
  new Intl.DateTimeFormat(APP_LOCALE, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(time);

const RESULT: Partial<Record<PhonePairingState["status"], (device: string) => { title: string; detail: string }>> = {
  sent: (device) => ({ title: `Sent to ${device}`, detail: "The phone is signing in to Jira and shows the result." }),
  connected: (device) => ({ title: `${device} is connected`, detail: "It talks to Jira directly from now on." }),
  rejected: (device) => ({ title: `Jira did not accept the login on ${device}`, detail: "Check the Jira site and the token, then show a new code." }),
  blocked: () => ({ title: "Five wrong keys", detail: "The code no longer works. Show a new one to try again." }),
  expired: () => ({ title: "The code ran out", detail: "Show a new one when your phone is ready." })
};

interface PhonePairingProps {
  /** The login of this computer; the phone gets it unless it has a token of its own or Bitbucket is switched off. */
  login: PhoneLogin;
  tokenUrl: string;
  /** Where to download the phone app; without it the section only connects a phone. */
  links?: PhoneAppLinks;
}

/** Settings › Phone: where to get the phone app, and hands the Jira login to the phone app over the local network. */
export const PhonePairing = ({ login, tokenUrl, links = PHONE_APP_LINKS }: PhonePairingProps) => {
  const [phoneToken, setPhoneToken] = useState("");
  const [withBitbucket, setWithBitbucket] = useState(true);
  const [open, setOpen] = useState<PhonePairingStart>();
  const [state, setState] = useState<PhonePairingState>();
  const [isStarting, setIsStarting] = useState(false);
  const [problem, setProblem] = useState("");
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    const unsubscribe = nativeApi.onPhonePairingState(setState);
    return () => {
      isMounted.current = false;
      unsubscribe();
      void nativeApi.stopPhonePairing();
    };
  }, []);

  const start = async () => {
    setIsStarting(true);
    setProblem("");
    try {
      const pairing = await nativeApi.startPhonePairing({
        ...login,
        token: phoneToken.trim() || login.token,
        bitbucket: withBitbucket ? login.bitbucket : undefined
      });
      // Left while it was starting: nothing may keep listening.
      if (isMounted.current) setOpen(pairing);
      else await nativeApi.stopPhonePairing();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setProblem(message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ""));
    } finally {
      setIsStarting(false);
    }
  };

  const cancel = () => {
    setOpen(undefined);
    setState(undefined);
    void nativeApi.stopPhonePairing();
  };

  const device = state && "device" in state ? state.device : "";
  const result = open && state ? RESULT[state.status]?.(device) : undefined;
  const isPairing = open && !result;
  const isReady = Boolean(login.site && login.email && (phoneToken.trim() || login.token));

  const sendsBitbucket = Boolean(login.bitbucket && withBitbucket);
  const connectStep = links ? 2 : undefined;

  return (
    <div className="settings-panel phone-settings">
      {isPairing ? (
        <>
          {links && (
            <section className="phone-step is-compact">
              <StepTitle step={1} isDone>
                Get the app
              </StepTitle>
              <Button variant="ghost" onClick={cancel}>
                Show again
              </Button>
            </section>
          )}
          <section className="phone-pairing">
            <StepTitle step={connectStep}>Connect it to this computer</StepTitle>
            <div className="phone-pairing-code">
              {state?.status === "key" ? (
                <div className="phone-key" role="group" aria-label={`Key ${[...state.key].join(" ")}`}>
                  {[...state.key].map((letter, index) => (
                    <span key={index} aria-hidden="true">
                      {letter}
                    </span>
                  ))}
                </div>
              ) : (
                <PhoneCode code={open.code} label="Pairing QR code" />
              )}
            </div>
            <div className="phone-pairing-steps">
              <div role="status">
                {state?.status === "key" ? (
                  <>
                    <h3>Type this key on the phone</h3>
                    <p>The login leaves this computer only after the key matches.</p>
                  </>
                ) : (
                  <>
                    <ol>
                      <li>Open Yesterlog on the phone.</li>
                      <li>Choose Scan the code and point it here.</li>
                      <li>Type the four characters that appear here after the scan.</li>
                    </ol>
                    <p>Both devices need to be on the same Wi-Fi. The code holds no password or token.</p>
                  </>
                )}
              </div>
              <div className="phone-pairing-foot">
                <span>Works until {formatTime(open.expiresAt)}</span>
                <Button variant="secondary" onClick={cancel}>
                  Cancel
                </Button>
              </div>
            </div>
          </section>
        </>
      ) : (
        <>
          <PhoneAppIntro />
          <div className="phone-steps">
            {links && <GetPhoneApp links={links} />}
            <section className="phone-step">
              <StepTitle step={connectStep}>Connect it to this computer</StepTitle>
              {result ? (
                <p role="status">
                  <strong>{result.title}.</strong> {result.detail}
                </p>
              ) : (
                <p>
                  Open the app and choose Scan the code. Then type the four characters this screen shows. Both devices need to be on
                  the same Wi-Fi.
                </p>
              )}
              {problem && <p role="alert">{problem}</p>}
              {isReady ? (
                <p>Sends your Jira login{sendsBitbucket ? " and Bitbucket access" : ""} to the phone, encrypted.</p>
              ) : (
                <p>Fill in the Jira section first. The phone signs in with the same site and email.</p>
              )}
              <Button variant="primary" onClick={() => void start()} disabled={!isReady || isStarting}>
                {isStarting && <Loader2 className="spin" size={16} />}
                {result ? "Show a new code" : "Show code"}
              </Button>
            </section>
          </div>
        </>
      )}

      <div className="phone-options">
        <details>
          <summary>
            <ChevronRight size={14} aria-hidden="true" />
            What the phone gets
          </summary>
          <p>
            The phone gets your Jira site, email, token and weekly target
            {sendsBitbucket ? ", plus your Bitbucket email, token, workspace and repositories" : ""}. Drafts, private notes and AI
            settings stay on this computer.
          </p>
          {login.bitbucket && (
            <label className="switch-row">
              <span>
                <strong>Include Bitbucket</strong>
                <small>Hands over the Bitbucket token too, so the phone can suggest time from your commits and reviews.</small>
              </span>
              <Switch label="Include Bitbucket" checked={withBitbucket} disabled={Boolean(isPairing)} onCheckedChange={setWithBitbucket} />
            </label>
          )}
        </details>
        <details>
          <summary>
            <ChevronRight size={14} aria-hidden="true" />
            If you lose the phone
          </summary>
          <p>
            Give the phone a Jira token of its own before you connect it. Then you can revoke that token and this computer stays
            connected.
          </p>
          <label>
            <span>Jira token for the phone</span>
            <input
              type="password"
              placeholder="Same as this computer"
              value={phoneToken}
              onChange={(event) => setPhoneToken(event.target.value)}
              disabled={Boolean(isPairing)}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <a className="secondary-button" href={tokenUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={16} />
            Create API token
          </a>
        </details>
      </div>
    </div>
  );
};
