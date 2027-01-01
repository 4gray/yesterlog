import { FileText, X } from "lucide-react";
import { useState } from "react";
import { formatWhatsNewVersion, type WhatsNewRelease } from "../../domain/whatsNew";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { WhatsNewPicture } from "./WhatsNewPicture";

interface WhatsNewDialogProps {
  /** Newest first. */
  releases: WhatsNewRelease[];
  onClose: () => void;
  onShowReleaseNotes: (version: string) => void;
}

/** Settings › About › What's new: the same novelties for every version, plus the small changes. */
export const WhatsNewDialog = ({ releases, onClose, onShowReleaseNotes }: WhatsNewDialogProps) => {
  const [version, setVersion] = useState(releases[0]?.version);
  const release = releases.find((candidate) => candidate.version === version);

  return (
    <Modal label="What's new" onClose={onClose} panelClassName="whats-new-panel">
      <div className="modal-head">
        <span className="modal-title">What's new</span>
        <Button variant="icon" onClick={onClose} aria-label="Close what's new">
          <X size={16} />
        </Button>
      </div>
      <div className="whats-new-body">
        <nav className="whats-new-versions" aria-label="Versions">
          {releases.map((candidate) => (
            <button
              key={candidate.version}
              type="button"
              aria-current={candidate === release ? "true" : undefined}
              onClick={() => setVersion(candidate.version)}
            >
              <strong>{formatWhatsNewVersion(candidate.version)}</strong>
              <span>{candidate.summary}</span>
            </button>
          ))}
        </nav>
        {release && (
          <div className="whats-new-items" key={release.version}>
            {release.items.map((item) => (
              <article key={item.title}>
                {item.picture && <WhatsNewPicture id={item.picture} />}
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
            <section>
              {release.also.length > 0 && (
                <>
                  <h3>Also in this version</h3>
                  <ul>
                    {release.also.map((change) => (
                      <li key={change}>{change}</li>
                    ))}
                  </ul>
                </>
              )}
              <Button variant="secondary" onClick={() => onShowReleaseNotes(release.version)}>
                <FileText size={16} />
                Full release notes
              </Button>
            </section>
          </div>
        )}
      </div>
    </Modal>
  );
};
