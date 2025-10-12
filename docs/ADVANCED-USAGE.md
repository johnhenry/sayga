# Advanced Usage Patterns

This document covers advanced features and usage patterns for power users.

## Table of Contents

- [UltraThink Mode](#ultrathink-mode)
- [Session Forking](#session-forking)
- [Pipeline Integration](#pipeline-integration)
- [Sub-Agent Usage](#sub-agent-usage)
- [Debugging](#debugging)
- [CI/CD Integration](#cicd-integration)
- [Multi-Provider Support](#multi-provider-support)

---

## UltraThink Mode

For complex reasoning tasks, use the `ultrathink` keyword to activate extended thinking mode.

### Features

- **31,999 token thinking budget** (vs 1,024 standard)
- Visual indicator: Rainbow shimmer colors in UI
- Automatic activation on keyword detection
- Model-specific optimization

### Usage

```bash
sayga
> ultrathink about the optimal database schema for this project

# This activates deep reasoning mode
# Claude will use up to 31,999 tokens for internal thinking
```

### Configuration

```bash
# Force UltraThink for all requests
export MAX_THINKING_TOKENS="31999"

# Enable thinking blocks in all responses
export ALWAYS_THINK="true"
```

---

## Session Forking

Create multiple branches from a single conversation to explore different approaches.

### Basic Forking

```bash
# Main thread
sayga "Design user authentication"
# Session: abc123

# Branch 1: OAuth implementation
sayga --resume abc123 --fork-session "Implement OAuth"
# New session: def456, inherits abc123 history

# Branch 2: JWT implementation
sayga --resume abc123 --fork-session "Implement JWT"
# New session: ghi789, inherits abc123 history
```

### Benefits

- Explore multiple solutions from same starting point
- Preserve original conversation
- Compare different approaches
- Maintain conversation context across branches

---

## Pipeline Integration

Integrate Sayga into shell pipelines and automation workflows.

### Generate and Format Code

```bash
# Generate code and format
echo "Create a React component" | \
  sayga --print | \
  prettier --stdin-filepath component.tsx
```

### Process Multiple Files

```bash
# Optimize all TypeScript files
find src/ -name "*.ts" -type f | \
  while read file; do
    echo "Optimize $file" | sayga --print
  done
```

### Multi-Stage Pipeline

```bash
# Create, review, format, and save
echo "Create user authentication" | \
  sayga --print | \
  sayga --print "Review this code for security issues" --output-format json | \
  jq -r '.result' | \
  prettier --stdin-filepath auth.ts | \
  tee src/auth.ts
```

---

## Sub-Agent Usage

Spawn specialized agents for specific tasks with the Task tool.

### Code Search Agent

```bash
sayga
> Use the code-search agent to find all authentication code

# Spawns dedicated sub-agent with Glob/Grep tools
# Autonomously searches codebase
# Returns formatted report
```

### Research Agent

```bash
sayga
> Use the research agent to find documentation on OAuth 2.0

# Spawns dedicated sub-agent with WebSearch/WebFetch tools
# Gathers information from web
# Synthesizes findings into report
```

### General Purpose Agent

```bash
sayga
> Delegate analyzing the database schema to a sub-agent

# Spawns general-purpose agent
# Has access to all tools
# Works autonomously on task
```

---

## Debugging

Advanced debugging techniques for troubleshooting and development.

### Debug Categories

```bash
# Enable specific debug categories
sayga --debug "api,tools"

# Debug everything except noisy categories
sayga --debug "!statsig,!file" --verbose

# View detailed tool parameters
sayga --verbose "Perform complex task"
```

### Debug Environment Variables

```bash
# Enable all Sayga debug logs
export DEBUG="sayga:*"

# Enable specific subsystems
export DEBUG="sayga:http,sayga:tools,sayga:mcp"

# Enable SDK debugging
export DEBUG_SDK="true"
```

### Debug Output

Debug logs are saved to `~/.claude/debug/` when `DEBUG` is set:

```bash
~/.claude/debug/
├── 2025-10-10-session-abc123.log
├── 2025-10-11-session-def456.log
└── ...
```

---

## CI/CD Integration

Integrate Sayga into continuous integration and deployment pipelines.

### GitHub Actions Example

```yaml
name: AI Code Review

on: pull_request

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Install Sayga
        run: npm install -g sayga

      - name: Run AI Review
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          git diff origin/main...HEAD | \
            sayga --print \
              --output-format json \
              --permission-mode bypassPermissions \
              "Review this diff for security issues, bugs, and code quality" \
            > review.json

      - name: Post Review
        run: |
          jq -r '.result' review.json | \
            gh pr comment ${{ github.event.pull_request.number }} --body-file -
```

### GitLab CI Example

```yaml
ai-review:
  stage: review
  script:
    - npm install -g sayga
    - |
      git diff origin/main...HEAD | \
        sayga --print "Review this code" > review.txt
    - cat review.txt
  only:
    - merge_requests
```

### Pre-commit Hook

```bash
#!/bin/bash
# .git/hooks/pre-commit

# Get staged changes
DIFF=$(git diff --cached)

# Review with Sayga
REVIEW=$(echo "$DIFF" | sayga --print "Quick code review")

# Display review
echo "$REVIEW"

# Ask for confirmation
read -p "Proceed with commit? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
fi
```

---

## Multi-Provider Support

Use different AI providers (Anthropic, Ollama) with the same interface.

### Anthropic (Default)

```bash
# Use Anthropic's Claude
sayga "Tell me about TypeScript"

# Specify Anthropic explicitly
sayga --provider anthropic --model claude-sonnet-4-5-20250929 "Hello"
```

### Ollama (Local Models)

```bash
# Use Ollama with local models
sayga --provider ollama --model llama2 "Explain async/await"

# With custom Ollama host
sayga --provider ollama \
  --ollama-host http://localhost:11434 \
  --model codellama \
  "Write a function to parse JSON"
```

### List Available Models

```bash
# List Anthropic models
sayga mcp list-models

# List Ollama models
sayga mcp list-models --provider ollama
```

### Environment Configuration

```bash
# Set default provider
export AI_PROVIDER="ollama"
export OLLAMA_HOST="http://localhost:11434"

# Run with defaults
sayga --model llama2 "Hello"
```

### Benefits

- **No API costs** with local models (Ollama)
- **Privacy** - data stays on your machine
- **Offline usage** - no internet required
- **Consistent interface** - same commands work across providers
- **Easy switching** - change provider with single flag
