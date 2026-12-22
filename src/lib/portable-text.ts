// Portable Text (the CMS body format) to Markdown, for agents that read posts and case studies through the MCP server.
import { mediaUrl } from "./content";
import { SITE } from "./site";

type Span = { _type: "span"; text?: string; marks?: string[] };
type MarkDef = { _key: string; _type: string; href?: string };
type Block = {
	_type: string;
	style?: string;
	listItem?: "bullet" | "number";
	level?: number;
	children?: Span[];
	markDefs?: MarkDef[];
	code?: string;
	language?: string;
	alt?: string;
	url?: string;
	asset?: { _ref?: string; url?: string; src?: string; alt?: string; provider?: string; meta?: { storageKey?: string } };
};

const DECORATORS: Record<string, [string, string]> = {
	strong: ["**", "**"],
	em: ["_", "_"],
	code: ["`", "`"],
	"strike-through": ["~~", "~~"],
};

const absoluteUrl = (href: string) => (href.startsWith("/") ? `${SITE.url}${href}` : href);

function spansToMarkdown(block: Block): string {
	const defs = new Map((block.markDefs ?? []).map((def) => [def._key, def]));
	return (block.children ?? [])
		.map((span) => {
			let text = span.text ?? "";
			for (const mark of span.marks ?? []) {
				const decorator = DECORATORS[mark];
				if (decorator) text = `${decorator[0]}${text}${decorator[1]}`;
				const def = defs.get(mark);
				if (def?.href) text = `[${text}](${absoluteUrl(def.href)})`;
			}
			return text;
		})
		.join("");
}

const HEADINGS: Record<string, string> = { h1: "#", h2: "##", h3: "###", h4: "####", h5: "#####", h6: "######" };

export function portableTextToMarkdown(value: unknown): string {
	if (!Array.isArray(value)) return "";
	const lines: string[] = [];
	let numbered = 0;
	for (const block of value as Block[]) {
		if (block._type === "block") {
			const text = spansToMarkdown(block);
			if (block.listItem) {
				const indent = "  ".repeat(Math.max(0, (block.level ?? 1) - 1));
				numbered = block.listItem === "number" ? numbered + 1 : 0;
				lines.push(`${indent}${block.listItem === "number" ? `${numbered}.` : "-"} ${text}`);
				continue;
			}
			numbered = 0;
			const heading = HEADINGS[block.style ?? ""];
			if (heading) lines.push("", `${heading} ${text}`, "");
			else if (block.style === "blockquote") lines.push("", `> ${text}`, "");
			else lines.push("", text, "");
		} else if (block._type === "code" && block.code) {
			numbered = 0;
			lines.push("", `\`\`\`${block.language ?? ""}`, block.code, "```", "");
		} else if (block._type === "image") {
			// Same order as EmDash's image renderer: asset url, asset src, then the local file key
			const asset = block.asset;
			const src = block.url ?? mediaUrl({ id: asset?._ref ?? "", src: asset?.url ?? asset?.src, provider: asset?.provider, meta: asset?.meta });
			const alt = block.alt ?? asset?.alt ?? "";
			if (src) lines.push("", `![${alt}](${absoluteUrl(src)})`, "");
			else if (alt) lines.push("", `_Image: ${alt}_`, "");
		} else if (block._type === "embed" && block.url) {
			numbered = 0;
			lines.push("", `[${block.url}](${block.url})`, "");
		}
	}
	return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Plain text of a Portable Text value, for keyword search. */
export function portableTextToPlain(value: unknown): string {
	if (!Array.isArray(value)) return "";
	return (value as Block[])
		.map((block) => (block._type === "block" ? (block.children ?? []).map((span) => span.text ?? "").join("") : (block.code ?? "")))
		.join("\n");
}
