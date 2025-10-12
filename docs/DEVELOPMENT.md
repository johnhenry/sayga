# Development Guide

This guide covers development workflows, testing, and contribution guidelines for Sayga.

## Table of Contents

- [Project Structure](#project-structure)
- [Build System](#build-system)
- [Development Workflow](#development-workflow)
- [Testing Strategy](#testing-strategy)
- [Code Quality](#code-quality)
- [Adding New Features](#adding-new-features)
- [Dependencies](#dependencies)

---

## Project Structure

```
sayga/
├── src/
│   ├── index.ts                 # Entry point
│   ├── cli/
│   │   ├── program.ts           # Commander.js setup
│   │   ├── version.ts           # Version info
│   │   └── commands/            # CLI commands (8 files)
│   ├── services/
│   │   ├── ai/                  # AI client, thinking, caching
│   │   ├── tools/               # Tool system (9 tools)
│   │   ├── permissions/         # Permission system
│   │   ├── history/             # File history, git checkpoints
│   │   ├── mcp/                 # MCP integration
│   │   ├── commands/            # Slash commands (14 commands)
│   │   ├── rendering/           # Text rendering, highlighting
│   │   ├── context/             # Context management
│   │   ├── session/             # Session management
│   │   ├── filesystem/          # File operations
│   │   ├── auth/                # Authentication
│   │   ├── clipboard/           # Clipboard integration
│   │   ├── features/            # Feature flags
│   │   └── state/               # App state
│   ├── ui/
│   │   ├── Chat.tsx             # Main chat interface (533 lines)
│   │   ├── StatusBar.tsx        # Status display
│   │   ├── PermissionPrompt.tsx # Permission UI
│   │   └── hooks/               # React hooks
│   ├── config/                  # Configuration management
│   │   ├── defaults.ts          # Default values
│   │   └── loader.ts            # Multi-source config loading
│   └── types/                   # TypeScript types
├── tests/
│   └── cli-behavior.test.js     # Behavioral tests (22 tests)
├── dist/                        # Built output
│   ├── index.js                 # Main bundle (36.37 kB)
│   ├── ui-*.js                  # UI chunk (239 kB)
│   ├── manager-*.js             # Manager chunk (12 kB)
│   └── server-*.js              # Server chunk (10 kB)
├── docs/                        # Documentation
├── package.json                 # Dependencies and scripts
├── tsconfig.json                # TypeScript configuration
├── rolldown.config.ts           # Rolldown bundler config
└── README.md                    # Main documentation
```

---

## Build System

**Bundler:** Rolldown (Rust-based, ultra-fast)

### Build Commands

```bash
# Development build
npm run build

# Watch mode
npm run dev

# Clean build
npm run clean && npm run build
```

### Build Performance

- Build time: ~50ms
- Bundle size: 36.37 kB (main)
- Total size: ~290 kB (all chunks)
- vs Original: 13 MB bundle

---

## Development Workflow

### Initial Setup

```bash
# Clone repository
git clone <repository-url>
cd sayga

# Install dependencies
npm install

# Build project
npm run build

# Run tests
npm test

# Link globally for testing
npm link
```

### Development Commands

```bash
npm run build       # Build with Rolldown
npm run dev         # Development mode (tsx)
npm test            # Run all tests
npm run typecheck   # TypeScript type checking
npm run lint        # ESLint
npm run format      # Prettier formatting
npm run clean       # Remove dist/
```

---

## Testing Strategy

### Behavioral Testing

We test **what the CLI does**, not **how it's implemented**.

**Test Suite:** `tests/cli-behavior.test.js` (22 tests)

```javascript
// Example: Version command test
it('should display version number', () => {
  const output = execSync('sayga --version', { encoding: 'utf-8' });
  assert.match(output, /\d+\.\d+\.\d+ \(Sayga\)/);
});

// Example: Help command test
it('should display help message', () => {
  const output = execSync('sayga --help', { encoding: 'utf-8' });
  assert.match(output, /Usage:/);
  assert.match(output, /Options:/);
});
```

### Test Categories

1. **CLI Structure** - Command existence, help output
2. **MCP Commands** - Server management, JSON-RPC
3. **Interactive Mode** - Chat functionality, streaming
4. **Print Mode** - Non-interactive output
5. **Tool System** - Tool execution, permissions
6. **File Operations** - Read, Write, Edit, Glob, Grep
7. **Web Operations** - WebFetch, WebSearch
8. **Permission System** - Rule matching, prompts

### Running Tests

```bash
# Run all tests
npm test

# Run behavioral tests only
node --test tests/cli-behavior.test.js

# Watch mode
npm run test:watch
```

### Test Coverage

- ✅ CLI commands (8/8)
- ✅ Slash commands (14/14)
- ✅ Tool handlers (9/9)
- ✅ MCP integration (core features)
- 🟡 UI components (manual testing)
- 🟡 Services (unit tests needed)

---

## Code Quality

### TypeScript

- Strict mode enabled
- Full type coverage
- ES modules (`.js` extensions required)

### Style Guidelines

**Code Style:**
- TypeScript strict mode
- ES modules with `.js` extensions
- 2-space indentation
- Single quotes for strings
- Descriptive variable names

**Testing:**
- Behavioral tests for CLI features
- Unit tests for services
- Integration tests for tool system
- Manual testing for UI components

**Documentation:**
- JSDoc comments for public APIs
- README updates for new features
- Architecture docs for major changes
- Examples for complex features

### Linting & Formatting

```bash
# Run ESLint
npm run lint

# Run Prettier
npm run format

# Type checking
npm run typecheck
```

---

## Adding New Features

### 1. Add a Tool

```typescript
// src/services/tools/handlers/mytool.ts
export const mytoolHandler: ToolHandler = {
  async execute(input, context) {
    // Implementation
  }
};

// Register in ToolManager.ts
this.registerTool('MyTool', toolDefinitions.MyTool, mytoolHandler);
```

### 2. Add a Slash Command

```typescript
// src/services/commands/commands/mycommand.ts
export const myCommand: SlashCommand = {
  name: 'mycommand',
  description: 'Does something',
  execute: async (context) => {
    // Implementation
  }
};
```

### 3. Add a Service

```typescript
// src/services/myservice/MyService.ts
export class MyService {
  // Implementation
}
```

---

## Dependencies

### Production Dependencies

- `@anthropic-ai/sdk` - Claude AI integration
- `@modelcontextprotocol/sdk` - MCP protocol
- `commander` - CLI framework
- `ink` + `react` - Terminal UI
- `axios` - HTTP client
- `minimatch` - Glob pattern matching
- `highlight.js` - Syntax highlighting
- `zod` - Schema validation
- `graceful-fs` - Reliable file operations
- `chokidar` - File watching
- `execa` - Process execution
- `chalk` - Terminal colors
- `lodash` - Utilities
- `semver` - Version comparison

### Development Dependencies

- `rolldown` - Build tool
- `typescript` - Type system
- `tsx` - TypeScript execution
- `eslint` + `prettier` - Code quality
- `@types/*` - Type definitions

For detailed library information, see [LIBRARY-DEPENDENCIES.md](./LIBRARY-DEPENDENCIES.md).

---

## Contributing

### How to Contribute

1. **Find an Issue**
   - Check incomplete features
   - Review future plans
   - Check open issues on GitHub

2. **Set Up Development**
   ```bash
   git clone <repository-url>
   cd sayga
   npm install
   npm run build
   npm test
   ```

3. **Make Changes**
   - Follow TypeScript strict mode
   - Add tests for new features
   - Update documentation
   - Run linter and type checker

4. **Submit PR**
   - Clear description of changes
   - Reference related issues
   - Include test coverage
   - Update README if needed

### Areas Needing Help

**High Priority:**
1. UI polish (keybindings, paste detection)
2. Context management (token counting)
3. Error handling (retry logic)
4. Session management (fork/resume)

**Medium Priority:**
1. File system (ignore patterns)
2. Custom React hooks (useAppState, etc.)
3. MCP resource/command discovery
4. Configuration validation

**Low Priority:**
1. Additional tools (Database, Browser)
2. Advanced MCP features
3. Plugin system
4. Performance optimization
