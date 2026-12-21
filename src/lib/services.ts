// The services on offer: one list for the services section, the /services structured data and the MCP server.

/** The entry offer, shown first as "Start with a review". */
export const REVIEW = {
	title: "Product and engineering review",
	heading: "Start with a review",
	body: "A fixed-scope look at your product and your codebase together, with a short report on what to simplify first.",
} as const;

export const OFFERS = [
	{ title: "Fractional tech lead", body: "Senior technical leadership for a small team that doesn't need it full time yet." },
	{ title: "Modernise without stopping", body: "Upgrade an ageing app or backend while it keeps serving customers." },
	{ title: "Build and ship", body: "Web and mobile products from first version to production, payments included." },
	{ title: "AI with guardrails", body: "AI in your team's work, with review, limits and a clear record of what it did." },
] as const;

export const SERVICE_TERMS =
	"A small number of projects at a time. Remote from Vietnam, for teams in Australia, Europe and Vietnam.";

/** Every service in display order: the review first, then the offers. */
export const SERVICES = [{ title: REVIEW.title, body: REVIEW.body }, ...OFFERS];
