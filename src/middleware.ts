import { defineMiddleware } from "astro:middleware";
import { PAGE_LINK_HEADER } from "./lib/agent-discovery";
import { pageToMarkdown, prefersMarkdown } from "./lib/markdown";

// Paths that are not public pages: the CMS, image transforms, built assets and machine endpoints
const SKIP = /^\/(_emdash|_image|_astro|_actions|\.well-known|mcp)(\/|$)/;

/**
 * Pages answer in Markdown when an agent asks for it (Accept: text/markdown), and every page advertises
 * the agent resources in a Link header. Browsers keep getting the same HTML.
 */
export const onRequest = defineMiddleware(async (context, next) => {
	const response = await next();
	const { pathname } = context.url;
	const type = response.headers.get("content-type") ?? "";
	if (SKIP.test(pathname) || !type.startsWith("text/html")) return response;

	const headers = new Headers(response.headers);
	headers.append("Vary", "Accept");
	headers.set("Link", PAGE_LINK_HEADER);

	if (response.status === 200 && prefersMarkdown(context.request.headers.get("accept"))) {
		const html = await response.text();
		const page = pageToMarkdown(html, context.url);
		if (page) {
			headers.set("Content-Type", "text/markdown; charset=utf-8");
			headers.set("x-markdown-tokens", String(page.tokens));
			headers.delete("Content-Length");
			return new Response(page.markdown, { status: 200, headers });
		}
		// No <main> to convert: serve the HTML that was already read
		return new Response(html, { status: 200, headers });
	}

	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
});
