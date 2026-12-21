import type { APIRoute } from "astro";
import { discoveryResponse, poppy } from "../../lib/agent-discovery";

export const GET: APIRoute = ({ request }) => discoveryResponse(request, poppy(), "application/json");
