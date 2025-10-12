# Architecture

This document describes the architecture and design of Sayga.

## Table of Contents

- [High-Level Architecture](#high-level-architecture)
- [Services Architecture](#services-architecture)
- [Request Flow](#request-flow)
- [Tool Execution Flow](#tool-execution-flow)
- [Data Flow](#data-flow)
- [Design Principles](#design-principles)
- [File System Layout](#file-system-layout)

---

## High-Level Architecture

```mermaid
graph TB
    subgraph "User Interface Layer"
        CLI[Commander.js<br/>CLI Parser]
        UI[Ink + React<br/>Terminal UI]
        Chalk[Chalk<br/>Styling]
        Highlight[Highlight.js<br/>Syntax Colors]
    end

    subgraph "Application Core"
        Core[Application Logic]
        Config[Configuration<br/>Management]
        Hooks[Event Hooks]
    end

    subgraph "Service Layer"
        SDK[Claude SDK<br/>@anthropics/claude-agent-sdk]
        HTTP[Axios<br/>HTTP Client]
        Statsig[Statsig<br/>Analytics]
    end

    subgraph "Utility Layer"
        Validation[Zod<br/>Schema Validation]
        FileOps[File Operations]
        Search[Ripgrep<br/>Fast Search]
        Watch[Chokidar<br/>File Watching]
        Utils[Lodash<br/>Utilities]
    end

    subgraph "External Services"
        Anthropic[Anthropic API<br/>api.anthropic.com]
        Bedrock[AWS Bedrock]
        Vertex[Google Vertex AI]
        Stats[Statsig API]
    end

    CLI --> Core
    UI --> Core
    Chalk --> UI
    Highlight --> UI

    Core --> SDK
    Core --> FileOps
    Core --> Validation
    Core --> Search
    Core --> Watch

    SDK --> HTTP
    Statsig --> HTTP
    HTTP --> Anthropic
    HTTP --> Bedrock
    HTTP --> Vertex
    HTTP --> Stats

    Utils -.-> Core
    Utils -.-> FileOps

    style UI fill:#e1f5ff
    style SDK fill:#ffe1e1
    style HTTP fill:#ffe1e1
    style Anthropic fill:#ffcccc
```

---

## Services Architecture

Sayga is organized into 14 service modules, each handling a specific aspect of the application.

### Service Overview

1. **AI Services** (`src/services/ai/`)
   - `client.ts` - Anthropic SDK integration, streaming, tool execution
   - `ThinkingManager.ts` - Extended thinking and UltraThink
   - `PromptCacheManager.ts` - Token usage optimization
   - `ConversationSummarizer.ts` - Context window management

2. **Tools** (`src/services/tools/`)
   - `ToolManager.ts` - Tool registration and execution
   - `definitions.ts` - Anthropic tool format definitions
   - `handlers/` - 9 tool implementations
   - `types.ts` - TypeScript interfaces

3. **Permissions** (`src/services/permissions/`)
   - `PermissionManager.ts` - Security and authorization
   - `types.ts` - Permission rule types

4. **History** (`src/services/history/`)
   - `manager.ts` - Conversation history (JSONL)
   - `FileHistoryManager.ts` - File snapshots
   - `GitCheckpointManager.ts` - Shadow git repos

5. **MCP** (`src/services/mcp/`)
   - `manager.ts` - MCP server lifecycle
   - `client.ts` - MCP client connections
   - `server.ts` - MCP server mode
   - `protocol.ts` - JSON-RPC 2.0 implementation
   - `tools.ts` - MCP tool integration

6. **Commands** (`src/services/commands/`)
   - `SlashCommandHandler.ts` - Command dispatcher
   - `commands/` - 14 slash command implementations

7. **Rendering** (`src/services/rendering/`)
   - `TextCursor.ts` - Cursor positioning
   - `TextMeasurement.ts` - Text metrics
   - `codeHighlight.ts` - Syntax highlighting (highlight.js)

8. **Context** (`src/services/context/`)
   - `ContextManager.ts` - Context window management

9. **Session** (`src/services/session/`)
   - `SessionManager.ts` - Session lifecycle

10. **Filesystem** (`src/services/filesystem/`)
    - `FileManager.ts` - File operations

11. **Authentication** (`src/services/auth/`)
    - `token-manager.ts` - API key storage

12. **Clipboard** (`src/services/clipboard/`)
    - `ClipboardManager.ts` - Cross-platform clipboard

13. **Features** (`src/services/features/`)
    - `BetaFeatureManager.ts` - Feature flags

14. **State** (`src/services/state/`)
    - `AppStateManager.ts` - Application state persistence

---

## Request Flow: AI Interaction

```mermaid
sequenceDiagram
    participant User
    participant Commander
    participant Ink/React
    participant Core
    participant Zod
    participant SDK
    participant Axios
    participant Anthropic
    participant Statsig

    User->>Commander: Execute command
    Commander->>Core: Parse & route
    Core->>Ink/React: Render UI
    Ink/React->>User: Show prompt

    User->>Ink/React: Enter input
    Ink/React->>Core: Process input
    Core->>Zod: Validate request

    alt validation success
        Zod-->>Core: Valid
        Core->>Statsig: Log event (start)
        Core->>SDK: Send AI request
        SDK->>Axios: HTTP POST
        Axios->>Anthropic: API call

        Anthropic-->>Axios: Streaming response
        Axios-->>SDK: Stream chunks
        SDK-->>Core: Process chunks

        loop For each chunk
            Core->>Ink/React: Update UI
            Ink/React->>User: Display response
        end

        Core->>Statsig: Log event (complete)
    else validation error
        Zod-->>Core: Invalid
        Core->>Ink/React: Show error
        Ink/React->>User: Display error
    end
```

---

## Tool Execution Flow

```
1. User message → AI Client
2. AI Client → Anthropic API (with tool definitions)
3. API responds with tool_use block
4. AI Client → Tool Executor (tool name + input)
5. Tool Executor → Permission Manager
6. Permission Manager → User prompt (if needed)
7. User approves → Tool Handler executes
8. Tool Handler → Result
9. Result → AI Client (as tool_result)
10. AI Client → Anthropic API (continues conversation)
11. API → Final response
12. Final response → User
```

---

## Data Flow

```
User Input
    ↓
CLI Parser (Commander.js)
    ↓
Chat Component (Ink/React)
    ↓
AI Client (Anthropic SDK)
    ↓
Tool Executor
    ↓
Permission Check
    ↓
Tool Handler
    ↓
File System / API / Process
```

---

## Design Principles

1. **Separation of Concerns**
   - CLI layer (Commander.js)
   - Service layer (business logic)
   - UI layer (Ink/React)
   - Tool layer (isolated handlers)

2. **Dependency Injection**
   - Services injected into components
   - Tool executor pattern
   - Configuration providers

3. **Type Safety**
   - Strict TypeScript
   - Zod validation at boundaries
   - Anthropic SDK types

4. **Error Handling**
   - Try-catch at boundaries
   - Descriptive error messages
   - Graceful degradation

5. **Testability**
   - Pure functions where possible
   - Dependency injection
   - Behavioral testing

---

## File System Layout

### User Files

```
~/.claude/
├── config.json              # User configuration
├── permissions.json         # Permission rules
├── api-key                  # Anthropic API key
├── history/                 # Conversation history (JSONL)
│   └── <session-id>.jsonl
├── file-history/            # File snapshots
│   └── <session-id>/
│       └── <hash>@v<n>
└── checkpoints/             # Git checkpoints
    └── <session-id>/        # Shadow git repo
```

### Project Files

```
.claude/
├── config.json              # Project configuration
└── CLAUDE.md                # Project instructions (future)
```

---

## Terminal UI Rendering Pipeline

```mermaid
graph TD
    subgraph "Component Layer"
        App[React App Component]
        Components[React Components]
        Text[Text Components]
        Layout[Layout Components]
    end

    subgraph "Rendering Engine"
        React[React Reconciler]
        Ink[Ink Renderer]
        Yoga[Yoga Layout Engine]
    end

    subgraph "Terminal Output"
        ANSI[ANSI Sequences]
        Chalk[Chalk Styling]
        Stdout[stdout/stderr]
    end

    App --> Components
    Components --> Text
    Components --> Layout

    Text --> React
    Layout --> React

    React --> Ink
    Ink --> Yoga
    Yoga --> Ink

    Ink --> Chalk
    Chalk --> ANSI
    ANSI --> Stdout

    Stdout --> Terminal[Terminal Display]

    style React fill:#61dafb
    style Ink fill:#61dafb
    style Yoga fill:#ffd700
    style Terminal fill:#2d2d2d
```

---

## File Operations Flow

```mermaid
graph LR
    subgraph "User Actions"
        Read[Read File]
        Write[Write File]
        Search[Search Code]
        Watch[Watch Files]
    end

    subgraph "File Layer"
        GracefulFS[Graceful-fs<br/>Retry Logic]
        NodeFS[Node.js fs]
        Ripgrep[Ripgrep<br/>Fast Search]
        Chokidar[Chokidar<br/>File Watcher]
    end

    subgraph "Processing"
        Validate[Zod Validation]
        Format[Highlight.js<br/>Syntax Highlighting]
        Display[Ink UI<br/>Display Results]
    end

    Read --> GracefulFS
    Write --> GracefulFS
    Search --> Ripgrep
    Watch --> Chokidar

    GracefulFS --> NodeFS
    Ripgrep --> NodeFS
    Chokidar --> NodeFS

    GracefulFS --> Validate
    Ripgrep --> Format
    Validate --> Display
    Format --> Display
    Chokidar --> Display

    style GracefulFS fill:#fff4e1
    style Ripgrep fill:#e1ffe1
    style Chokidar fill:#e1ffe1
```
