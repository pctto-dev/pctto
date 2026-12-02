import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { verifyAgentCopies } from "./sync.mjs";

// An AGENTS.md is a map, not a manual: past this size it starts to crowd out the task itself.
const AGENTS_MD_MAX_LINES = 150;

const REQUIRED_IGNORES = [
  ".env",
  ".env.*",
  "!.env.example",
  "*.pem",
  "*.key",
  ".mcp.json",
  ".claude/settings.local.json",
  ".gemini/settings.local.json",
];

function read(root, file) {
  const path = join(root, file);
  return existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : null;
}

function check(id, ok, message, fix) {
  return ok ? { id, ok, message } : { id, ok, message, fix };
}

function checkAgentsMd(root) {
  const content = read(root, "AGENTS.md");
  if (content === null) {
    return [check("agents-md", false, "AGENTS.md is missing", "Run: pctto init")];
  }
  const lines = content.split("\n").length;
  return [
    check("agents-md", true, "AGENTS.md exists"),
    check(
      "agents-md-size",
      lines <= AGENTS_MD_MAX_LINES,
      `AGENTS.md has ${lines} lines (limit ${AGENTS_MD_MAX_LINES})`,
      "Move detail into docs/ and keep AGENTS.md as a map that points there.",
    ),
  ];
}

function checkImports(root) {
  return ["CLAUDE.md", "GEMINI.md"]
    .map((file) => ({ file, content: read(root, file) }))
    .filter(({ content }) => content !== null)
    .map(({ file, content }) =>
      check(
        `import-${file.toLowerCase()}`,
        content.includes("@AGENTS.md"),
        `${file} imports AGENTS.md`,
        `Add a line with @AGENTS.md to ${file} so the rules live in one place.`,
      ),
    );
}

function checkGitignore(root) {
  const content = read(root, ".gitignore");
  const entries = new Set((content ?? "").split("\n").map((line) => line.trim()));
  const missing = REQUIRED_IGNORES.filter((entry) => !entries.has(entry));
  return [
    check(
      "gitignore-secrets",
      missing.length === 0,
      missing.length === 0 ? ".gitignore covers secrets and local agent settings" : `.gitignore lacks: ${missing.join(", ")}`,
      "Add the missing entries to .gitignore.",
    ),
  ];
}

function checkPortability(root) {
  const attributes = read(root, ".gitattributes") ?? "";
  return [
    check(
      "line-endings",
      /eol=lf/.test(attributes),
      ".gitattributes normalizes line endings to LF",
      "Add `* text=auto eol=lf` to .gitattributes.",
    ),
    check("editorconfig", existsSync(join(root, ".editorconfig")), ".editorconfig exists", "Run: pctto init"),
  ];
}

function checkAgentCopies(root) {
  const problems = verifyAgentCopies(root);
  return [
    check(
      "agent-copies",
      problems.length === 0,
      problems.length === 0 ? "Agent copies match .agents/" : `Agent copies differ: ${problems.join("; ")}`,
      "Edit only .agents/ and run: pctto sync",
    ),
  ];
}

function checkMemory(root) {
  return [
    check("progress", existsSync(join(root, "PROGRESS.md")), "PROGRESS.md exists", "Run: pctto init"),
    check("adr", existsSync(join(root, "docs", "adr")), "docs/adr exists", "Run: pctto init"),
  ];
}

function checkSecretReads(root) {
  const settings = read(root, ".claude/settings.json");
  if (settings === null) return [];
  const blocksEnv = settings.includes("Read(./.env)") || settings.includes("Read(.env)");
  return [
    check(
      "deny-secret-reads",
      blocksEnv,
      ".claude/settings.json denies reading .env",
      'Add "Read(./.env)" and "Read(./.env.*)" to permissions.deny.',
    ),
  ];
}

/** Runs every check and returns one result per check: { id, ok, message, fix? }. */
export function runDoctor(root) {
  return [
    ...checkAgentsMd(root),
    ...checkImports(root),
    ...checkGitignore(root),
    ...checkPortability(root),
    ...checkAgentCopies(root),
    ...checkMemory(root),
    ...checkSecretReads(root),
  ];
}

export function formatReport(results) {
  const lines = results.map((r) => (r.ok ? `  ok    ${r.message}` : `  FAIL  ${r.message}\n        fix: ${r.fix}`));
  const failed = results.filter((r) => !r.ok).length;
  const summary = failed === 0 ? "All checks passed." : `${failed} of ${results.length} checks failed.`;
  return [...lines, "", summary].join("\n");
}
