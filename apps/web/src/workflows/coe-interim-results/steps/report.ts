// Server-side capture goes straight to PostHog's capture API: apps/web has no
// server PostHog client, and one event does not warrant adding posthog-node.
const POSTHOG_CAPTURE_URL = "https://eu.i.posthog.com/i/v0/e/";

const PARSE_FAILED_EVENT = "coe_interim_results_parse_failed";

/**
 * Sends a PostHog event when the OneMotoring page has a closing heading but
 * cannot be read, so a PostHog alert can flag a layout change.
 */
export const reportParseFailure = (check: string, message: string) =>
  captureEvent(PARSE_FAILED_EVENT, "coe-interim-results", { check, message });

/**
 * Sends one PostHog event from a workflow, for a PostHog alert to act on.
 * Never throws: a failed report must not hide the failure it is reporting.
 */
export const captureEvent = async (
  event: string,
  workflow: string,
  properties: Record<string, unknown>,
): Promise<void> => {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  if (!token) {
    console.warn(`[${workflow}] No PostHog token; ${event} not reported`);
    return;
  }

  try {
    const response = await fetch(POSTHOG_CAPTURE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: token,
        event,
        distinct_id: `workflow:${workflow}`,
        properties,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error(
        `[${workflow}] PostHog capture failed: HTTP ${response.status}`,
      );
    }
  } catch (error) {
    console.error(`[${workflow}] PostHog capture failed:`, error);
  }
};
