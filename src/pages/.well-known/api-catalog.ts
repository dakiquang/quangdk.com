import type { APIRoute } from "astro";
import { apiCatalog, discoveryPreflight, discoveryResponse } from "../../lib/agent-discovery";

export const GET: APIRoute = ({ request }) =>
	discoveryResponse(request, apiCatalog(), 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"');
export const OPTIONS: APIRoute = () => discoveryPreflight();
