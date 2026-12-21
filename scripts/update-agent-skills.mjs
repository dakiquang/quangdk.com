// Refreshes src/data/agent-skills.json, the list behind /.well-known/agent-skills/index.json.
// Each skill points at its SKILL.md pinned to a commit, with the file's SHA-256 digest (Agent Skills Discovery v0.2.0), so it stays true until the next run.
// Usage: node scripts/update-agent-skills.mjs   (public GitHub only; no token needed)
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";

const REPOS = ["dakiquang/pr-orchestrator", "dakiquang/qk"];
const OUTPUT = new URL("../src/data/agent-skills.json", import.meta.url);

async function json(url) {
	const response = await fetch(url, { headers: { Accept: "application/vnd.github+json", "User-Agent": "update-agent-skills" } });
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return response.json();
}

/** name and description from the SKILL.md front matter (single-line or folded values). */
function frontMatter(text) {
	const block = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
	const field = (key) => {
		const match = block.match(new RegExp(`^${key}:\\s*([\\s\\S]*?)(?=^[\\w-]+:|$(?![\\s\\S]))`, "m"));
		return match?.[1].replace(/^[>|][-+]?\s*/, "").replace(/\s+/g, " ").trim().replace(/^["']|["']$/g, "") ?? "";
	};
	return { name: field("name"), description: field("description") };
}

const skills = [];
for (const repo of REPOS) {
	const { sha } = await json(`https://api.github.com/repos/${repo}/commits/HEAD`);
	const { tree } = await json(`https://api.github.com/repos/${repo}/git/trees/${sha}?recursive=1`);
	for (const { path } of tree.filter((entry) => /(^|\/)SKILL\.md$/.test(entry.path))) {
		const url = `https://raw.githubusercontent.com/${repo}/${sha}/${path}`;
		const response = await fetch(url);
		if (!response.ok) throw new Error(`${url}: ${response.status}`);
		const bytes = Buffer.from(await response.arrayBuffer());
		const { name, description } = frontMatter(bytes.toString("utf8"));
		if (!name || !description) throw new Error(`${url}: missing name or description`);
		skills.push({ name, type: "skill-md", description, url, digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}` });
	}
}

skills.sort((a, b) => a.name.localeCompare(b.name));
await writeFile(OUTPUT, `${JSON.stringify(skills, null, "\t")}\n`);
console.log(`Wrote ${skills.length} skills to ${OUTPUT.pathname}`);
