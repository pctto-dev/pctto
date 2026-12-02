import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Only the project root is inspected: manifests deeper in the tree usually belong to
// sub-projects, and a monorepo is better served by running pctto in each package.
const STACK_MARKERS = [
  { id: "node", files: ["package.json"] },
  { id: "dotnet", extensions: [".csproj", ".sln", ".slnx", ".fsproj"] },
  { id: "python", files: ["pyproject.toml", "requirements.txt", "setup.py"] },
  { id: "go", files: ["go.mod"] },
  { id: "rust", files: ["Cargo.toml"] },
  { id: "flutter", files: ["pubspec.yaml"] },
  { id: "java", files: ["pom.xml", "build.gradle", "build.gradle.kts"] },
  { id: "containers", files: ["compose.yaml", "compose.yml", "docker-compose.yml", "Dockerfile"] },
];

const AGENT_MARKERS = [
  { id: "claude-code", paths: [".claude", "CLAUDE.md"] },
  { id: "codex", paths: [".codex"] },
  { id: "antigravity", paths: [".agent", "GEMINI.md", ".gemini"] },
  { id: "cursor", paths: [".cursor", ".cursorrules"] },
  { id: "copilot", paths: [".github/copilot-instructions.md"] },
];

function matchesStack(marker, rootEntries) {
  const byName = (marker.files ?? []).some((file) => rootEntries.includes(file));
  const byExtension = (marker.extensions ?? []).some((ext) =>
    rootEntries.some((entry) => entry.endsWith(ext)),
  );
  return byName || byExtension;
}

/**
 * Lists the stacks and agents a project already uses.
 * Example: detectProject("/repo") -> { stacks: ["node"], agents: ["claude-code"] }
 */
export function detectProject(root) {
  const rootEntries = existsSync(root) ? readdirSync(root) : [];
  const stacks = STACK_MARKERS.filter((marker) => matchesStack(marker, rootEntries)).map((m) => m.id);
  const agents = AGENT_MARKERS.filter((marker) =>
    marker.paths.some((path) => existsSync(join(root, path))),
  ).map((m) => m.id);
  return { stacks, agents };
}
