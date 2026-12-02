import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { detectProject } from "../src/detect.mjs";
import { runDoctor } from "../src/doctor.mjs";
import { initProject } from "../src/init.mjs";
import { verifyAgentCopies } from "../src/sync.mjs";

let root;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "pctto-test-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("detect", () => {
  it("finds stacks from root manifests and agents from their folders", () => {
    writeFileSync(join(root, "package.json"), "{}");
    writeFileSync(join(root, "App.csproj"), "<Project />");
    writeFileSync(join(root, "CLAUDE.md"), "");
    assert.deepEqual(detectProject(root), { stacks: ["node", "dotnet"], agents: ["claude-code"] });
  });

  it("returns empty lists for an empty folder", () => {
    assert.deepEqual(detectProject(root), { stacks: [], agents: [] });
  });
});

describe("init", () => {
  it("creates the harness and a project that passes doctor", () => {
    const result = initProject(root);
    assert.ok(result.created.includes("AGENTS.md"));
    assert.ok(result.created.includes(".gitignore"), "gitignore template is renamed");
    assert.ok(existsSync(join(root, ".claude", "skills", "adapt-harness", "SKILL.md")), "skills are synced");
    assert.ok(existsSync(join(root, ".claude", "skills", "help", "SKILL.md")), "help skill is installed");
    assert.ok(existsSync(join(root, "docs", "guides", "security.md")), "security guide is installed");
    assert.ok(existsSync(join(root, "docs", "guides", "accessibility.md")), "accessibility guide is installed");
    const failed = runDoctor(root).filter((r) => !r.ok);
    assert.deepEqual(failed, []);
  });

  it("keeps existing files unless forced", () => {
    writeFileSync(join(root, "AGENTS.md"), "mine");
    const result = initProject(root);
    assert.ok(result.skipped.includes("AGENTS.md"));
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), "mine");
    initProject(root, { force: true });
    assert.notEqual(readFileSync(join(root, "AGENTS.md"), "utf8"), "mine");
  });
});

describe("sync", () => {
  it("detects an edited copy", () => {
    initProject(root);
    assert.deepEqual(verifyAgentCopies(root), []);
    writeFileSync(join(root, ".claude", "skills", "resume", "SKILL.md"), "edited by hand");
    assert.deepEqual(verifyAgentCopies(root), [".claude/skills: differs: resume/SKILL.md"]);
  });

  it("ignores line-ending differences", () => {
    initProject(root);
    const copy = join(root, ".claude", "skills", "resume", "SKILL.md");
    writeFileSync(copy, readFileSync(copy, "utf8").replace(/\n/g, "\r\n"));
    assert.deepEqual(verifyAgentCopies(root), []);
  });
});

describe("doctor", () => {
  it("reports a missing AGENTS.md with a fix", () => {
    const result = runDoctor(root).find((r) => r.id === "agents-md");
    assert.equal(result.ok, false);
    assert.match(result.fix, /pctto init/);
  });

  it("flags an AGENTS.md that grew into a manual", () => {
    initProject(root);
    writeFileSync(join(root, "AGENTS.md"), "line\n".repeat(200));
    assert.equal(runDoctor(root).find((r) => r.id === "agents-md-size").ok, false);
  });

  it("flags a CLAUDE.md that does not import AGENTS.md", () => {
    initProject(root);
    writeFileSync(join(root, "CLAUDE.md"), "my own rules");
    assert.equal(runDoctor(root).find((r) => r.id === "import-claude.md").ok, false);
  });
});
