import { WORKFLOW_REGION } from "@web/config/workflow";
import { socialPublishWorkflow } from "@web/workflows/social-publish";
import { start } from "workflow/api";

// Called by the `social-publish` schedule in vercel.ts. Path schedules send
// POST with the CRON_SECRET bearer token.
export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const run = await start(socialPublishWorkflow, {
    region: WORKFLOW_REGION,
  });

  return Response.json(
    { message: "Workflow started", runId: run.runId },
    { headers: { "X-Run-Id": run.runId } },
  );
}
