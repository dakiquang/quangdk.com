// Read-only tools for the public MCP server (/mcp) and the WebMCP registrations. Only published content is reachable.
import { formatDate, getPosts, getWork } from "./content";
import { portableTextToMarkdown, portableTextToPlain } from "./portable-text";
import { SERVICES, SERVICE_TERMS } from "./services";
import { SLUG_PATTERN, TOOL_ANNOTATIONS, TOOL_SPECS, type ToolSpec } from "./mcp-tool-specs";
import { absolute, SITE } from "./site";

export type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };
export type Tool = ToolSpec & { run: (args: Record<string, unknown>) => Promise<ToolResult> };

const SLUG = new RegExp(SLUG_PATTERN);
const text = (value: string): ToolResult => ({ content: [{ type: "text", text: value }] });
const fail = (message: string): ToolResult => ({ content: [{ type: "text", text: message }], isError: true });
const json = (value: unknown) => text(JSON.stringify(value, null, 2));


/** Lowercase, accents removed (so "hieu du de quyet" finds "Hiểu đủ để quyết"). */
const fold = (value: string) =>
	value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/đ/g, "d")
		.replace(/Đ/g, "D")
		.toLowerCase();

async function postSummaries() {
	const { items } = await getPosts(200);
	return items.map((post) => ({
		slug: post.id,
		title: post.data.title,
		excerpt: post.data.excerpt ?? "",
		lang: post.data.lang ?? "en",
		published: formatDate(post.data.publishedAt),
		url: absolute(`/writing/${post.id}`),
		body: post.data.content,
	}));
}

async function workSummaries() {
	const { items } = await getWork();
	return items.map((item) => ({
		slug: item.id,
		title: item.data.title,
		summary: item.data.summary,
		role: item.data.role,
		years: item.data.years,
		stack: item.data.stack,
		url: absolute(`/work/${item.id}`),
		body: item.data.content,
	}));
}

export const TOOLS: Tool[] = [
	{
		...TOOL_SPECS.get_profile,
		run: async () =>
			json({
				name: SITE.name,
				role: SITE.jobTitle,
				summary: SITE.description,
				skills: SITE.knowsAbout,
				email: SITE.email,
				links: { website: SITE.url, ...SITE.links },
				pages: { about: absolute("/about"), cv: absolute("/cv"), contact: absolute("/contact") },
			}),
	},
	{
		...TOOL_SPECS.list_services,
		run: async () => json({ services: SERVICES, terms: SERVICE_TERMS, url: absolute("/services") }),
	},
	{
		...TOOL_SPECS.list_work,
		run: async () => json((await workSummaries()).map(({ body, ...item }) => item)),
	},
	{
		...TOOL_SPECS.get_work,
		run: async (args) => {
			const slug = String(args.slug ?? "");
			if (!SLUG.test(slug)) return fail("slug must be lowercase letters, digits and hyphens.");
			const item = (await workSummaries()).find((entry) => entry.slug === slug);
			if (!item) return fail(`No published case study with slug "${slug}".`);
			const meta = [item.role, item.years, item.stack].filter(Boolean).join(" · ");
			return text(`# ${item.title}\n\n${item.summary}\n\n${meta}\n\n${portableTextToMarkdown(item.body)}\n\nSource: ${item.url}`);
		},
	},
	{
		...TOOL_SPECS.list_posts,
		run: async (args) => {
			const limit = Math.min(50, Math.max(1, Number(args.limit ?? 20) || 20));
			const lang = args.lang === "en" || args.lang === "vi" ? args.lang : undefined;
			const posts = (await postSummaries()).filter((post) => !lang || post.lang === lang).slice(0, limit);
			return json(posts.map(({ body, ...post }) => post));
		},
	},
	{
		...TOOL_SPECS.get_post,
		run: async (args) => {
			const slug = String(args.slug ?? "");
			if (!SLUG.test(slug)) return fail("slug must be lowercase letters, digits and hyphens.");
			const post = (await postSummaries()).find((entry) => entry.slug === slug);
			if (!post) return fail(`No published article with slug "${slug}".`);
			return text(`# ${post.title}\n\n${post.published}\n\n${portableTextToMarkdown(post.body)}\n\nSource: ${post.url}`);
		},
	},
	{
		...TOOL_SPECS.search_site,
		run: async (args) => {
			const query = String(args.query ?? "").trim();
			if (!query || query.length > 200) return fail("query must be 1 to 200 characters.");
			const terms = fold(query).split(/\s+/).filter(Boolean);
			const [posts, work] = await Promise.all([postSummaries(), workSummaries()]);
			const docs = [
				...posts.map((p) => ({ kind: "article", title: p.title, url: p.url, excerpt: p.excerpt, text: `${p.title}\n${p.excerpt}\n${portableTextToPlain(p.body)}` })),
				...work.map((w) => ({ kind: "case study", title: w.title, url: w.url, excerpt: w.summary, text: `${w.title}\n${w.summary}\n${w.stack ?? ""}\n${portableTextToPlain(w.body)}` })),
			];
			const results = docs
				.map((doc) => {
					const haystack = fold(doc.text);
					const title = fold(doc.title);
					const score = terms.reduce((sum, term) => sum + (haystack.includes(term) ? 1 : 0) + (title.includes(term) ? 2 : 0), 0);
					return { ...doc, score };
				})
				.filter((doc) => doc.score > 0)
				.sort((a, b) => b.score - a.score)
				.slice(0, 10)
				.map(({ text: _text, score: _score, ...doc }) => doc);
			return json({ query, results });
		},
	},
];

export const toolList = () => TOOLS.map(({ run, ...tool }) => ({ ...tool, annotations: TOOL_ANNOTATIONS }));
