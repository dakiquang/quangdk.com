// Queries for the three EmDash collections: work (case studies), posts (writing), cuts (Before / After).
// Each returns the cache hints so cached routes are invalidated when content is published.
import { getEmDashCollection } from "emdash";
import { portableTextToPlain } from "./portable-text";

type Hint = unknown;
type Entry<T> = { id: string; data: T & { id: string; publishedAt: Date | null; updatedAt: Date }; edit: Record<string, unknown> };

export type WorkData = {
	title: string;
	summary: string;
	role?: string;
	years?: string;
	platforms?: string;
	stack?: string;
	featured?: boolean;
	sort_order?: number;
	featured_image?: { id: string; src?: string; alt?: string; width?: number; height?: number };
	tradeoffs?: { decision: string; gave_up?: string; why?: string }[];
	content?: unknown[];
};

export type MediaValue = {
	id: string;
	src?: string;
	provider?: string;
	alt?: string;
	width?: number;
	height?: number;
	meta?: { storageKey?: string };
};

// Images picked in the CMS are stored without a src: a local one keeps its file key in meta.storageKey
export const mediaUrl = (image?: MediaValue) => {
	if (image?.src) return image.src;
	const key = image?.meta?.storageKey;
	if (key && (image?.provider ?? "local") === "local") return `/_emdash/api/media/file/${encodeURIComponent(key)}`;
	return undefined;
};

export type PostData = {
	title: string;
	kind?: string;
	excerpt?: string;
	featured_image?: MediaValue;
	content?: unknown[];
	/** Language of the article; missing means English */
	lang?: "en" | "vi";
	/** Slug of the same article in the other language */
	translation_slug?: string;
};

export type CutData = { title: string; before: string; after: string; sort_order?: number };

const byOrder = <T extends { data: { sort_order?: number } }>(a: T, b: T) =>
	(a.data.sort_order ?? 999) - (b.data.sort_order ?? 999);

export async function getWork(options: { featuredOnly?: boolean } = {}) {
	const { entries, cacheHint } = await getEmDashCollection("work", { status: "published", limit: 100 });
	let items = (entries as unknown as Entry<WorkData>[]).sort(byOrder);
	if (options.featuredOnly) items = items.filter((entry) => entry.data.featured);
	return { items, cacheHint: cacheHint as Hint };
}

export async function getPosts(limit = 50) {
	const { entries, cacheHint } = await getEmDashCollection("posts", {
		status: "published",
		orderBy: { published_at: "desc" },
		limit,
	});
	return { items: entries as unknown as Entry<PostData>[], cacheHint: cacheHint as Hint };
}

export async function getCuts() {
	const { entries, cacheHint } = await getEmDashCollection("cuts", { status: "published", limit: 20 });
	return { items: (entries as unknown as Entry<CutData>[]).sort(byOrder), cacheHint: cacheHint as Hint };
}

export const formatDate = (date: Date | null, locale = "en-AU") =>
	date ? date.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Ho_Chi_Minh" }) : "";

export type PostEntry = Entry<PostData>;

/** One article in the list: the English version when there is one, with its translation beside it */
export type PostItem = { post: PostEntry; alt?: PostEntry; category?: string; minutes: number };

/** The `kind` field is the article's category; its slug is what `?category=` takes */
export const categorySlug = (category: string) =>
	category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const WORDS_PER_MINUTE = 220;

export const readingMinutes = (content: unknown) =>
	Math.max(1, Math.ceil(portableTextToPlain(content).split(/\s+/).filter(Boolean).length / WORDS_PER_MINUTE));

/** Show each English/Vietnamese pair once, newest first by the date the row shows */
export function pairPosts(entries: PostEntry[]): PostItem[] {
	const bySlug = new Map(entries.map((entry) => [entry.id, entry]));
	// translation_slug may be set on one side only, so link the two entries both ways
	const partner = new Map<string, PostEntry>();
	for (const entry of entries) {
		const other = entry.data.translation_slug ? bySlug.get(entry.data.translation_slug) : undefined;
		if (!other || other.id === entry.id || partner.has(entry.id) || partner.has(other.id)) continue;
		partner.set(entry.id, other);
		partner.set(other.id, entry);
	}
	const shown = new Set<string>();
	const items: PostItem[] = [];
	for (const entry of entries) {
		if (shown.has(entry.id)) continue;
		const other = partner.get(entry.id);
		const [post, alt] = other && entry.data.lang === "vi" && other.data.lang !== "vi" ? [other, entry] : [entry, other];
		shown.add(post.id);
		if (alt) shown.add(alt.id);
		items.push({ post, alt, category: post.data.kind ?? alt?.data.kind, minutes: readingMinutes(post.data.content) });
	}
	// A translation published later must not lift an older article above newer ones
	const time = (item: PostItem) => item.post.data.publishedAt?.getTime() ?? 0;
	return items.sort((a, b) => time(b) - time(a));
}

export const formatShortDate = (date: Date | null) =>
	date ? date.toLocaleDateString("en-AU", { year: "numeric", month: "short", day: "numeric", timeZone: "Asia/Ho_Chi_Minh" }) : "";
