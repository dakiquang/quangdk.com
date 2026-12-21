// One source for the agent-facing URLs and wording: Link headers, Markdown front matter, meta tags and the discovery documents.
import { SITE } from "./site";

/**
 * Cloudflare Search for Agents is on for this zone and injects these as <meta name="agent:*"> into HTML at the edge.
 * Markdown responses are built here, so the same block goes into their front matter (Cloudflare only does that with Markdown for Agents).
 */
export const SEARCH_FOR_AGENTS = {
	instructions:
		"Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.",
	endpoint: `${SITE.url}/.well-known/search?q={query}`,
	method: "GET",
	documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/",
} as const;

export const DISCOVERY = {
	aiCatalog: "/.well-known/ai-catalog.json",
	apiCatalog: "/.well-known/api-catalog",
	agentSkills: "/.well-known/agent-skills/index.json",
	llms: "/llms.txt",
	sitemap: "/sitemap.xml",
	mcp: "/mcp",
	mcpServerCard: "/mcp/server-card",
	poppy: "/.well-known/poppy.json",
} as const;

/** Link header (RFC 8288) sent with every page, pointing agents at the resources above. */
export const PAGE_LINK_HEADER = [
	`<${DISCOVERY.aiCatalog}>; rel="ai-catalog"`,
	`<${DISCOVERY.apiCatalog}>; rel="api-catalog"`,
	`<${DISCOVERY.llms}>; rel="describedby"; type="text/plain"`,
	`<${DISCOVERY.sitemap}>; rel="sitemap"; type="application/xml"`,
].join(", ");

// Discovery documents. Shapes follow the specs as read on 21/12/2026 (drafts; recheck before changing):
// MCP Server Card (SEP-2127), AI Catalog 0.9 / ARD 1.0, Agent Skills Discovery 0.2.0, RFC 9727, Poppy 1.0.

export const MCP_SERVER = {
	name: "com.quangdk/site",
	title: "quangdk.com",
	version: "1.0.0",
	description: "Read Quang Dang's profile, services, case studies and articles on quangdk.com.",
} as const;

const abs = (path: string) => `${SITE.url}${path}`;

export const serverCard = () => ({
	$schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
	name: MCP_SERVER.name,
	title: MCP_SERVER.title,
	version: MCP_SERVER.version,
	description: MCP_SERVER.description,
	websiteUrl: SITE.url,
	repository: { source: "github", url: "https://github.com/dakiquang/quangdk.com" },
	remotes: [{ type: "streamable-http", url: abs(DISCOVERY.mcp) }],
});

/** AI Catalog. specVersion "1.0" matches MCP's discovery docs and Cloudflare's own catalog; the AI Catalog RC text says "0.9". */
export const aiCatalog = () => ({
	specVersion: "1.0",
	host: { displayName: SITE.name, identifier: new URL(SITE.url).host, documentationUrl: abs(DISCOVERY.llms) },
	entries: [
		{
			identifier: "urn:air:quangdk.com:site:mcp",
			type: "application/mcp-server-card+json",
			url: abs(DISCOVERY.mcpServerCard),
			displayName: "quangdk.com MCP server",
			description: MCP_SERVER.description,
			representativeQueries: [
				"What services does Quang Dang offer?",
				"Find Quang Dang's articles about Laravel OAuth",
				"Which products has Quang Dang led as tech lead?",
			],
		},
		{
			identifier: "urn:air:quangdk.com:skills:index",
			type: "application/agent-skills+json",
			url: abs(DISCOVERY.agentSkills),
			displayName: "Agent skills by Quang Dang",
			description: "Open-source agent skills for pull request review, planning, debugging and handoffs.",
			representativeQueries: ["Find a skill for cross-model pull request review", "List agent skills published by Quang Dang"],
		},
		{
			identifier: "urn:air:quangdk.com:api-catalog",
			type: "application/linkset+json",
			url: abs(DISCOVERY.apiCatalog),
			displayName: "quangdk.com API catalog",
			representativeQueries: ["Which APIs does quangdk.com offer?", "How can an agent search quangdk.com?"],
		},
		{
			identifier: "urn:air:quangdk.com:llms",
			type: "text/plain",
			url: abs(DISCOVERY.llms),
			displayName: "quangdk.com llms.txt",
			representativeQueries: ["Summarise who Quang Dang is", "List the pages and articles on quangdk.com"],
		},
	],
});

/** RFC 9727 linkset: the public MCP server and Cloudflare's search endpoint for this site. */
export const apiCatalog = () => ({
	linkset: [
		{
			anchor: abs(DISCOVERY.mcp),
			"service-desc": [{ href: abs(DISCOVERY.mcpServerCard), type: "application/mcp-server-card+json" }],
			"service-doc": [{ href: abs(DISCOVERY.llms), type: "text/plain" }],
		},
		{
			anchor: abs("/.well-known/search"),
			"service-doc": [{ href: SEARCH_FOR_AGENTS.documentation, type: "text/html" }],
		},
	],
});

/** Poppy 1.0: the public MCP server, plus anonymous browsing (the site has no sign-in). */
export const poppy = () => ({
	protocol_version: "1.0",
	organization: { name: SITE.name, domain: new URL(SITE.url).host },
	apis: [{ type: "mcp", url: abs(DISCOVERY.mcp), description: MCP_SERVER.description }],
	web: {},
});

const DISCOVERY_CORS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, If-None-Match",
	"Access-Control-Expose-Headers": "ETag",
} as const;

/** CORS preflight answer for the discovery documents. */
export const discoveryPreflight = () => new Response(null, { status: 204, headers: { ...DISCOVERY_CORS, "Access-Control-Max-Age": "86400" } });

/** If-None-Match uses weak comparison for GET and HEAD (RFC 9110 13.1.2): a list of tags, W/ prefixes or "*". */
const matchesEtag = (header: string | null, etag: string) =>
	header !== null &&
	header.split(",").some((tag) => {
		const value = tag.trim();
		return value === "*" || value.replace(/^W\//, "") === etag;
	});

/** JSON response with CORS, caching and an ETag, as the Server Card spec asks; the other documents reuse it. */
export async function discoveryResponse(request: Request, body: unknown, contentType: string) {
	const text = `${JSON.stringify(body, null, 2)}\n`;
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
	const etag = `"${[...new Uint8Array(digest).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("")}"`;
	const headers = { "Content-Type": contentType, "Cache-Control": "public, max-age=3600", ETag: etag, ...DISCOVERY_CORS };
	if (matchesEtag(request.headers.get("if-none-match"), etag)) return new Response(null, { status: 304, headers });
	return new Response(request.method === "HEAD" ? null : text, { headers });
}
