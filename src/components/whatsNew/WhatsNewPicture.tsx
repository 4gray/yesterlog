import type { ReactNode } from "react";
import type { WhatsNewPictureId } from "../../domain/whatsNew";

/**
 * One picture per novelty: a close-up of the app itself on sample data, drawn
 * with the theme's own colors, so it fits all themes and needs no image files.
 * `npm run screenshots -- --whats-new` saves the same pictures as PNGs.
 */
const Ticket = ({ tone, id, hours, title, isNew }: { tone: number; id: string; hours: string; title: string; isNew?: boolean }) => (
  <div className={`wn-ticket wn-tone-${tone}${isNew ? " is-new" : ""}`}>
    <div>
      <i />
      <code>{id}</code>
      <b>{hours}</b>
    </div>
    <p>{title}</p>
  </div>
);

const PICTURES: Record<WhatsNewPictureId, () => ReactNode> = {
  refreshOnReturn: () => (
    <div className="wn-day">
      <div className="wn-day-head">
        <span>Wed</span>
        <strong>17</strong>
        <span>
          <b>6.5h</b> / 8h
        </span>
      </div>
      <div className="wn-day-bar">
        <i />
      </div>
      <Ticket tone={2} id="OPS-77" hours="1.5h" title="Call about the sync window" isNew />
      <Ticket tone={1} id="YLOG-204" hours="3h" title="Rework weekly progress" />
    </div>
  ),
  entryPreview: () => (
    <>
      <div className="wn-block is-short">WEB-88</div>
      <div className="wn-block is-tall" />
      <div className="wn-preview">
        <div>
          <code>WEB-88</code>
          <b>15m</b>
        </div>
        <strong>Tighten dashboard spacing</strong>
        <small>14:15–14:30</small>
        <p>Checked the new margins with design</p>
      </div>
      <svg className="wn-pointer" width="20" height="22" viewBox="0 0 20 22">
        <path d="M3 2l13 9.5-6 .9 3.3 6-2.6 1.4-3.2-6L3 18z" />
      </svg>
    </>
  ),
  loggedStandsOut: () => (
    <div className="wn-timeline">
      {["10", "11", "12", "13"].map((hour) => (
        <span key={hour}>{hour}</span>
      ))}
      <div className="wn-entry">
        <b>YLOG-204</b> Rework weekly progress
        <small>10:00–11:15</small>
      </div>
      <div className="wn-entry is-suggested">
        YLOG-377 <small>~40m</small>
      </div>
      <div className="wn-entry">
        <b>WEB-88</b> Tighten dashboard spacing
        <small>12:05–13:40</small>
      </div>
    </div>
  )
};

/** Decorative: the title and sentence next to it say the same in words. */
export const WhatsNewPicture = ({ id }: { id: WhatsNewPictureId }) => (
  <div className={`wn-picture wn-picture-${id}`} data-picture={id} aria-hidden="true">
    {PICTURES[id]()}
  </div>
);
