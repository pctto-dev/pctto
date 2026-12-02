import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { detectProject } from "./detect.mjs";
import { formatReport, runDoctor } from "./doctor.mjs";
import { initProject } from "./init.mjs";
import { syncAgentCopies, verifyAgentCopies } from "./sync.mjs";

const HELP = `pctto: harness engineering kit for AI coding agents

Usage:
  pctto init [dir] [--force]   Set up the harness in a project (default: current directory)
  pctto doctor [dir] [--json]  Audit a project against the harness practices
  pctto sync [dir] [--verify]  Copy .agents/ skills to each agent folder, or check the copies
  pctto detect [dir]           Show the stacks and agents found in a project
  pctto help | --version

Persona, Context, Task, Techniques, Output: https://github.com/pctto-dev/pctto`;

function readVersion() {
  const manifest = new URL("../package.json", import.meta.url);
  return JSON.parse(readFileSync(manifest, "utf8")).version;
}

function parseCommand(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      force: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
      verify: { type: "boolean", default: false },
      version: { type: "boolean", short: "v", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  const [command = "help", target = "."] = positionals;
  return { command, root: resolve(target), options: values };
}

function runInit(root, options) {
  const result = initProject(root, { force: options.force });
  result.created.forEach((file) => console.log(`created  ${file}`));
  result.skipped.forEach((file) => console.log(`kept     ${file} (exists; use --force to overwrite)`));
  console.log(`\nStacks: ${result.detected.stacks.join(", ") || "none detected"}`);
  console.log("Next: open your agent and ask it to run the `adapt-harness` skill.");
  console.log("Lost at any point? Ask your agent for `help`.");
  return 0;
}

function runSync(root, options) {
  if (!options.verify) {
    syncAgentCopies(root).forEach((line) => console.log(line));
    return 0;
  }
  const problems = verifyAgentCopies(root);
  if (problems.length === 0) {
    console.log("ok: agent copies match .agents/");
    return 0;
  }
  console.error("Agent copies differ from .agents/. Edit only .agents/ and run: pctto sync");
  problems.forEach((problem) => console.error(`  ${problem}`));
  return 1;
}

function runDoctorCommand(root, options) {
  const results = runDoctor(root);
  console.log(options.json ? JSON.stringify(results, null, 2) : formatReport(results));
  return results.every((result) => result.ok) ? 0 : 1;
}

const COMMANDS = {
  init: runInit,
  sync: runSync,
  doctor: runDoctorCommand,
  detect: (root) => {
    console.log(JSON.stringify(detectProject(root), null, 2));
    return 0;
  },
};

export async function run(argv) {
  const { command, root, options } = parseCommand(argv);
  if (options.version) {
    console.log(readVersion());
    return 0;
  }
  const handler = COMMANDS[command];
  if (options.help || !handler) {
    console.log(HELP);
    return handler || command === "help" ? 0 : 1;
  }
  return handler(root, options);
}
