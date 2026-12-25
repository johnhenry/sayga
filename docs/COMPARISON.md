# Sayga compared with opencode, Codex CLI, Gemini CLI and Aider

Read on 2026-12-24. Answers [issue #5](https://github.com/johnhenry/sayga/issues/5): features, code structure, documentation, and a plan for improving Sayga.

**How this was made.** The five public repositories were cloned and read at the commits below. None of the four other tools was installed or run, so their columns say what their own docs and source describe, not what was tested. Sayga was built, type-checked, linted, tested and audited on Linux with Node 26. Links point at the exact commit that was read. These projects change every week, so check the date before relying on a row.

## Short version

- Sayga has the right basic parts: a streaming chat UI, nine tools, MCP, hooks, sessions, checkpoints, `CLAUDE.md` loading, and three model providers.
- Its biggest gap is not a missing feature. It is that several features the README lists are not connected to anything, and the test suite does not test Sayga.
- The four others are well ahead on scripted use, safety controls, subagents, and automated testing.
- Recommended order: make the docs true and the tests real, connect or remove what is half built, then add features.

## Snapshot

| | Sayga | opencode | Codex CLI | Gemini CLI | Aider |
| --- | --- | --- | --- | --- | --- |
| Commit read | [`c6d2ea4`](https://github.com/johnhenry/sayga/tree/c6d2ea4e8b50a5a051e122cc820733dad06a7d00) | [`16cf4be`](https://github.com/anomalyco/opencode/tree/16cf4bee32b7d609fbd7e6116464d10e2fff60dc) | [`f8cc658`](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412) | [`6506765`](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a) | [`5dc9490`](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c) |
| Latest release | none | v2.6.7, 2026-12-22 | 0.180.0, 2026-12-23 | v0.74.1, 2026-12-17 | v0.86.0, 2025-08-09 (GitHub release) |
| Last commit read | 2025-10-12 | December 2026 | December 2026 | December 2026 | 2026-05-22 |
| Main language | TypeScript | TypeScript, some Rust | Rust | TypeScript | Python |
| Licence | none in the repo | MIT | Apache-2.0 | Apache-2.0 | Apache-2.0 |
| GitHub stars | not compared | about 236,000 | about 140,000 | about 110,000 | about 51,000 |

Two things changed since the issue was written:

- `sst/opencode` now redirects to `anomalyco/opencode`, and version 2 changed its config and permission names ([migration guide](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/migrate-v1.mdx)).
- The Gemini CLI README says the tool is now for enterprise Code Assist users, and that free and Google AI plans moved to Antigravity CLI on 2026-06-18 ([README](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/README.md)). It is still a useful TypeScript and Ink codebase to learn from.

## Features

"Not found" means it was not found in the docs and source that were read. It is not proof that the feature is absent.

| Feature | Sayga | opencode | Codex CLI | Gemini CLI | Aider |
| --- | --- | --- | --- | --- | --- |
| Models | Anthropic, Ollama, Apple Foundation Models | Large catalog from models.dev, plus custom ([providers](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/providers.mdx)) | OpenAI, Amazon Bedrock, Ollama, LM Studio ([source](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/model-provider-info/src/lib.rs)) | Gemini; a local Gemma model can do routing ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/core/local-model-routing.md)) | Most hosted and local models ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/llms.md)) |
| Built-in tools | Read, Write, Edit, Glob, Grep, Bash, WebFetch, WebSearch, Task ([source](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/services/tools/ToolManager.ts)) | Similar set, plus browser control ([tools](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/tools.mdx)) | Shell, patch, plan, image view, subagents, more ([handlers](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/core/src/tools/handlers)) | Files, shell, web, to-dos, tracker, ask-user, planning ([docs](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/tools)) | No general tool set; the model returns edits in set formats ([coders](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/coders)) |
| Scripted use | `-p` prints text; no tools are passed ([source](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/cli/commands/chat.ts)) | `opencode run`, JSON lines, continue a session ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/cli/commands.mdx)) | `codex exec`, JSON lines, output schema ([source](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/exec/src/cli.rs)) | `-p`, JSON, stream JSON, documented exit codes ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/headless.md)) | `--message`, Python scripting ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/scripting.md)) |
| Permissions | Ask, allow all, deny all, saved rules | Ordered allow, ask and deny rules per action and resource ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/permissions.mdx)) | Approval settings plus a command rule language ([execpolicy](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/execpolicy/README.md)) | Policy files with rules ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/reference/policy-engine.md)) | Asks for confirmation; `--yes` accepts all ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/scripting.md)) |
| OS sandbox | No | No, stated plainly ([SECURITY.md](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/SECURITY.md)) | Yes: bubblewrap and seccomp on Linux, Seatbelt on macOS, Windows support ([Linux](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/linux-sandbox/README.md), [all](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/sandboxing/src)) | Yes, optional ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/sandbox.md)) | Not found |
| Subagents | One model call, no tools, Anthropic only ([source](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/services/agents/AgentManager.ts)) | Own prompt, model and permissions ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/agents.mdx)) | Multi-agent tools ([source](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/core/src/tools/handlers/multi_agents_v2)) | Own prompt, tools and context ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/core/subagents.md)) | Architect mode pairs two models ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/usage/modes.md)) |
| Read-only planning | No | `plan` agent ([README](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/README.md)) | `/plan` ([source](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/tui/src/slash_command.rs)) | Plan mode, available by default ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/plan-mode.md)) | `ask` mode ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/usage/modes.md)) |
| Undo | `/checkpoint` and `/rewind`; `/undo` removes messages, not file changes | Snapshots around each model step, `/undo`, `/redo` ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/snapshots.mdx)) | Not checked | Shadow Git repo, `/restore`, off by default ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/checkpointing.md)) | One Git commit per edit, `/undo` ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/git.md)) |
| Long conversations | `/compact`, run by hand; keeps 10 messages by default | Automatic and manual ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/compaction.mdx)) | `/compact` and compaction code in core ([source](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/core/src/compact.rs)) | Compression service in core ([source](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/packages/core/src/context/chatCompressionService.ts)) | Chat history summary ([source](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/history.py)) |
| Prompt caching | Manager exists, not connected | Used, and can be kept warm ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/warming.mdx)) | Not checked | Automatic with an API key ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/token-caching.md)) | `--cache-prompts` ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/usage/caching.md)) |
| MCP | Client and server | Client, local and remote, OAuth ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/mcp-servers.mdx)) | Client ([source](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/codex-mcp)) | Client, including resources ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/tools/mcp-server.md)) | Not found |
| Hooks, plugins, skills | Hooks before and after tools; other hook types are declared | Plugins and skills ([plugins](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/plugins.mdx), [skills](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/skills.mdx)) | Hooks, plugins, skills ([hooks](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/hooks), [plugins](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/plugin), [skills](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/skills)) | Hooks, extensions, skills ([hooks](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/hooks/index.md), [skills](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/skills.md)) | Not found |
| Project instructions | `CLAUDE.md` | `AGENTS.md`, falls back to `CLAUDE.md` ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/instructions.mdx)) | `AGENTS.md` ([docs](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/docs/agents_md.md)) | `GEMINI.md` ([docs](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/gemini-md.md)) | Conventions file ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/usage/conventions.md)) |
| Code awareness | Search tools only | Search tools; version 2 does not run language servers ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/migrate-v1.mdx)) | File search ([source](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/file-search)) | Search tools | Ranked map of the whole repo ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/repomap.md)) |
| Checks after edits | No | Formatters, off by default ([docs](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/formatters.mdx)) | Not checked | Not checked | Lint after each edit, optional tests ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/usage/lint-test.md)) |
| Editor and other clients | No | Agent Client Protocol, desktop, web ([ACP](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content/cli/acp.mdx)) | App server used by its other clients, TypeScript and Python SDKs ([server](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs/app-server/README.md), [SDK](https://github.com/openai/codex/blob/f8cc658d4616a071489aa0d2d67a04b57cb20412/sdk/typescript/README.md)) | Agent Client Protocol, VS Code companion, SDK ([ACP](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/acp-mode.md), [SDK](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/packages/sdk)) | Watches files for comments, browser UI ([docs](https://github.com/Aider-AI/aider/blob/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/usage/watch.md)) |

### What each one does best

- **opencode**: one permission model shared by every agent, and undo that restores both files and conversation.
- **Codex CLI**: OS-level sandboxing, and rules that carry their own example commands, checked when the rules load.
- **Gemini CLI**: scripted use with documented events and exit codes, and tests of agent behaviour as well as code.
- **Aider**: the repo map, a Git commit per change, and a lint and test loop, in a small codebase.

## Code structure

| | Layout | What to take from it |
| --- | --- | --- |
| Sayga | One package. 154 TypeScript files and about 25,700 lines under `src`. [`Chat.tsx`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/ui/Chat.tsx) is 1,650 lines and creates the services, registers commands, runs the conversation and draws the screen. | |
| opencode | A monorepo with separate schema, core, protocol, server, client, CLI and UI [packages](https://github.com/anomalyco/opencode/tree/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/packages). [AGENTS.md](https://github.com/anomalyco/opencode/blob/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/AGENTS.md) states which may depend on which. | Write down the allowed dependency direction. |
| Codex CLI | A Rust workspace of over 100 crates ([codex-rs](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/codex-rs)). The terminal UI, `exec` and app server are separate from core. | Interactive and scripted modes share one engine. |
| Gemini CLI | npm workspaces: [`core`, `cli`, `sdk` and others](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/packages). Core has no UI. | The closest match to Sayga's stack, and the best model for a split. |
| Aider | A flat Python package of about 13,400 lines in its top-level modules ([aider](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider)), with one class per edit format. | A small tool does not need many packages. |

### Tests and automation

| | Tests | Automation |
| --- | --- | --- |
| Sayga | 5 test files, of which `npm test` runs one | No CI workflows |
| opencode | About 1,300 test files in `packages` and `services` | [Checks for tests, docs, desktop and Nix](https://github.com/anomalyco/opencode/tree/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/.github/workflows) |
| Codex CLI | About 2,000 Rust test files and about 2,000 snapshot files | [CI, release and dependency checks](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/.github/workflows) |
| Gemini CLI | Over 1,000 test files in `packages`, plus [integration tests](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/integration-tests) and [behaviour evals](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/evals) | [CI, end-to-end, nightly evals, performance and memory](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/.github/workflows) |
| Aider | 36 test files, plus a [benchmark](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/benchmark) of real editing tasks | [Linux, Windows and Docker tests](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/.github/workflows) |

Test file counts are by file name and are only a rough guide to size.

## Documentation

| | Where | Notes |
| --- | --- | --- |
| Sayga | README, 9 files in `docs/`, and long plans and reports at the top level | Good index and per-topic files. Several claims do not match the code (next section). |
| opencode | [Docs site source in the repo](https://github.com/anomalyco/opencode/tree/16cf4bee32b7d609fbd7e6116464d10e2fff60dc/services/site/src/docs/content), translated | Each page starts with a working example. States its limits, such as having no sandbox. |
| Codex CLI | [`docs/`](https://github.com/openai/codex/tree/f8cc658d4616a071489aa0d2d67a04b57cb20412/docs) is mostly short pointers to a hosted site | Crate READMEs are detailed. The user docs cannot be read from the repo alone. |
| Gemini CLI | [`docs/`](https://github.com/google-gemini/gemini-cli/tree/65067659da4db7a7f354379b7aa118b3cf2b749a/docs) split into CLI, core, tools, hooks, reference and tutorials | The best model for Sayga: everything is in the repo and in Markdown. |
| Aider | [Site source in the repo](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs) | Organised by task, with a [troubleshooting](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c/aider/website/docs/troubleshooting) section and published benchmark results. |

## Where Sayga stands today

Measured at commit `c6d2ea4`.

| README or docs say | What was found |
| --- | --- |
| 81% parity, 33 of 45 features | 33 of 45 is 73%. |
| About 8,000 lines, 88 files | About 25,700 lines, 154 files. |
| 36.37 kB bundle | The build passes, but its main chunk is about 6 MB. |
| Full test coverage | `npm test` ran 10 tests: 9 passed, 1 failed. Its file pattern finds only [`mcp-behavior.test.js`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/tests/integration/mcp-behavior.test.js), and that file runs the installed `claude` command, not Sayga. |
| Strict TypeScript | `npm run typecheck` reports 77 errors. |
| Prompt caching saves about 90% | [`PromptCacheManager`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/services/ai/PromptCacheManager.ts) is used only by a hook that no component calls. No request sets it. |
| UltraThink mode | Same: [`ThinkingManager`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/services/ai/ThinkingManager.ts) is reached only through an unused hook. |
| Architecture diagram with Bedrock, Vertex and Statsig | [`package.json`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/package.json) has none of them as dependencies. |

Also found:

- [`program.ts`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/cli/program.ts) declares options that nothing in `src` reads, including `--output-format`, `--input-format`, `--dangerously-skip-permissions`, `--mcp-config`, `--add-dir` and `--setting-sources`. They are accepted and have no effect.
- The Task tool's agents make one model call without tools. The built-in prompts tell them they have tools.
- Agents always use the Anthropic API and need its key, even when the chat uses Ollama.
- [`/compact --ai`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/services/commands/commands/compact.ts) calls a `summarize` method that [`ConversationSummarizer`](https://github.com/johnhenry/sayga/blob/c6d2ea4e8b50a5a051e122cc820733dad06a7d00/src/services/ai/ConversationSummarizer.ts) does not have, so it always reports a failure. This is one of the 77 type errors.
- Model names are written into the code (`claude-sonnet-4-5-20250929`) in 12 files.
- `npm audit` lists 23 published advisories in the dependency tree. Lint has 0 errors and 249 warnings.
- There is no licence file, so others have no stated right to use or contribute to the code.

## Improvement plan

Sizes are relative: S is one small pull request, M is a few, L is a project of its own. Each step should be its own issue.

### Phase 1: make it trustworthy

| # | Step | Size | Done when |
| --- | --- | --- | --- |
| 1 | Correct the README, FEATURES and ARCHITECTURE claims listed above. Mark unconnected features as "not connected yet". | S | Every number comes from a command that a reader can run. |
| 2 | Choose a licence and add `LICENSE`. This is the owner's decision. | S | The file exists and `package.json` names it. |
| 3 | Point the tests at the built Sayga, and add a fake model provider so that chat and tools can be tested offline. | M | `npm test` never starts `claude`, finds every test file, and passes without an API key. |
| 4 | Fix the 77 type errors. | M | `npm run typecheck` passes. |
| 5 | Add CI for build, typecheck, lint and tests. | S | A pull request shows the four checks. |
| 6 | Update dependencies. The Anthropic SDK is pinned to the 0.30 line. | M | `npm audit` has no high or critical findings, or each one left is explained. |

### Phase 2: connect or remove what exists

| # | Step | Size | Done when |
| --- | --- | --- | --- |
| 7 | For each ignored option, implement it or remove it. Unknown options should fail. | M | A test checks that every declared option is read. |
| 8 | Move the conversation loop out of `Chat.tsx` into a module with no UI, and use it for `-p` as well. | L | `sayga -p` can read a file with a tool, under the same permission rules as chat. |
| 9 | Add `--output-format json` and `stream-json`, a turn limit, and documented exit codes. Gemini CLI's [headless page](https://github.com/google-gemini/gemini-cli/blob/65067659da4db7a7f354379b7aa118b3cf2b749a/docs/cli/headless.md) is a good pattern. | M | A script can tell success, bad input and turn limit apart. |
| 10 | Connect prompt caching and extended thinking to requests, or delete both. | M | A test inspects the request that is sent, and `/usage` shows cached tokens. |
| 11 | Give agents the tool loop, their own allowed tools, and the provider in use. | M | The code search agent can search files with any provider that supports tools. |
| 12 | Delete services that nothing imports, and move old plans and reports out of the top level. | S | No unused service modules remain. |

### Phase 3: close the main feature gaps

| # | Step | Size | Learn from |
| --- | --- | --- | --- |
| 13 | Permission rules with allow, ask and deny per tool and resource, and tests for each rule. | M | opencode, Codex CLI |
| 14 | Read-only plan mode. | S | Gemini CLI, opencode |
| 15 | Optional sandbox for shell commands. Start with a container, then add native support. | L | Gemini CLI, Codex CLI |
| 16 | Automatic compaction near the context limit that keeps recent messages. | M | opencode |
| 17 | Read `AGENTS.md` as well as `CLAUDE.md`. | S | opencode |
| 18 | Run a configured lint or test command after edits and give failures back to the model. | M | Aider |
| 19 | Snapshot before each edit, so that undo needs no manual checkpoint. | M | opencode, Gemini CLI |

### Phase 4: choose a direction

Sayga will not match these projects feature for feature, and does not need to. Two directions fit what it already has:

- **Local-first (recommended).** Sayga already supports Ollama and Apple Foundation Models. A small, readable CLI that works well with local models would be distinct. It would need a repo map like Aider's, short prompts, and tests on small models.
- **Claude Code compatible.** Keep following the official CLI. The target moves constantly, and parity is hard to prove.

Until that is chosen, leave these out: desktop app, cloud sessions, plugin marketplace, voice, and an editor extension. If editor support is wanted later, the Agent Client Protocol that opencode and Gemini CLI use avoids writing one extension per editor.

### Suggested first three pull requests

1. Step 1, correct the docs.
2. Steps 3 and 5, real tests with CI.
3. Step 7, the ignored options.

## What was not checked

- None of the four other tools was run, so speed, answer quality and ease of use are not compared.
- Hosted docs outside the repositories were not read. This matters most for Codex CLI.
- Cells marked "Not checked" were not looked into.
- Sayga was not run against a live model. Findings about it come from its source and its build, typecheck, lint, test and audit output.
