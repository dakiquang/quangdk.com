import type { APIRoute } from "astro";
import skills from "../../../data/agent-skills.json";
import { discoveryPreflight, discoveryResponse } from "../../../lib/agent-discovery";

// Refresh the list with `node scripts/update-agent-skills.mjs`
export const GET: APIRoute = ({ request }) =>
	discoveryResponse(request, { $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json", skills }, "application/json");
export const OPTIONS: APIRoute = () => discoveryPreflight();
