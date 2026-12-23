import type { VercelConfig } from "@vercel/config/v1";

export const config: VercelConfig = {
  git: {
    deploymentEnabled: {
      "dependabot/**": false,
      "renovate/**": false,
    },
  },
  relatedProjects: ["prj_fyAvupEssH3LO4OQFDWplinVFlaI"],
  crons: [
    {
      path: "/api/workflows/cars",
      schedule: "0 10 * * *",
    },
    {
      path: "/api/workflows/coe",
      schedule: "0 10 * * *",
    },
    {
      path: "/api/workflows/deregistrations",
      schedule: "0 10 * * *",
    },
    {
      path: "/api/workflows/coe-revalidation",
      schedule: "0 10 * * *",
    },
    {
      path: "/api/workflows/vehicle-population",
      schedule: "0 10 1 * *",
    },
    {
      path: "/api/workflows/car-population",
      schedule: "0 10 1 * *",
    },
    {
      path: "/api/workflows/ev-charging",
      schedule: "0 10 * * *",
    },
    {
      // After every ingest above: reads what they wrote and publishes the
      // month's single update once all four datasets have the month.
      path: "/api/workflows/monthly-update",
      schedule: "30 11 * * *",
    },
    {
      // After the cars run so newly registered makes are in the database.
      path: "/api/workflows/logos",
      schedule: "0 11 * * *",
    },
  ],
  // The platform validates `schedules` as an object keyed by name, as in
  // vercel.json, and rejects the array that @vercel/config 0.9.0 types it
  // as, so the object is cast to that type.
  schedules: {
    // Same-day COE results, every 10 minutes from 16:05 to 17:55 on
    // weekdays, after the 16:00 bidding close: LTA can take more than 45
    // minutes to finalise. On other days the run is a no-op. Keep the window
    // in step with lib/coe/results-window.ts.
    "coe-interim-results": {
      schedule: "5-55/10 16-17 * * 1-5",
      timezone: "Asia/Singapore",
      path: "/api/workflows/coe-interim-results",
      requestMethod: "GET",
    },
    // Live EV charger state from LTA DataMall, every three hours. 02:00 is the
    // first slot so no run lands at 00:00, when DataMall maintenance starts.
    "ev-charging-live": {
      schedule: "0 2-23/3 * * *",
      timezone: "Asia/Singapore",
      path: "/api/workflows/ev-charging-live",
      requestMethod: "GET",
    },
    // The social jobs below are schedules, not crons, so each can be
    // switched off while the pipeline is in development (`vercel schedules
    // disable <name>`), run by hand (`vercel schedules invoke <name>`), and
    // switched back on without a redeploy. A new schedule starts active in
    // production, so disable it straight after the first deploy.
    // After the cars ingest: renders the rolling top 10 race for a new
    // month as a social draft. Months that already have one are skipped.
    "social-rolling-race": {
      schedule: "0 19 * * *",
      timezone: "Asia/Singapore",
      path: "/api/workflows/social-rolling-race",
      requestMethod: "GET",
    },
    // After the cars ingest: Opus writes and Sandbox renders a post for a
    // new month as a social draft. Months that already have one are skipped.
    "social-generated": {
      schedule: "0 20 * * *",
      timezone: "Asia/Singapore",
      path: "/api/workflows/social-generated",
      requestMethod: "GET",
    },
    // Evergreen filler: Opus writes and Sandbox renders the PARF rebate post
    // as a social draft, skipped while an earlier one is not archived.
    "social-evergreen": {
      schedule: "0 20 * * 1",
      timezone: "Asia/Singapore",
      path: "/api/workflows/social-evergreen",
      requestMethod: "GET",
    },
    // Publishes the oldest approved post to Instagram, one a day. A path
    // schedule sends POST with CRON_SECRET; Hobby jitter puts it at
    // 20:00–20:15 SGT.
    "social-publish": {
      schedule: "0 20 * * *",
      timezone: "Asia/Singapore",
      path: "/api/workflows/social-publish",
    },
  } as unknown as VercelConfig["schedules"],
  regions: ["sin1"],
};
