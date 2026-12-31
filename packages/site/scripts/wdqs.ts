// Shared helpers for the offline Wikidata Query Service (WDQS) fetch scripts.
//
// WDQS limits (per User-Agent + IP): 60s timeout per query, ~60s of processing
// time per minute, 5 parallel queries, 30 errors/minute. Going over returns
// HTTP 429, so the scripts run queries one at a time with a delay between them.

// Wikidata asks non-browser clients to send a descriptive User-Agent with
// contact info: https://meta.wikimedia.org/wiki/User-Agent_policy
// The repo URL counts as contact info; set WDQS_CONTACT (e.g. an email) to add
// more.
const CONTACT = ["https://github.com/mrkev/mexico", process.env.WDQS_CONTACT]
  .filter(Boolean)
  .join("; ");
export const USER_AGENT = `mexico-site/1.0 (${CONTACT})`;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * GET a SPARQL query URL and return the parsed JSON, retrying transient
 * failures (429 rate limit, 504 timeout, network errors).
 */
export async function fetchSparql(
  url: string,
  name: string,
  { retries, retryDelayMs }: { retries: number; retryDelayMs: number }
): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    let status: string;
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/sparql-results+json",
        },
      });
      if (res.ok) {
        return await res.json();
      }
      status = `HTTP ${res.status}`;
    } catch (err) {
      status = err instanceof Error ? err.message : String(err);
    }
    if (attempt > retries) {
      throw new Error(`${name}: ${status} (gave up after ${retries} retries)`);
    }
    console.warn(
      `  ${name}: ${status} — retry ${attempt}/${retries} in ${retryDelayMs / 1000}s`
    );
    await sleep(retryDelayMs);
  }
}
