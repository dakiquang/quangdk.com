// Names, descriptions and input schemas of the public MCP tools. No server imports, so the browser (WebMCP) can share them.

type JsonSchema = Record<string, unknown>;
export type ToolSpec = { name: string; title: string; description: string; inputSchema: JsonSchema };

export const SLUG_PATTERN = "^[a-z0-9-]{1,120}$";

const noInput: JsonSchema = { type: "object", properties: {}, additionalProperties: false };
const slugInput: JsonSchema = {
	type: "object",
	properties: { slug: { type: "string", pattern: SLUG_PATTERN, description: "Slug from the matching list tool" } },
	required: ["slug"],
	additionalProperties: false,
};

export const TOOL_SPECS = {
	get_profile: {
		name: "get_profile",
		title: "Profile",
		description: "Who Quang Dang is: role, summary, skills, links and how to get in touch.",
		inputSchema: noInput,
	},
	list_services: {
		name: "list_services",
		title: "Services",
		description: "The services Quang offers, each with a one-line description.",
		inputSchema: noInput,
	},
	list_work: {
		name: "list_work",
		title: "Selected work",
		description: "Case studies of products Quang has led: slug, title, summary, role, years and stack.",
		inputSchema: noInput,
	},
	get_work: {
		name: "get_work",
		title: "Case study",
		description: "One case study in full, as Markdown. Use a slug from list_work.",
		inputSchema: slugInput,
	},
	list_posts: {
		name: "list_posts",
		title: "Writing",
		description: "Articles by Quang, newest first. Filter by language with lang (en or vi).",
		inputSchema: {
			type: "object",
			properties: {
				lang: { type: "string", enum: ["en", "vi"], description: "Only articles in this language" },
				limit: { type: "integer", minimum: 1, maximum: 50, description: "Most articles to return (default 20)" },
			},
			additionalProperties: false,
		},
	},
	get_post: {
		name: "get_post",
		title: "Article",
		description: "One article in full, as Markdown. Use a slug from list_posts.",
		inputSchema: slugInput,
	},
	search_site: {
		name: "search_site",
		title: "Search the site",
		description: "Keyword search across published articles and case studies. Returns titles, links and a short excerpt.",
		inputSchema: {
			type: "object",
			properties: { query: { type: "string", minLength: 1, maxLength: 200, description: "Words to look for" } },
			required: ["query"],
			additionalProperties: false,
		},
	},
} satisfies Record<string, ToolSpec>;

/** Every tool is read-only and touches only this site's published content. */
export const TOOL_ANNOTATIONS = { readOnlyHint: true, openWorldHint: false } as const;
