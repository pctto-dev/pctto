import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { detectProject } from "./detect.mjs";
import { syncAgentCopies } from "./sync.mjs";

const TEMPLATES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "core");

// npm drops files named .gitignore from published packages, so the template ships without the dot.
const RENAMES = { gitignore: ".gitignore" };

function toPosix(path) {
  return path.split("\\").join("/");
}

function listTemplateFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .map((name) => join(dir, name))
    .filter((path) => statSync(path).isFile())
    .map((path) => toPosix(relative(dir, path)))
    .sort();
}

function targetName(templatePath) {
  return templatePath
    .split("/")
    .map((part) => RENAMES[part] ?? part)
    .join("/");
}

/**
 * Copies the core harness into a project. Existing files are kept unless force is set,
 * so running init twice, or on a project that already has an AGENTS.md, is safe.
 */
export function initProject(root, { force = false } = {}) {
  const created = [];
  const skipped = [];
  for (const templatePath of listTemplateFiles(TEMPLATES_DIR)) {
    const name = targetName(templatePath);
    const destination = join(root, name);
    if (existsSync(destination) && !force) {
      skipped.push(name);
      continue;
    }
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(TEMPLATES_DIR, templatePath), destination);
    created.push(name);
  }
  syncAgentCopies(root);
  return { created, skipped, detected: detectProject(root) };
}
