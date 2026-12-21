import type { APIRoute } from "astro";
import { discoveryPreflight, discoveryResponse, serverCard } from "../../../lib/agent-discovery";

// Same card at the well-known path some scanners and clients look for (Cloudflare serves its card here)
export const GET: APIRoute = ({ request }) => discoveryResponse(request, serverCard(), "application/mcp-server-card+json");
export const OPTIONS: APIRoute = () => discoveryPreflight();
