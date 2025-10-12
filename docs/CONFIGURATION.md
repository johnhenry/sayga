# Configuration Guide

This document explains Sayga's configuration system, environment variables, and settings.

## Table of Contents

- [Configuration Hierarchy](#configuration-hierarchy)
- [Directory Structure](#directory-structure)
- [Settings File Format](#settings-file-format)
- [Environment Variables](#environment-variables)
- [MCP Configuration](#mcp-configuration)

---

## Configuration Hierarchy

Sayga reads configuration from **5 sources** with the following priority (highest first):

```
1. CLI Arguments         --model opus
2. Environment Variables ANTHROPIC_MODEL=opus
3. Project Config        ./.clauderc
4. User Config          ~/.claude/settings.json
5. Defaults             Built-in defaults
```

---

## Directory Structure

### User Configuration Directory

Complete `~/.claude/` layout:

```
~/.claude/
├── settings.json              # Global user settings
├── settings.local.json        # Local overrides (gitignored)
├── CLAUDE.md                  # User-level instructions (system prompt)
├── history.jsonl              # Conversation history (append-only)
├── .checksums                 # Integrity verification
│
├── commands/                  # Custom slash commands
│   ├── analyze.md
│   ├── build.md
│   ├── deploy.md
│   └── [custom-command].md
│
├── shared/                    # Shared configuration files
│   ├── universal-constants.yml
│   ├── flag-inheritance.yml
│   └── ...
│
├── projects/                  # Per-project settings
│   ├── -Users-johnhenry-Projects-foo/
│   │   ├── settings.json
│   │   ├── .mcp.json
│   │   └── CLAUDE.md          # Project-specific instructions
│   └── ...
│
├── plugins/                   # Installed plugins
│   └── ...
│
├── ide/                       # IDE integration state
│   └── ...
│
├── debug/                     # Debug logs (with DEBUG=*)
│   ├── 2025-10-10-session-abc123.log
│   └── ...
│
├── shell-snapshots/           # Shell state snapshots
│   └── ...
│
└── file-history/              # File modification history
    └── ...
```

### Project Configuration

```
.claude/
├── config.json              # Project configuration
└── CLAUDE.md                # Project instructions (future)
```

---

## Settings File Format

### User Settings

**~/.claude/settings.json:**

```json
{
  // UI Configuration
  "alwaysThinkingEnabled": false,
  "verbose": false,

  // Permission Management
  "permissions": {
    "allow": [
      "Bash(git:*)",
      "Bash(npm:*)",
      "WebFetch(domain:github.com)",
      "mcp__ide__getDiagnostics"
    ],
    "deny": [
      "Bash(rm:-rf)",
      "Edit(file:/etc/*)"
    ]
  },

  // MCP Configuration
  "enableAllProjectMcpServers": true,

  // Model Configuration
  "defaultModel": "claude-sonnet-4-5-20250929",
  "fallbackModel": "claude-3-5-sonnet-20241022",

  // Session Configuration
  "maxHistoryEntries": 1000,
  "sessionTimeout": 3600000,

  // Output Configuration
  "outputStyle": "default",
  "colorScheme": "auto"
}
```

### Project Settings

**.clauderc** or **~/.claude/projects/[project]/settings.json:**

```json
{
  "workspaceRoot": "/Users/johnhenry/Projects/myapp",
  "additionalDirectories": [
    "/Users/johnhenry/Projects/shared-lib"
  ],
  "excludePatterns": [
    "**/node_modules/**",
    "**/.git/**",
    "**/dist/**",
    "**/*.log"
  ],
  "model": "claude-opus-4",
  "tools": {
    "enabled": ["Read", "Edit", "Bash", "Grep"],
    "disabled": ["Write"]
  }
}
```

---

## Environment Variables

### Core Configuration

```bash
# API Authentication
export ANTHROPIC_API_KEY="sk-ant-..."
export ANTHROPIC_BASE_URL="https://api.anthropic.com"  # Or proxy

# Model Selection
export ANTHROPIC_MODEL="claude-sonnet-4-5-20250929"

# Directories
export CLAUDE_CONFIG_DIR="$HOME/.claude"
export CLAUDE_CODE_DEBUG_LOGS_DIR="$HOME/.claude/debug"
```

### Cloud Providers

```bash
# AWS Bedrock
export AWS_REGION="us-east-1"
export AWS_DEFAULT_REGION="us-east-1"
export AWS_ACCESS_KEY_ID="..."
export AWS_SECRET_ACCESS_KEY="..."

# Google Vertex AI
export CLOUD_ML_REGION="us-central1"
export GOOGLE_APPLICATION_CREDENTIALS="/path/to/credentials.json"
export VERTEX_REGION_CLAUDE_3_5_SONNET="us-east5"
export VERTEX_REGION_CLAUDE_3_5_HAIKU="us-east5"
```

### Development & Debugging

```bash
# Debug Logging
export DEBUG="sayga:*"                    # All Sayga logs
export DEBUG="sayga:http,sayga:tools"   # Specific subsystems
export DEBUG_SDK="true"                     # Anthropic SDK logs
export NODE_ENV="development"

# Performance Tuning
export COREPACK_ENABLE_AUTO_PIN="0"         # Disable corepack auto-pin
```

### File Operations

```bash
# Ripgrep Configuration
export USE_BUILTIN_RIPGREP="true"           # Force bundled ripgrep
export USE_BUILTIN_RIPGREP="false"          # Use system ripgrep

# Chokidar (File Watching)
export CHOKIDAR_USEPOLLING="false"          # Use native fs.watch (faster)
export CHOKIDAR_USEPOLLING="true"           # Use polling (safer, slower)
export CHOKIDAR_INTERVAL="100"              # Polling interval (ms)
```

### AI Features

```bash
# Extended Thinking
export MAX_THINKING_TOKENS="31999"          # Force UltraThink mode
export ALWAYS_THINK="true"                  # Enable thinking for all responses
export DISABLE_INTERLEAVED_THINKING="false" # Enable interleaved thinking

# Prompt Caching
export USE_API_CONTEXT_MANAGEMENT="true"    # Enable API context management

# File Checkpointing
export CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING="false"  # Enable checkpointing
```

### Analytics & Telemetry

```bash
# Statsig (Feature Flags & Analytics)
export STATSIG_API_KEY="..."
export STATSIG_ENVIRONMENT_TIER="production"  # or "staging", "development"

# OpenTelemetry
export OTEL_EXPORTER_OTLP_ENDPOINT="http://localhost:4318"
export OTEL_SERVICE_NAME="sayga"
```

### Testing & Internal

```bash
# Minimatch Testing
export __MINIMATCH_TESTING_PLATFORM__="node"

# MCP Configuration
export MAX_MCP_OUTPUT_TOKENS="25000"        # MCP output limit
```

---

## MCP Configuration

### MCP Server Configuration File

**~/.claude/projects/[project]/.mcp.json:**

```json
{
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "ghp_..."
      }
    },
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/path/to/workspace"]
    }
  }
}
```

### MCP CLI Commands

```bash
# List configured servers
sayga mcp list

# Add MCP server
sayga mcp add <name> <command>

# Remove MCP server
sayga mcp remove <name>

# Import from Claude Desktop
sayga mcp add-from-claude-desktop

# Run as MCP server
sayga mcp serve
```

### MCP Runtime Options

```bash
# Load specific MCP config
sayga --mcp-config ~/.claude/projects/myproject/.mcp.json

# Strict mode (only use specified config)
sayga --strict-mcp-config --mcp-config config.json

# Enable all project MCP servers
sayga --enable-all-project-mcp-servers
```
