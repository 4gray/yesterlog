/**
 * Shared in-process concurrency bound for Bitbucket requests. Kept small on
 * purpose: Bitbucket's budget is hourly (1,000 repository-API requests for a
 * personal API token), so sync speed has to come from sending fewer requests,
 * not from sending them all at once.
 */
export const BITBUCKET_MAX_CONCURRENT_REQUESTS = 4;

let active = 0;
const waiting: Array<() => void> = [];
export async function withBitbucketSlot<T>(work: () => Promise<T>): Promise<T> {
  if (active >= BITBUCKET_MAX_CONCURRENT_REQUESTS) await new Promise<void>((resolve) => waiting.push(resolve));
  else active += 1;
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active -= 1;
  }
}
