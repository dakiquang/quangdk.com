import type { APIRoute } from "astro";
import { discoveryPreflight, discoveryResponse, serverCard } from "../../lib/agent-discovery";

// The MCP Server Card at <server-url>/server-card, the location SEP-2127 reserves
export const GET: APIRoute = ({ request }) => discoveryResponse(request, serverCard(), "application/mcp-server-card+json");
export const OPTIONS: APIRoute = () => discoveryPreflight();
