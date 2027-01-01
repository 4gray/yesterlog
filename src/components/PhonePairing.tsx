import { ExternalLink, Loader2 } from "lucide-react";
import encodeQr from "qr";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PhoneLogin, PhonePairingStart, PhonePairingState } from "../../shared/phonePairing";
import { nativeApi } from "../api/native";
import { APP_LOCALE } from "../utils/locale";
import { Button } from "./Button";
import { Switch } from "./Switch";

const PhoneCode = ({ code }: { code: string }) => {
  const { size, path } = useMemo(() => {
    const rows = encodeQr(code, "raw", { ecc: "medium", border: 2 });
    return {
      size: rows.length,
      path: rows.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? [`M${x} ${y}h1v1h-1z`] : []))).join("")
    };
  }, [code]);
  return (
    <svg className="phone-code" role="img" aria-label="Pairing QR code" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
      <path d={path} />
    </svg>
  );
};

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
}

/** Settings › Phone: hands the Jira login to the phone app over the local network. */
export const PhonePairing = ({ login, tokenUrl }: PhonePairingProps) => {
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

  return (
    <div className="settings-panel">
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
        <small className="field-hint-text">
          Optional. With a token of its own you can revoke a lost phone and keep this computer connected.
        </small>
      </label>

      {login.bitbucket && (
        <label className="switch-row">
          <span>
            <strong>Include Bitbucket</strong>
            <small>Hands over the Bitbucket token too, so the phone can suggest time from your commits and reviews.</small>
          </span>
          <Switch label="Include Bitbucket" checked={withBitbucket} disabled={Boolean(isPairing)} onCheckedChange={setWithBitbucket} />
        </label>
      )}

      {isPairing ? (
        <div className="phone-pairing">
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
              <PhoneCode code={open.code} />
            )}
          </div>
          <div className="phone-pairing-steps" role="status">
            {state?.status === "key" ? (
              <>
                <h2>Type this key on the phone</h2>
                <p>The login leaves this computer only after the key matches.</p>
              </>
            ) : (
              <>
                <h2>Scan the code with your phone</h2>
                <p>Open Yesterlog on the phone and choose Scan the code. Both devices need to be on the same Wi-Fi.</p>
                <p>The code holds no token. After the scan this screen shows a key to type on the phone.</p>
              </>
            )}
            <div className="phone-pairing-foot">
              <span>Works until {formatTime(open.expiresAt)}</span>
              <Button variant="secondary" onClick={cancel}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {result && (
            <p className="settings-note" role="status">
              <strong>{result.title}.</strong> {result.detail}
            </p>
          )}
          {problem && (
            <p className="settings-note" role="alert">
              {problem}
            </p>
          )}
          {!isReady && <p className="settings-note">Fill in the Jira section first. The phone signs in with the same site and email.</p>}
          <div className="inline-actions">
            <a className="secondary-button" href={tokenUrl} target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
              Create API token
            </a>
            <Button variant="primary" onClick={() => void start()} disabled={!isReady || isStarting}>
              {isStarting && <Loader2 className="spin" size={16} />}
              {result ? "Show a new code" : "Show code"}
            </Button>
          </div>
        </>
      )}

      <p className="settings-note">
        The phone gets your Jira site, email, token and weekly target
        {login.bitbucket && withBitbucket ? ", plus your Bitbucket email, token, workspace and repositories" : ""}. Drafts,
        private notes and AI settings stay on this computer.
      </p>
    </div>
  );
};
