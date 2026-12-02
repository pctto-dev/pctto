# pctto

Harness engineering kit for AI coding agents. One command gives any repository the instructions,
skills, quality gates and safety rails that make Claude Code, Codex, Antigravity and other agents
work well, and keeps them in step as the project grows.

> Status: early skeleton (0.0.x). Interfaces will change. Feedback and contributions are welcome.

## Quick start

```sh
npx pctto init      # set up the harness in the current project
npx pctto doctor    # check it
```

Then open your agent and ask it to run the `adapt-harness` skill. It reads your stack, checks the
official documentation and proposes the quality gate, rules and permissions for you to approve.
Lost at any point? Ask your agent for `help`: it tells you where the work stands and what to do next.

## Commands

| Command | What it does |
| ------- | ------------ |
| `pctto init [dir] [--force]` | Copies the core harness; keeps existing files unless `--force` |
| `pctto doctor [dir] [--json]` | Audits the harness; exits 1 on failure, so it fits CI |
| `pctto sync [dir] [--verify]` | Copies `.agents/` skills to each agent folder, or verifies the copies |
| `pctto detect [dir]` | Lists the stacks and agents found in the project |

## Why "pctto"

Persona, Context, Task, Techniques, Output: the five parts of a well-formed instruction to an
agent. See [docs/vision.md](docs/vision.md) for the full rationale and roadmap.

## Requirements

Node.js 20 or later. No other dependencies. Works on Linux, macOS and Windows.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Stack packs for your favorite framework are the most
valuable contribution.

## License

[MIT](LICENSE)
