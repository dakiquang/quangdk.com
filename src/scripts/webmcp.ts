// WebMCP: offers a few read-only tools to an agent running in this browser tab, where the browser supports it.
// The tools call the public MCP server (/mcp), so the logic lives in one place. Browsers without WebMCP get nothing.
import { TOOL_ANNOTATIONS, TOOL_SPECS } from "../lib/mcp-tool-specs";

type ToolContent = { content: { type: "text"; text: string }[]; isError?: boolean };
type WebMcpTool = (typeof TOOL_SPECS)[keyof typeof TOOL_SPECS] & {
	annotations: typeof TOOL_ANNOTATIONS;
	execute: (input: Record<string, unknown>) => Promise<ToolContent>;
};
type ModelContext = { registerTool: (tool: WebMcpTool, options?: { signal?: AbortSignal }) => unknown };

declare global {
	interface Document {
		modelContext?: ModelContext;
	}
	interface Navigator {
		modelContext?: ModelContext;
	}
	interface Window {
		toolManager?: ModelContext;
	}
}

const EXPOSED = [TOOL_SPECS.search_site, TOOL_SPECS.list_posts, TOOL_SPECS.get_post];

async function callServer(name: string, args: Record<string, unknown>): Promise<ToolContent> {
	const response = await fetch("/mcp", {
		method: "POST",
		headers: { "Content-Type": "application/json", Accept: "application/json" },
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
	});
	const reply = (await response.json()) as { result?: ToolContent; error?: { message: string } };
	return reply.result ?? { content: [{ type: "text", text: reply.error?.message ?? "Request failed" }], isError: true };
}

function initWebMcp() {
	// The spec's entry point first; the others are older or alternative shapes some agents still look for
	const context = [document.modelContext, navigator.modelContext, window.toolManager].find(
		(candidate) => typeof candidate?.registerTool === "function",
	);
	if (!context) return;

	const controller = new AbortController();
	for (const spec of EXPOSED) {
		try {
			Promise.resolve(
				context.registerTool(
					{ ...spec, annotations: TOOL_ANNOTATIONS, execute: (input) => callServer(spec.name, input ?? {}) },
					{ signal: controller.signal },
				),
			).catch((error: unknown) => console.debug("WebMCP registration failed", spec.name, error));
		} catch (error) {
			console.debug("WebMCP registration failed", spec.name, error);
		}
	}
}

// Runs once the page is idle, so it never competes with the first render
const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 1));
idle(initWebMcp);

export {};
