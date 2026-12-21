// Public, read-only MCP server over Streamable HTTP, stateless: every POST carries one JSON-RPC message and gets a JSON reply.
// No sessions, no server-sent events, no sign-in. Tools only read published content (src/lib/mcp-tools.ts).
import type { APIRoute } from "astro";
import { MCP_SERVER } from "../lib/agent-discovery";
import { TOOLS, toolList } from "../lib/mcp-tools";

const SERVER_INFO = { name: MCP_SERVER.name, title: MCP_SERVER.title, version: MCP_SERVER.version };

/** Newest first; a client asking for one of these gets it back, anything else gets the newest. */
const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
	"Access-Control-Max-Age": "86400",
} as const;

type Message = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const reply = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS_HEADERS },
	});
const error = (id: Message["id"], code: number, message: string, status = 200) =>
	reply({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);

async function handle(message: Message): Promise<Response> {
	const { id, method } = message;
	const params = message.params && typeof message.params === "object" && !Array.isArray(message.params) ? message.params : {};
	switch (method) {
		case "initialize": {
			const asked = String(params.protocolVersion ?? "");
			return reply({
				jsonrpc: "2.0",
				id,
				result: {
					protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
					capabilities: { tools: { listChanged: false } },
					serverInfo: SERVER_INFO,
				},
			});
		}
		case "ping":
			return reply({ jsonrpc: "2.0", id, result: {} });
		case "tools/list":
			return reply({ jsonrpc: "2.0", id, result: { tools: toolList() } });
		case "tools/call": {
			const tool = TOOLS.find((entry) => entry.name === params.name);
			if (!tool) return error(id, -32602, `Unknown tool: ${String(params.name)}`);
			const args = params.arguments && typeof params.arguments === "object" ? (params.arguments as Record<string, unknown>) : {};
			try {
				return reply({ jsonrpc: "2.0", id, result: await tool.run(args) });
			} catch {
				return reply({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: "The tool failed. Try again later." }], isError: true } });
			}
		}
		default:
			return error(id, -32601, `Method not found: ${String(method)}`);
	}
}

export const POST: APIRoute = async ({ request }) => {
	let message: unknown;
	try {
		message = await request.json();
	} catch {
		return error(null, -32700, "Parse error", 400);
	}
	if (Array.isArray(message)) return error(null, -32600, "Batched requests are not supported", 400);
	if (!message || typeof message !== "object" || (message as Message).jsonrpc !== "2.0") return error(null, -32600, "Invalid request", 400);
	const msg = message as Message;
	// Notifications and responses carry no id and expect no reply
	if (msg.id === undefined || msg.method === undefined) return new Response(null, { status: 202, headers: CORS_HEADERS });
	return handle(msg);
};

// Stateless server: no event stream to open and no session to end
const notAllowed: APIRoute = () => new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS_HEADERS } });
export const GET = notAllowed;
export const DELETE = notAllowed;
export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: CORS_HEADERS });
