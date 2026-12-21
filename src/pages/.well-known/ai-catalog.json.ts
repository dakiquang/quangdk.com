import type { APIRoute } from "astro";
import { aiCatalog, discoveryResponse } from "../../lib/agent-discovery";

export const GET: APIRoute = ({ request }) => discoveryResponse(request, aiCatalog(), "application/ai-catalog+json");
