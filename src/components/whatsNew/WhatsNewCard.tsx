import { X } from "lucide-react";
import { useState } from "react";
import { formatWhatsNewVersion, type WhatsNewRelease } from "../../domain/whatsNew";
import { Button } from "../Button";
import { WhatsNewPicture } from "./WhatsNewPicture";

interface WhatsNewCardProps {
  release: WhatsNewRelease;
  onClose: () => void;
  onShowAll: () => void;
}

/** The corner card after an update. Not a dialog: it takes no focus and blocks nothing. */
export const WhatsNewCard = ({ release, onClose, onShowAll }: WhatsNewCardProps) => {
  const [index, setIndex] = useState(0);
  const { items } = release;
  const item = items[index];
  const isLast = index === items.length - 1;
  const heading = `New in Yesterlog ${formatWhatsNewVersion(release.version)}`;

  return (
    <section className="whats-new-card" aria-label={heading}>
      <div className="whats-new-card-head">
        <span>{heading}</span>
        <Button variant="icon" onClick={onClose} aria-label="Close what's new">
          <X size={16} />
        </Button>
      </div>
      {item.picture && <WhatsNewPicture id={item.picture} />}
      <div className="whats-new-card-text" aria-live="polite">
        <h2>{item.title}</h2>
        <p>{item.text}</p>
      </div>
      <div className="whats-new-card-foot">
        {items.length > 1 && (
          <div className="whats-new-dots">
            {items.map(({ title }, position) => (
              <button
                key={title}
                type="button"
                aria-label={`${position + 1} of ${items.length}: ${title}`}
                aria-current={position === index ? "true" : undefined}
                onClick={() => setIndex(position)}
              />
            ))}
          </div>
        )}
        <Button variant="ghost" onClick={onShowAll}>
          All changes
        </Button>
        <Button variant="primary" onClick={isLast ? onClose : () => setIndex(index + 1)}>
          {isLast ? "Done" : "Next"}
        </Button>
      </div>
    </section>
  );
};
