# Library Dependencies

Complete reference of external libraries and native modules used in Sayga.

## Summary

Sayga uses **26 external libraries** + **1 optional library** (macOS only) + **11 native Node.js modules**.

## External Libraries

### AI/API Services (3)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `@anthropic-ai/sdk` | Latest | Claude AI SDK | Core AI functionality, API communication, authentication |
| `axios` | ^1.x | HTTP client | All HTTP/HTTPS communication with AI services |
| `ollama` | ^0.6.0 | Ollama local models | Local AI model communication |

### Optional AI Providers (1)

| Library | Version | Purpose | Usage | Platform |
|---------|---------|---------|-------|----------|
| `apple-foundation-models` | ^0.0.0 | Apple Foundation Models | On-device AI using Apple's Foundation Models framework | macOS 15.0+ only |

### UI/Terminal Libraries (4)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `ink` | ^4.x | Terminal UI framework | All terminal UI rendering, layout, interactive components |
| `react` | ^18.x | UI component library | Component-based UI architecture |
| `yoga-layout-prebuilt` | ^1.x | Flexbox layout engine | Terminal UI layout calculations |
| `chalk` | ^5.x | Terminal styling | Colorized terminal output, formatting |

### CLI Framework (1)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `commander` | ^11.x | CLI argument parsing | CLI command structure, argument parsing, help |

### Utilities (3)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `lodash` | ^4.x | Utility functions | Data transformation, object manipulation |
| `debug` | Built-in | Debug logging | Development debugging, verbose logging |
| `crypto` (uuid) | Native | UUID generation | Session IDs, request tracking |

### File Operations (3)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `ripgrep` | Native binary | Fast text search | Fast code search, grep operations |
| `chokidar` | ^3.x | File watching | Watch mode, file system monitoring |
| `graceful-fs` | ^4.x | Enhanced fs with retry | Reliable file operations |

### Data Validation (1)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `zod` | ^3.x | Schema validation | API response validation, configuration validation |

### HTTP/Networking (2)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `form-data` | ^4.x | Multipart form data | File uploads to AI services |
| `mime-types` | ^2.x | MIME type database | Content type detection, HTTP headers |

### Code Highlighting (1)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `highlight.js` | ^11.x | Syntax highlighting | Code syntax highlighting in terminal |

### Analytics/Telemetry (2)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `statsig-node` | ^4.x | Feature flags & analytics | A/B testing, feature flags, usage analytics |
| `@opentelemetry/api` | ^1.x | Observability/tracing | Performance monitoring, distributed tracing |

### Process & System (3)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `execa` | ^8.x | Enhanced child process | Running external commands (git, shell scripts) |
| `signal-exit` | ^4.x | Process exit handling | Cleanup on termination, graceful shutdown |
| `is-docker` | ^3.x | Container detection | Environment detection, CI/CD awareness |

### File & Pattern Matching (2)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `minimatch` | ^9.x | Glob pattern matching | File pattern matching, glob expansion |
| `ignore` (node-ignore) | ^5.x | .gitignore patterns | Filtering files based on .gitignore |

### Version Management (1)

| Library | Version | Purpose | Usage |
|---------|---------|---------|-------|
| `semver` | ^7.x | Semantic versioning | Version comparison, dependency resolution |

---

## Native Node.js Modules (11+)

- `fs` / `fs.promises` - File system operations
- `path` - Path manipulation
- `http` / `https` - HTTP operations
- `crypto` - Cryptographic operations
- `child_process` - Process spawning
- `stream` - Stream handling
- `zlib` - Compression
- `os` - Operating system utilities
- `url` - URL parsing
- `events` - Event emitter
- `net` - Network operations

---

## Installation Command

Install all production dependencies:

```bash
npm install \
  @anthropic-ai/sdk \
  @modelcontextprotocol/sdk \
  @opentelemetry/api \
  axios \
  chalk \
  chokidar \
  commander \
  execa \
  form-data \
  graceful-fs \
  highlight.js \
  ignore \
  ink \
  is-docker \
  lodash \
  mime-types \
  minimatch \
  react \
  semver \
  signal-exit \
  statsig-node \
  yoga-layout-prebuilt \
  zod
```

---

## Why These Libraries?

### Core Functionality

- **@anthropic-ai/sdk**: Official SDK for Claude AI integration
- **axios**: Battle-tested HTTP client with interceptors and streaming
- **zod**: Type-safe validation matching TypeScript's type system

### Terminal UI

- **ink**: Declarative React-based terminal UI (best-in-class)
- **react**: Familiar component model for UI development
- **chalk**: Standard for terminal colors and styling
- **yoga-layout-prebuilt**: Flexbox layout for terminal (used by Ink)

### Developer Experience

- **commander**: Industry standard for CLI argument parsing
- **typescript**: Type safety and better DX
- **highlight.js**: Comprehensive syntax highlighting

### File Operations

- **graceful-fs**: Retry logic for file operations (handles EMFILE)
- **chokidar**: Cross-platform file watching (best available)
- **minimatch**: Standard glob pattern matching
- **ignore**: Proper .gitignore parsing

### Process & System

- **execa**: Better than child_process (promise-based, better errors)
- **signal-exit**: Proper cleanup on process exit
- **is-docker**: Detect containerized environments

### Performance

- **lodash**: Optimized utilities (tree-shakeable)
- **semver**: Fast version comparison
- **ripgrep**: Fastest text search available

### Observability

- **statsig-node**: Feature flags and analytics
- **@opentelemetry/api**: Standard observability/tracing
