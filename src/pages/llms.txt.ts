import type { APIRoute } from "astro";
import { getPosts, getWork } from "../lib/content";
import { DISCOVERY } from "../lib/agent-discovery";
import { absolute, SITE } from "../lib/site";

// Only published content is listed; drafts and scheduled entries never appear here.
export const GET: APIRoute = async () => {
	const [work, posts] = await Promise.all([getWork(), getPosts(200)]);
	const workLinks = work.items.map((item) => `- [${item.data.title}](${absolute(`/work/${item.id}`)})`);
	const postLinks = posts.items.map((post) => `- [${post.data.title}](${absolute(`/writing/${post.id}`)})`);

	const sections = [
		`# ${SITE.name} (${SITE.handle})`,
		`> ${SITE.description}`,
		`## Pages

- [About](${absolute("/about")})
- [Services](${absolute("/services")})
- [CV](${absolute("/cv")})
- [Contact](${absolute("/contact")})`,
		workLinks.length > 0 && `## Selected work\n\n${workLinks.join("\n")}`,
		postLinks.length > 0 && `## Writing\n\n${postLinks.join("\n")}`,
		`## Open source

- [PaidUp](https://github.com/dakiquang/paidup): Invoices and safe payments across a Laravel API, a Next.js dashboard and an Expo app.
- [pr-orchestrator](https://github.com/dakiquang/pr-orchestrator): Cross-model pull request review with guardrails.
- [quangdk.com](https://github.com/dakiquang/quangdk.com): The source of this site.`,
		`## For agents

- [MCP server](${absolute(DISCOVERY.mcp)}): Public, read-only MCP server (Streamable HTTP, no sign-in) for this site's profile, services, case studies and articles.
- [MCP Server Card](${absolute(DISCOVERY.mcpServerCard)}): What the MCP server offers and how to connect.
- [AI catalog](${absolute(DISCOVERY.aiCatalog)}): Every agent resource on this site in one list.
- [Agent skills](${absolute(DISCOVERY.agentSkills)}): Open-source agent skills published by Quang.
- Any page also answers in Markdown when requested with \`Accept: text/markdown\`.`,
	];

	return new Response(`${sections.filter(Boolean).join("\n\n")}\n`, {
		headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
	});
};
