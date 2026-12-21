import type { APIRoute } from "astro";
import { aiCatalog, discoveryPreflight, discoveryResponse } from "../../lib/agent-discovery";

export const GET: APIRoute = ({ request }) => discoveryResponse(request, aiCatalog(), "application/ai-catalog+json");
export const OPTIONS: APIRoute = () => discoveryPreflight();
