// X (Twitter) post links, for showing them as X's own card in articles
export const X_POST = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/;

type Node = { _type?: string; url?: string };

/** True when the Portable Text body embeds at least one X post, so the page needs X's script */
export const hasXPost = (content: unknown) =>
	Array.isArray(content) && (content as Node[]).some((node) => node?._type === "embed" && X_POST.test(node.url ?? ""));
