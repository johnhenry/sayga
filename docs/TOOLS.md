# Tool System

Sayga provides 9 built-in tools for file operations, web access, code search, and task delegation.

## Table of Contents

- [Read Tool](#read-tool)
- [Write Tool](#write-tool)
- [Edit Tool](#edit-tool)
- [Glob Tool](#glob-tool)
- [Grep Tool](#grep-tool)
- [Bash Tool](#bash-tool)
- [WebFetch Tool](#webfetch-tool)
- [WebSearch Tool](#websearch-tool)
- [Task/Agent Tool](#taskagent-tool)

---

## Read Tool

**File:** `src/services/tools/handlers/read.ts` (47 lines)

Reads files from the filesystem with optional offset and limit for large files.

### Features
- Line-numbered output (format: `1→content`)
- Partial file reading with offset/limit
- UTF-8 encoding support
- Proper error handling

### Example

```typescript
await toolManager.executeTool('Read', {
  file_path: '/path/to/file.ts',
  offset: 100,  // Start at line 100
  limit: 50     // Read 50 lines
}, context);
```

---

## Write Tool

**File:** `src/services/tools/handlers/write.ts` (43 lines)

Writes content to files, creating directories as needed.

### Features
- Automatic directory creation (mkdir -p behavior)
- Overwrites existing files
- UTF-8 encoding
- Atomic write operations

### Example

```typescript
await toolManager.executeTool('Write', {
  file_path: '/path/to/new/file.ts',
  content: 'export const hello = "world";'
}, context);
```

---

## Edit Tool

**File:** `src/services/tools/handlers/edit.ts` (78 lines)

Performs exact string replacements in files with safety checks.

### Features
- Uniqueness validation (fails if old_string appears multiple times)
- `replace_all` mode for global replacements
- Preserves file encoding
- Reports number of replacements made

### Example

```typescript
await toolManager.executeTool('Edit', {
  file_path: '/path/to/file.ts',
  old_string: 'const foo = 1;',
  new_string: 'const foo = 2;',
  replace_all: false
}, context);
```

---

## Glob Tool

**File:** `src/services/tools/handlers/glob.ts` (63 lines)

Fast file pattern matching with glob patterns.

### Features
- Full glob syntax support (`**/*.ts`, `src/**/*.{js,jsx}`)
- Sorts results by modification time (newest first)
- Respects .gitignore patterns
- Cross-platform path handling

### Example

```typescript
await toolManager.executeTool('Glob', {
  pattern: '**/*.ts',
  path: '/project/src'
}, context);
```

---

## Grep Tool

**File:** `src/services/tools/handlers/grep.ts` (171 lines)

Powerful regex-based search built on Node.js grep functionality.

### Features
- Three output modes:
  - `content` - Shows matching lines with context
  - `files_with_matches` - Shows only file paths (default)
  - `count` - Shows match counts per file
- Context lines (before/after)
- Case-insensitive mode
- File type filtering
- Glob pattern filtering

### Example

```typescript
await toolManager.executeTool('Grep', {
  pattern: 'async function.*Tool',
  output_mode: 'content',
  glob: '*.ts',
  case_insensitive: false,
  context_before: 2,
  context_after: 2
}, context);
```

---

## Bash Tool

**File:** `src/services/tools/handlers/bash.ts` (77 lines)

Executes bash commands with timeout and output capture.

### Features
- Configurable timeout (default: 120s, max: 10min)
- Stdout/stderr capture
- Exit code detection
- Proper error reporting

### Example

```typescript
await toolManager.executeTool('Bash', {
  command: 'npm install axios',
  description: 'Install axios dependency',
  timeout: 60000  // 60 seconds
}, context);
```

---

## WebFetch Tool

**File:** `src/services/tools/handlers/webfetch.ts` (186 lines)

Fetches web content and converts HTML to markdown.

### Features
- HTTP/HTTPS URL fetching
- HTML to markdown conversion
  - Headings (h1-h6) → markdown headers
  - Links → `[text](url)`
  - Bold/italic → `**bold**`, `*italic*`
  - Code blocks → ` ```code``` `
  - Lists → markdown lists
- JSON content detection and formatting
- Content-type handling
- 100KB size limit
- 30-second timeout

### Example

```typescript
await toolManager.executeTool('WebFetch', {
  url: 'https://docs.anthropic.com/claude',
  prompt: 'Extract API documentation'
}, context);
```

---

## WebSearch Tool

**File:** `src/services/tools/handlers/websearch.ts` (228 lines)

Web search using DuckDuckGo Instant Answer API (no API key required).

### Features
- DuckDuckGo instant answers
- Related topics and resources
- Domain filtering (allowlist/blocklist)
- Structured result formatting
- No rate limits or API keys needed

### Limitations
- Best for factual lookups, not time-sensitive news
- Returns instant answers/Wikipedia-style results
- Not a full web search engine replacement

### Example

```typescript
await toolManager.executeTool('WebSearch', {
  query: 'typescript programming language',
  allowed_domains: ['mozilla.org', 'typescriptlang.org'],
  blocked_domains: ['w3schools.com']
}, context);
```

---

## Task/Agent Tool

**File:** `src/services/tools/handlers/task.ts` (111 lines)

Spawns sub-agents for complex, multi-step tasks.

### Features
- Three agent types:
  - `general-purpose` - Standard autonomous agent
  - `code-search` - Specialized for codebase searching (Glob/Grep)
  - `research` - Specialized for web information gathering (WebSearch/WebFetch)
- Autonomous execution with dedicated AI client
- Formatted report output
- Access to all available tools

### Example

```typescript
await toolManager.executeTool('Task', {
  description: 'Find auth code',
  prompt: 'Search the codebase for authentication implementation',
  subagent_type: 'code-search'
}, context);
```

---

## Integration

All tools are:
- Registered in `ToolManager.ts`
- Integrated with the permission system
- Available to Claude via Anthropic API tool calling
- Can be enabled/disabled via configuration
- Subject to permission rules (allow/deny/prompt)

For permission management, see the [Permission System documentation](./PERMISSIONS.md).
