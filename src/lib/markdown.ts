// Turns a rendered page into Markdown for agents: YAML front matter from the head, the <main> content, then JSON-LD.
import { NodeHtmlMarkdown } from "node-html-markdown";
import { SEARCH_FOR_AGENTS } from "./agent-discovery";
import { SITE } from "./site";

const converter = new NodeHtmlMarkdown({ useLinkReferenceDefinitions: false, keepDataImages: false });

const decode = (value: string) =>
	value
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&amp;/g, "&");

const metaContent = (html: string, attr: "name" | "property", key: string) => {
	const tag = html.match(new RegExp(`<meta[^>]*${attr}="${key}"[^>]*>`, "i"))?.[0];
	const content = tag?.match(/content="([^"]*)"/i)?.[1];
	return content ? decode(content) : undefined;
};

/** Keeps a string safe as a YAML scalar: JSON strings are valid YAML. */
const yaml = (value: string) => JSON.stringify(value);

export type MarkdownPage = { markdown: string; tokens: number };

/** Returns null when the page has no <main>, so the caller can fall back to HTML. */
export function pageToMarkdown(html: string, url: URL): MarkdownPage | null {
	const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
	if (main === undefined) return null;

	const title = decode(html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "");
	const description = metaContent(html, "name", "description");
	const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1] ?? url.href;
	const lang = html.match(/<html[^>]*\blang="([^"]+)"/i)?.[1];
	const image = metaContent(html, "property", "og:image");

	const front = [
		"---",
		`title: ${yaml(title)}`,
		description && `description: ${yaml(description)}`,
		`url: ${yaml(canonical)}`,
		lang && `lang: ${yaml(lang)}`,
		image && `image: ${yaml(image)}`,
		"agent:",
		`  instructions: ${yaml(SEARCH_FOR_AGENTS.instructions)}`,
		`  endpoint: ${yaml(SEARCH_FOR_AGENTS.endpoint)}`,
		`  method: ${yaml(SEARCH_FOR_AGENTS.method)}`,
		`  documentation: ${yaml(SEARCH_FOR_AGENTS.documentation)}`,
		"---",
	].filter(Boolean);

	// Decorative markup (aria-hidden marks, inline scripts, UI toggles) carries nothing for a reader.
	// Display headings split lines into adjacent spans, and buttons sit side by side, so keep a space between them.
	const content = main
		.replace(/<script\b[\s\S]*?<\/script>/gi, "")
		.replace(/<style\b[\s\S]*?<\/style>/gi, "")
		.replace(/<svg\b[\s\S]*?<\/svg>/gi, "")
		.replace(/<button\b[\s\S]*?<\/button>/gi, "")
		.replace(/<([a-z]+)\b[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/gi, "")
		.replace(/<span class="line">/g, ' <span class="line">')
		.replace(/<\/a>/g, "</a> ");
	const body = converter
		.translate(content)
		.replace(/\]\(\/(?!\/)/g, `](${SITE.url}/`)
		.replace(/\n{3,}/g, "\n\n")
		.trim();

	const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim());
	// One fenced block per script, so each block stays valid JSON
	const tail = jsonLd.map((block) => `\n\n\`\`\`json\n${block}\n\`\`\``).join("");

	const markdown = `${front.join("\n")}\n\n${body}${tail}\n`;
	// Rough estimate (about 4 characters per token), same purpose as Cloudflare's x-markdown-tokens
	return { markdown, tokens: Math.ceil(markdown.length / 4) };
}

/**
 * True when the client prefers Markdown over HTML. Follows Cloudflare's rules: text/markdown or text/*
 * ranked above text/html and *\/* gives Markdown; a plain browser Accept header gives HTML.
 */
export function prefersMarkdown(accept: string | null): boolean {
	if (!accept) return false;
	let markdown = 0;
	let html = 0;
	for (const part of accept.split(",")) {
		const [type, ...params] = part.trim().toLowerCase().split(";");
		const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
		const q = qParam ? Number.parseFloat(qParam.slice(2)) || 0 : 1;
		if (type === "text/markdown") markdown = Math.max(markdown, q);
		else if (type === "text/*") markdown = Math.max(markdown, q * 0.999);
		else if (type === "text/html" || type === "application/xhtml+xml" || type === "*/*") html = Math.max(html, type === "*/*" ? q * 0.998 : q);
	}
	return markdown > 0 && markdown > html;
}
