import type { APIRoute } from "astro";
import { discoveryPreflight, discoveryResponse, poppy } from "../../lib/agent-discovery";

export const GET: APIRoute = ({ request }) => discoveryResponse(request, poppy(), "application/json");
export const OPTIONS: APIRoute = () => discoveryPreflight();
