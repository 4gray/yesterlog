/** Ticket text shown by the hover card in the demo, where there is no Jira to ask. */
export const DEMO_DESCRIPTIONS: Record<string, string> = {
  "YLOG-204":
    "The progress bar counts skipped days against the week, so a vacation Friday looks like missing time.\n\nSpread the target over the days that are left and show the same number in Week, Month and Reports.",
  "YLOG-401":
    "Tab should move from the ticket to the duration, then to the note. Today it jumps to the close button after the ticket is picked.",
  "WEB-88": "Cards sit 4px closer on the dashboard than in the rest of the app. Align them to the shared grid before we take new screenshots.",
  "OPS-77":
    "Worklogs edited in Jira after the last sync stay stale for up to a day. Find out why the sync window skips them and add a regression test.",
  "YLOG-328": "Requests without a valid session should be rejected before they reach the handlers. Add the middleware and cover expired tokens.",
  "YLOG-377": "Large result sets repeat rows between pages. Move to a cursor based on the created date and the ID.",
  "YLOG-410": "A restart in the middle of a batch loses jobs. Drain the queue before shutdown and requeue whatever did not finish."
};
