import type { APIRoute } from "astro";
import { SITE } from "../lib/site";

// Search engines and AI answer engines may index and cite the site; model-training crawlers may not.
// A crawler named in its own group ignores the `*` group (RFC 9309), so every group repeats the
// admin Disallow and the Content-Signal preference.
const SIGNAL = "Content-Signal: search=yes, ai-input=yes, ai-train=no";

export const GET: APIRoute = () =>
	new Response(
		`User-agent: *
${SIGNAL}
Allow: /
Disallow: /_emdash/

User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
${SIGNAL}
Allow: /
Disallow: /_emdash/

User-agent: GPTBot
User-agent: ClaudeBot
User-agent: CCBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: meta-externalagent
User-agent: Bytespider
${SIGNAL}
Disallow: /

Sitemap: ${SITE.url}/sitemap.xml
`,
		{ headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } },
	);
