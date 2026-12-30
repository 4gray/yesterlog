export interface Ticket {
  key: string;
  title: string;
  status?: string;
  /** Assigned to me or worked on by me lately; ranked above the rest of Jira. */
  mine: boolean;
  /** ISO time of my latest worklog on it, when there is one. */
  lastLogged?: string;
}

export interface Query {
  words: string[];
  minutes: number;
  yesterday: boolean;
}

/** "45m 204", "1h 30m dashboard yesterday", "1.5h web", "2ч sync вчера". */
export const parseQuery = (text: string): Query => {
  let minutes = 0;
  let yesterday = false;
  const rest = ` ${text.toLowerCase()} `
    .replace(/\s(\d+(?:[.,]\d+)?)\s*(?:h|ч)\s*(?:(\d{1,2})\s*(?:m|м)?)?(?=\s)/, (_, hours: string, extra?: string) => {
      minutes += Math.round(parseFloat(hours.replace(",", ".")) * 60) + (extra ? Number(extra) : 0);
      return " ";
    })
    .replace(/\s(\d+)\s*(?:min|m|мин|м)(?=\s)/, (_, extra: string) => {
      minutes += Number(extra);
      return " ";
    })
    .replace(/\s(?:yesterday|вчера)(?=\s)/, () => {
      yesterday = true;
      return " ";
    });
  return { words: rest.split(/[\s-]+/).filter(Boolean), minutes: minutes <= 24 * 60 ? minutes : 0, yesterday };
};

/** Equal but for one missing, extra, wrong or swapped letter. */
const oneTypoApart = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let same = 0;
  while (same < a.length && a[same] === b[same]) same += 1;
  const x = a.slice(same);
  const y = b.slice(same);
  return (
    x.slice(1) === y ||
    x === y.slice(1) ||
    x.slice(1) === y.slice(1) ||
    (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
  );
};

const scoreWord = (word: string, project: string, number: string, title: string[]) => {
  if (number === word) return 9;
  if (/^\d+$/.test(word) && number.startsWith(word)) return 6;
  if (title.some((part) => part.startsWith(word))) return 5;
  if (project.startsWith(word)) return 4;
  const isNear = (part: string) => oneTypoApart(word, part) || oneTypoApart(word, part.slice(0, word.length));
  return word.length > 3 && title.some(isNear) ? 2 : 0;
};

const score = (words: string[], ticket: Ticket) => {
  const [project, number = ""] = ticket.key.toLowerCase().split("-");
  const title = ticket.title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let sum = 0;
  for (const word of words) {
    const points = scoreWord(word, project, number, title);
    if (!points) return 0;
    sum += points;
  }
  return sum;
};

/** Every word has to match; my own tickets come first among equals, the latest worked on before the others. */
export const rankTickets = (words: string[], tickets: Ticket[]) =>
  words.length === 0
    ? []
    : tickets
        .map((ticket) => ({ ticket, points: score(words, ticket) }))
        .filter(({ points }) => points > 0)
        .sort(
          (a, b) =>
            Number(b.ticket.mine) - Number(a.ticket.mine) ||
            b.points - a.points ||
            (b.ticket.lastLogged ?? "").localeCompare(a.ticket.lastLogged ?? "")
        )
        .map(({ ticket }) => ticket);

/**
 * JQL for what the phone does not hold itself. Jira matches whole words unless a
 * word ends in `*`, so without it nothing shows until the last letter is typed.
 */
export const ticketJql = (words: string[], projects: string[]) => {
  const safe = words.map((word) => word.replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean);
  if (!safe.length) return undefined;
  const clauses: string[] = [];
  const texts = safe.map((word) => `summary ~ "${word}*"`);
  clauses.push(`(${texts.join(" AND ")})`);
  const [first, second] = safe;
  if (safe.length === 2 && /^[a-z][a-z0-9_]+$/.test(first) && /^\d+$/.test(second)) {
    clauses.unshift(`issuekey = "${first.toUpperCase()}-${second}"`);
  } else if (safe.length === 1 && /^\d+$/.test(first) && projects.length) {
    clauses.unshift(`issuekey in (${projects.map((project) => `"${project}-${first}"`).join(", ")})`);
  }
  return `${clauses.join(" OR ")} ORDER BY updated DESC`;
};
