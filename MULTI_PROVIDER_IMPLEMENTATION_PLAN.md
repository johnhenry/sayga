# Multi-Provider Implementation Plan

## Executive Summary

This plan outlines the implementation of a provider-agnostic AI client system for Sayga, starting with Anthropic (current) and Ollama (new). The design creates an Anthropic-compatible API wrapper around Ollama, allowing seamless provider switching.

**Key Goals:**
1. Create `@anthropic-ai/sdk`-compatible wrapper for Ollama
2. Support provider switching via CLI flags and interactive commands
3. Enable dynamic model listing from each provider
4. Maintain backward compatibility with existing Anthropic-focused code

---

## Part 1: API Analysis & Mapping

### 1.1 Anthropic SDK Core API

**Key Classes & Methods:**
```typescript
class Anthropic {
  constructor(options: { apiKey: string; baseURL?: string })
  messages: Messages
}

class Messages {
  create(params: MessageCreateParams): Promise<Message>
  create(params: MessageCreateParamsStreaming): Promise<Stream<RawMessageStreamEvent>>
  stream(params: MessageStreamParams): MessageStream
}
```

**Message Format:**
```typescript
interface MessageCreateParams {
  model: string                    // e.g., "claude-sonnet-4-5-20250929"
  max_tokens: number               // e.g., 4096
  messages: MessageParam[]         // Conversation history
  system?: string                  // System prompt
  tools?: Tool[]                   // Available tools
  stream?: boolean                 // Streaming mode
  temperature?: number             // 0-1
  top_p?: number                   // 0-1
  top_k?: number                   // integer
  stop_sequences?: string[]        // Stop generation
  metadata?: Metadata              // User tracking
}

interface MessageParam {
  role: 'user' | 'assistant'
  content: string | Array<TextBlock | ImageBlock | ToolUseBlock | ToolResultBlock>
}

interface Message {
  id: string
  type: 'message'
  role: 'assistant'
  content: Array<TextBlock | ToolUseBlock>
  model: string
  stop_reason: 'end_turn' | 'max_tokens' | 'stop_sequence' | 'tool_use' | null
  stop_sequence: string | null
  usage: {
    input_tokens: number
    output_tokens: number
  }
}

interface Tool {
  name: string
  description: string
  input_schema: {
    type: 'object'
    properties: Record<string, any>
    required?: string[]
  }
}
```

**Streaming Events:**
```typescript
type RawMessageStreamEvent =
  | MessageStartEvent      // { type: 'message_start', message: Message }
  | ContentBlockStartEvent // { type: 'content_block_start', content_block: Block }
  | ContentBlockDeltaEvent // { type: 'content_block_delta', delta: Delta }
  | ContentBlockStopEvent  // { type: 'content_block_stop' }
  | MessageDeltaEvent      // { type: 'message_delta', delta: { stop_reason } }
  | MessageStopEvent       // { type: 'message_stop' }
```

### 1.2 Ollama SDK Core API

**Key Classes & Methods:**
```typescript
class Ollama {
  constructor(config?: { host?: string })
  chat(request: ChatRequest): Promise<ChatResponse>
  generate(request: GenerateRequest): Promise<GenerateResponse>
  list(): Promise<ListResponse>
  show(request: ShowRequest): Promise<ShowResponse>
  pull(request: PullRequest): Promise<ProgressResponse>
  delete(request: DeleteRequest): Promise<StatusResponse>
}
```

**Message Format:**
```typescript
interface ChatRequest {
  model: string                    // e.g., "llama3.2", "mistral"
  messages?: Message[]             // Conversation history
  stream?: boolean                 // Streaming mode
  format?: string | object         // Output format (json)
  keep_alive?: string | number     // Model lifetime
  tools?: Tool[]                   // Available tools
  think?: boolean | 'high' | 'medium' | 'low'  // Thinking mode
  options?: Partial<Options>       // temperature, top_p, top_k, etc.
}

interface Message {
  role: string                     // 'user' | 'assistant' | 'system'
  content: string                  // Text content
  thinking?: string                // Thinking process (if enabled)
  images?: Uint8Array[] | string[] // Image data
  tool_calls?: ToolCall[]          // Tool invocations
}

interface ChatResponse {
  model: string
  created_at: Date
  message: Message
  done: boolean
  done_reason: string
  total_duration: number
  load_duration: number
  prompt_eval_count: number        // ~= input_tokens
  prompt_eval_duration: number
  eval_count: number               // ~= output_tokens
  eval_duration: number
}

interface Tool {
  type: string                     // 'function'
  function: {
    name?: string
    description?: string
    parameters?: {
      type?: string
      required?: string[]
      properties?: Record<string, PropertyDef>
    }
  }
}

interface ListResponse {
  models: ModelDetails[]
}

interface ModelDetails {
  name: string
  model: string
  modified_at: string
  size: number
  digest: string
  details: {
    parent_model: string
    format: string
    family: string
    families: string[]
    parameter_size: string
    quantization_level: string
  }
}
```

**Streaming Format:**
- Ollama streams JSON objects, one per line
- Each object is a complete `ChatResponse` with `done: false`
- Final object has `done: true`

### 1.3 API Mapping Matrix

| Feature | Anthropic SDK | Ollama SDK | Mapping Strategy |
|---------|---------------|------------|------------------|
| **Client Constructor** | `new Anthropic({ apiKey, baseURL })` | `new Ollama({ host })` | Map `baseURL` → `host`, ignore `apiKey` (not needed) |
| **Message Creation** | `messages.create(params)` | `chat(request)` | Wrapper method |
| **Model ID** | `claude-sonnet-4-5-20250929` | `llama3.2` | Pass through directly |
| **Max Tokens** | `max_tokens: number` | `options.num_predict` | Map field |
| **System Prompt** | `system: string` | First message with `role: 'system'` | Convert to system message |
| **Messages** | `messages: MessageParam[]` | `messages: Message[]` | Convert format (see below) |
| **Tools** | Anthropic tool format | Ollama tool format | Convert schema (see below) |
| **Streaming** | `stream: true` returns `Stream` | `stream: true` returns async iterator | Wrap iterator |
| **Stream Events** | 6 event types | JSON objects per line | Convert to Anthropic events |
| **Response Format** | `Message` with `content[]` | `ChatResponse` with single `message` | Convert structure |
| **Token Usage** | `usage: { input_tokens, output_tokens }` | `prompt_eval_count`, `eval_count` | Map fields |
| **Stop Reason** | `'end_turn' \| 'max_tokens' \| 'tool_use'` | `done_reason` string | Map values |
| **Tool Calling** | Content blocks with `type: 'tool_use'` | `tool_calls[]` in message | Convert format |
| **Model Listing** | Not supported (hardcoded) | `list()` method | New capability! |

---

## Part 2: Technical Challenges & Solutions

### 2.1 Challenge: Message Content Format

**Anthropic Format (array of content blocks):**
```typescript
content: [
  { type: 'text', text: 'Hello' },
  { type: 'tool_use', id: '123', name: 'read_file', input: { path: 'a.txt' } }
]
```

**Ollama Format (flat structure):**
```typescript
{
  content: 'Hello',
  tool_calls: [{ function: { name: 'read_file', arguments: { path: 'a.txt' } } }]
}
```

**Solution:**
- Convert Anthropic's array of blocks to Ollama's flat structure
- Extract text blocks into `content` field
- Extract tool_use blocks into `tool_calls` array
- Handle tool_result blocks by adding them as user messages with tool responses

### 2.2 Challenge: Tool Schema Format

**Anthropic Tool:**
```typescript
{
  name: 'read_file',
  description: 'Read a file',
  input_schema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'File path' }
    },
    required: ['path']
  }
}
```

**Ollama Tool:**
```typescript
{
  type: 'function',
  function: {
    name: 'read_file',
    description: 'Read a file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path' }
      },
      required: ['path']
    }
  }
}
```

**Solution:**
- Wrap Anthropic tool in `{ type: 'function', function: { ... } }` structure
- Rename `input_schema` → `parameters`
- Schema properties remain the same (both use JSON Schema)

### 2.3 Challenge: Streaming Event Format

**Anthropic Streaming:**
- Type-safe events: `MessageStartEvent`, `ContentBlockDeltaEvent`, etc.
- Structured: `{ type: 'content_block_delta', delta: { type: 'text_delta', text: '...' } }`

**Ollama Streaming:**
- Line-delimited JSON: `{ message: { content: '...' }, done: false }\n`
- Accumulative: Each chunk contains the full text so far

**Solution:**
- Parse JSON lines from Ollama
- Detect deltas by comparing current text with previous text
- Generate Anthropic-style events:
  - `message_start` (first chunk)
  - `content_block_start` (when text begins)
  - `content_block_delta` (for each delta)
  - `message_delta` (for stop_reason)
  - `message_stop` (final chunk with `done: true`)

### 2.4 Challenge: System Prompt Handling

**Anthropic:**
```typescript
{
  system: 'You are a helpful assistant',
  messages: [{ role: 'user', content: 'Hello' }]
}
```

**Ollama:**
```typescript
{
  messages: [
    { role: 'system', content: 'You are a helpful assistant' },
    { role: 'user', content: 'Hello' }
  ]
}
```

**Solution:**
- If `system` parameter is provided, prepend it as first message with `role: 'system'`
- Preserve order of existing messages

### 2.5 Challenge: Model Discovery

**Anthropic:**
- Models are hardcoded in application
- No API endpoint for model listing

**Ollama:**
- `list()` API returns all locally installed models
- Models can be dynamically pulled/downloaded

**Solution:**
- Create unified `listModels()` method in provider interface
- Anthropic provider returns hardcoded list from `ModelManager`
- Ollama provider calls `list()` API
- Format both as consistent model info objects

---

## Part 3: Architecture Design

### 3.1 Provider Abstraction Layer

```
┌─────────────────────────────────────────┐
│         Application Layer               │
│  (Chat UI, CLI commands, Tools)         │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│      AIClient (Unified Interface)       │
│  - sendMessage()                        │
│  - streamMessage()                      │
│  - streamWithTools()                    │
│  - listModels()                         │
└────────────────┬────────────────────────┘
                 │
        ┌────────┴────────┐
        ▼                 ▼
┌──────────────┐  ┌──────────────┐
│   Anthropic  │  │    Ollama    │
│   Provider   │  │   Provider   │
└──────────────┘  └──────────────┘
        │                 │
        ▼                 ▼
┌──────────────┐  ┌──────────────┐
│ @anthropic-  │  │  @anthropic- │
│  ai/sdk      │  │  ai-sdk-for- │
│              │  │  ollama      │
└──────────────┘  └──────────────┘
```

### 3.2 File Structure

```
src/
├── services/
│   └── ai/
│       ├── client.ts                    # Unified AIClient (update)
│       ├── providers/
│       │   ├── types.ts                 # Provider interface
│       │   ├── anthropic/
│       │   │   └── AnthropicProvider.ts # Anthropic implementation
│       │   └── ollama/
│       │       └── OllamaProvider.ts    # Ollama implementation
│       └── adapters/
│           └── ollama/
│               ├── index.ts             # Main Ollama adapter
│               ├── message-converter.ts # Message format conversion
│               ├── tool-converter.ts    # Tool schema conversion
│               ├── stream-adapter.ts    # Streaming event conversion
│               └── types.ts             # Anthropic-compatible types
```

### 3.3 Provider Interface

```typescript
// src/services/ai/providers/types.ts

import type {
  MessageCreateParams,
  Message,
  Tool
} from '@anthropic-ai/sdk/resources/messages';

export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  contextWindow?: number;
  maxTokens?: number;
  capabilities?: {
    streaming: boolean;
    toolCalling: boolean;
    vision: boolean;
  };
}

export interface AIProvider {
  readonly name: string;  // 'anthropic' | 'ollama'

  // Core methods matching Anthropic SDK
  sendMessage(params: MessageCreateParams): Promise<Message>;
  streamMessage(params: MessageCreateParams & { stream: true }): AsyncIterable<any>;

  // Model discovery
  listModels(): Promise<ModelInfo[]>;
  getModelInfo(modelId: string): Promise<ModelInfo | null>;

  // Provider-specific configuration
  isAvailable(): Promise<boolean>;
  healthCheck(): Promise<{ healthy: boolean; error?: string }>;
}
```

### 3.4 Anthropic Provider Implementation

```typescript
// src/services/ai/providers/anthropic/AnthropicProvider.ts

import Anthropic from '@anthropic-ai/sdk';
import type { AIProvider, ModelInfo } from '../types.js';
import type { MessageCreateParams, Message } from '@anthropic-ai/sdk/resources/messages';
import { ModelManager } from '../../models/ModelManager.js';

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic';
  private client: Anthropic;
  private modelManager: ModelManager;

  constructor(options: { apiKey: string; baseURL?: string }) {
    this.client = new Anthropic(options);
    this.modelManager = new ModelManager();
  }

  async sendMessage(params: MessageCreateParams): Promise<Message> {
    return this.client.messages.create(params);
  }

  async *streamMessage(params: MessageCreateParams & { stream: true }) {
    const stream = await this.client.messages.create(params);
    for await (const chunk of stream) {
      yield chunk;
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    // Return hardcoded list from ModelManager
    const models = this.modelManager.listModels();
    return models.map(m => ({
      id: m.id,
      name: m.name,
      provider: 'anthropic',
      contextWindow: m.capabilities.maxContextWindow,
      maxTokens: m.capabilities.maxTokens,
      capabilities: {
        streaming: true,
        toolCalling: true,
        vision: m.capabilities.supportsVision,
      },
    }));
  }

  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    const model = this.modelManager.getModelInfo(modelId);
    if (!model) return null;

    return {
      id: model.id,
      name: model.name,
      provider: 'anthropic',
      contextWindow: model.capabilities.maxContextWindow,
      maxTokens: model.capabilities.maxTokens,
      capabilities: {
        streaming: true,
        toolCalling: true,
        vision: model.capabilities.supportsVision,
      },
    };
  }

  async isAvailable(): Promise<boolean> {
    try {
      // Quick health check - list available models via API
      // (Anthropic doesn't have a dedicated health endpoint)
      return true; // Assume available if client instantiated
    } catch {
      return false;
    }
  }

  async healthCheck(): Promise<{ healthy: boolean; error?: string }> {
    try {
      await this.isAvailable();
      return { healthy: true };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
```

### 3.5 Ollama Provider Implementation (High-Level)

```typescript
// src/services/ai/providers/ollama/OllamaProvider.ts

import { Ollama } from 'ollama';
import type { AIProvider, ModelInfo } from '../types.js';
import type { MessageCreateParams, Message } from '@anthropic-ai/sdk/resources/messages';
import { OllamaAdapter } from '../../adapters/ollama/index.js';

export class OllamaProvider implements AIProvider {
  readonly name = 'ollama';
  private client: Ollama;
  private adapter: OllamaAdapter;

  constructor(options: { host?: string } = {}) {
    this.client = new Ollama({ host: options.host || 'http://localhost:11434' });
    this.adapter = new OllamaAdapter(this.client);
  }

  async sendMessage(params: MessageCreateParams): Promise<Message> {
    // Use adapter to convert Anthropic params → Ollama request → Ollama response → Anthropic Message
    return this.adapter.createMessage(params);
  }

  async *streamMessage(params: MessageCreateParams & { stream: true }) {
    // Use adapter to convert streaming
    yield* this.adapter.streamMessage(params);
  }

  async listModels(): Promise<ModelInfo[]> {
    const response = await this.client.list();
    return response.models.map(m => ({
      id: m.name,
      name: m.model || m.name,
      provider: 'ollama',
      contextWindow: undefined, // Ollama doesn't expose this easily
      maxTokens: undefined,
      capabilities: {
        streaming: true,
        toolCalling: true, // Most models support tools
        vision: m.details?.families?.includes('clip') || false,
      },
    }));
  }

  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    try {
      const response = await this.client.show({ model: modelId });
      return {
        id: modelId,
        name: response.details?.parent_model || modelId,
        provider: 'ollama',
        contextWindow: undefined,
        maxTokens: undefined,
        capabilities: {
          streaming: true,
          toolCalling: true,
          vision: response.details?.families?.includes('clip') || false,
        },
      };
    } catch {
      return null;
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      await this.client.list();
      return true;
    } catch {
      return false;
    }
  }

  async healthCheck(): Promise<{ healthy: boolean; error?: string }> {
    try {
      await this.client.list();
      return { healthy: true };
    } catch (error) {
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Ollama server not reachable'
      };
    }
  }
}
```

---

## Part 4: Ollama Adapter Implementation Details

### 4.1 Core Adapter

```typescript
// src/services/ai/adapters/ollama/index.ts

import type { Ollama } from 'ollama';
import type { ChatRequest, ChatResponse } from 'ollama';
import type { MessageCreateParams, Message } from '@anthropic-ai/sdk/resources/messages';
import { convertToOllamaRequest } from './message-converter.js';
import { convertToAnthropicMessage } from './message-converter.js';
import { convertStreamToAnthropicEvents } from './stream-adapter.js';

export class OllamaAdapter {
  constructor(private client: Ollama) {}

  async createMessage(params: MessageCreateParams): Promise<Message> {
    // Convert Anthropic params to Ollama request
    const ollamaRequest = convertToOllamaRequest(params);

    // Call Ollama API
    const ollamaResponse = await this.client.chat(ollamaRequest);

    // Convert Ollama response to Anthropic Message
    return convertToAnthropicMessage(ollamaResponse, params.model);
  }

  async *streamMessage(params: MessageCreateParams & { stream: true }) {
    // Convert to Ollama request with streaming
    const ollamaRequest = convertToOllamaRequest({ ...params, stream: true });

    // Get streaming response
    const stream = await this.client.chat(ollamaRequest);

    // Convert stream to Anthropic events
    yield* convertStreamToAnthropicEvents(stream, params.model);
  }
}
```

### 4.2 Message Converter

```typescript
// src/services/ai/adapters/ollama/message-converter.ts

import type { MessageCreateParams, Message, MessageParam } from '@anthropic-ai/sdk/resources/messages';
import type { ChatRequest, ChatResponse, Message as OllamaMessage } from 'ollama';

export function convertToOllamaRequest(params: MessageCreateParams): ChatRequest {
  const messages: OllamaMessage[] = [];

  // Add system prompt if provided
  if (params.system) {
    messages.push({
      role: 'system',
      content: params.system,
    });
  }

  // Convert message params
  for (const msg of params.messages) {
    if (typeof msg.content === 'string') {
      // Simple text message
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    } else {
      // Complex content with blocks
      const textBlocks = msg.content.filter(b => b.type === 'text');
      const toolUseBlocks = msg.content.filter(b => b.type === 'tool_use');
      const toolResultBlocks = msg.content.filter(b => b.type === 'tool_result');

      // Combine text blocks
      const text = textBlocks.map(b => b.type === 'text' ? b.text : '').join('\n');

      // Handle tool uses
      if (toolUseBlocks.length > 0) {
        const toolCalls = toolUseBlocks.map(b => {
          if (b.type === 'tool_use') {
            return {
              function: {
                name: b.name,
                arguments: b.input,
              },
            };
          }
          return null;
        }).filter(Boolean);

        messages.push({
          role: msg.role,
          content: text || ' ', // Ollama requires content
          tool_calls: toolCalls as any,
        });
      } else if (toolResultBlocks.length > 0) {
        // Tool results go as user messages
        for (const block of toolResultBlocks) {
          if (block.type === 'tool_result') {
            messages.push({
              role: 'user',
              content: typeof block.content === 'string' ? block.content : JSON.stringify(block.content),
            });
          }
        }
      } else {
        // Just text
        messages.push({
          role: msg.role,
          content: text,
        });
      }
    }
  }

  return {
    model: params.model,
    messages,
    stream: params.stream,
    tools: params.tools ? convertTools(params.tools) : undefined,
    options: {
      temperature: params.temperature,
      top_p: params.top_p,
      top_k: params.top_k,
      num_predict: params.max_tokens,
      stop: params.stop_sequences,
    },
  };
}

export function convertToAnthropicMessage(response: ChatResponse, model: string): Message {
  const content: any[] = [];

  // Add text content
  if (response.message.content) {
    content.push({
      type: 'text',
      text: response.message.content,
    });
  }

  // Add tool uses
  if (response.message.tool_calls) {
    for (const toolCall of response.message.tool_calls) {
      content.push({
        type: 'tool_use',
        id: generateToolId(),
        name: toolCall.function.name,
        input: toolCall.function.arguments,
      });
    }
  }

  // Map stop reason
  let stopReason: Message['stop_reason'] = 'end_turn';
  if (response.done_reason === 'stop') stopReason = 'end_turn';
  else if (response.done_reason === 'length') stopReason = 'max_tokens';
  else if (response.message.tool_calls?.length) stopReason = 'tool_use';

  return {
    id: generateMessageId(),
    type: 'message',
    role: 'assistant',
    content,
    model,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: {
      input_tokens: response.prompt_eval_count || 0,
      output_tokens: response.eval_count || 0,
    },
  };
}

function convertTools(tools: any[]): any[] {
  return tools.map(tool => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.input_schema,
    },
  }));
}

function generateMessageId(): string {
  return `msg_ollama_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function generateToolId(): string {
  return `toolu_ollama_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
```

### 4.3 Stream Adapter

```typescript
// src/services/ai/adapters/ollama/stream-adapter.ts

import type { ChatResponse } from 'ollama';

export async function* convertStreamToAnthropicEvents(
  stream: AsyncIterable<ChatResponse>,
  model: string
) {
  let previousText = '';
  let messageStarted = false;
  let contentBlockStarted = false;

  for await (const chunk of stream) {
    // Message start (first chunk)
    if (!messageStarted) {
      yield {
        type: 'message_start',
        message: {
          id: generateMessageId(),
          type: 'message',
          role: 'assistant',
          content: [],
          model,
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: 0, output_tokens: 0 },
        },
      };
      messageStarted = true;
    }

    // Content block start (when we get first text)
    if (!contentBlockStarted && chunk.message.content) {
      yield {
        type: 'content_block_start',
        index: 0,
        content_block: {
          type: 'text',
          text: '',
        },
      };
      contentBlockStarted = true;
    }

    // Content block delta (incremental text)
    if (chunk.message.content) {
      const currentText = chunk.message.content;
      const delta = currentText.substring(previousText.length);

      if (delta) {
        yield {
          type: 'content_block_delta',
          index: 0,
          delta: {
            type: 'text_delta',
            text: delta,
          },
        };
        previousText = currentText;
      }
    }

    // Final message (done: true)
    if (chunk.done) {
      // Content block stop
      if (contentBlockStarted) {
        yield {
          type: 'content_block_stop',
          index: 0,
        };
      }

      // Message delta (stop reason)
      let stopReason: string = 'end_turn';
      if (chunk.done_reason === 'stop') stopReason = 'end_turn';
      else if (chunk.done_reason === 'length') stopReason = 'max_tokens';

      yield {
        type: 'message_delta',
        delta: {
          stop_reason: stopReason,
        },
        usage: {
          output_tokens: chunk.eval_count || 0,
        },
      };

      // Message stop
      yield {
        type: 'message_stop',
      };
    }
  }
}

function generateMessageId(): string {
  return `msg_ollama_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
```

---

## Part 5: Provider Switching

### 5.1 Configuration

```typescript
// src/config/providers.ts

export interface ProviderConfig {
  provider: 'anthropic' | 'ollama';
  anthropic?: {
    apiKey: string;
    baseURL?: string;
  };
  ollama?: {
    host?: string;
  };
}

export const DEFAULT_PROVIDER_CONFIG: ProviderConfig = {
  provider: 'anthropic',
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
  },
  ollama: {
    host: process.env.OLLAMA_HOST || 'http://localhost:11434',
  },
};
```

### 5.2 Updated AIClient

```typescript
// src/services/ai/client.ts (updated)

import type { AIProvider } from './providers/types.js';
import { AnthropicProvider } from './providers/anthropic/AnthropicProvider.js';
import { OllamaProvider } from './providers/ollama/OllamaProvider.js';
import type { ProviderConfig } from '../../config/providers.js';

export class AIClient {
  private provider: AIProvider;
  private toolExecutor?: ToolExecutor;

  constructor(config: ProviderConfig) {
    // Initialize the appropriate provider
    if (config.provider === 'anthropic') {
      if (!config.anthropic?.apiKey) {
        throw new Error('Anthropic API key required');
      }
      this.provider = new AnthropicProvider(config.anthropic);
    } else if (config.provider === 'ollama') {
      this.provider = new OllamaProvider(config.ollama);
    } else {
      throw new Error(`Unknown provider: ${config.provider}`);
    }
  }

  // Existing methods remain the same, now delegating to provider
  async sendMessage(params: MessageCreateParams): Promise<Message> {
    return errorHandler.executeWithRetry(
      () => this.provider.sendMessage(params),
      `${this.provider.name}-api-messages`
    );
  }

  async *streamMessage(params: MessageCreateParams): AsyncGenerator<string> {
    const stream = await errorHandler.executeWithRetry(
      () => this.provider.streamMessage({ ...params, stream: true }),
      `${this.provider.name}-api-stream`
    );

    // ... rest of streaming logic remains same
  }

  // NEW: Model discovery
  async listModels(): Promise<ModelInfo[]> {
    return this.provider.listModels();
  }

  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    return this.provider.getModelInfo(modelId);
  }

  // NEW: Provider info
  getProviderName(): string {
    return this.provider.name;
  }

  async healthCheck(): Promise<{ healthy: boolean; error?: string }> {
    return this.provider.healthCheck();
  }
}
```

### 5.3 CLI Integration

**New CLI Flags:**
```bash
# Provider selection
sayga --provider anthropic "Hello"
sayga --provider ollama "Hello"

# Provider-specific options
sayga --provider ollama --ollama-host http://192.168.1.100:11434 "Hello"

# List available models
sayga models list
sayga models list --provider ollama
```

**CLI Command Updates:**
```typescript
// src/cli/commands/chat.ts (updates)

program
  .option('--provider <provider>', 'AI provider (anthropic|ollama)', 'anthropic')
  .option('--ollama-host <url>', 'Ollama server URL', 'http://localhost:11434')
  // ... existing options
```

### 5.4 Interactive Switching

**New Slash Commands:**
```
/provider                    # Show current provider
/provider anthropic          # Switch to Anthropic
/provider ollama             # Switch to Ollama
/provider ollama --host http://192.168.1.100:11434  # Switch with config
/models list                 # List available models from current provider
/models list anthropic       # List models from specific provider
```

**Implementation:**
```typescript
// src/services/commands/commands/provider.ts (NEW)

export const providerCommand: SlashCommand = {
  name: 'provider',
  description: 'View or switch AI provider',
  usage: '/provider [anthropic|ollama] [--host <url>]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    if (args.length === 0) {
      // Show current provider
      const currentProvider = context.getProviderName();
      const health = await context.healthCheck();

      return {
        success: true,
        message: `Current provider: ${currentProvider}\nHealth: ${health.healthy ? '✓' : '✗ ' + health.error}`,
      };
    }

    const provider = args[0].toLowerCase();

    if (provider === 'anthropic') {
      context.switchProvider({ provider: 'anthropic', anthropic: { apiKey: '...' } });
      return { success: true, message: 'Switched to Anthropic' };
    } else if (provider === 'ollama') {
      const hostArg = args.indexOf('--host');
      const host = hostArg >= 0 ? args[hostArg + 1] : undefined;

      context.switchProvider({ provider: 'ollama', ollama: { host } });
      return { success: true, message: `Switched to Ollama${host ? ` (${host})` : ''}` };
    }

    return { success: false, error: 'Unknown provider. Use: anthropic | ollama' };
  },
};
```

---

## Part 6: Implementation Phases

### Phase 1: Core Infrastructure (Week 1)
**Goal:** Set up provider abstraction layer

**Tasks:**
1. ✅ Create provider interface (`AIProvider`)
2. ✅ Create `AnthropicProvider` wrapper around existing client
3. ✅ Update `AIClient` to use provider pattern
4. ✅ Add provider configuration system
5. ✅ Test backward compatibility (nothing breaks)

**Deliverables:**
- New file structure in `src/services/ai/providers/`
- Updated `AIClient` with provider support
- All existing tests passing

### Phase 2: Ollama Adapter (Week 2)
**Goal:** Build Anthropic-compatible Ollama adapter

**Tasks:**
1. ✅ Install Ollama SDK: `npm install ollama`
2. ✅ Create message converter (Anthropic ↔ Ollama)
3. ✅ Create tool converter (Anthropic ↔ Ollama)
4. ✅ Create stream adapter (Ollama → Anthropic events)
5. ✅ Implement `OllamaAdapter` class
6. ✅ Write unit tests for each converter

**Deliverables:**
- `src/services/ai/adapters/ollama/` directory
- Full test coverage for converters
- Documentation of mapping decisions

### Phase 3: Ollama Provider (Week 3)
**Goal:** Complete Ollama provider implementation

**Tasks:**
1. ✅ Implement `OllamaProvider` class
2. ✅ Add model listing via `list()` API
3. ✅ Add health check functionality
4. ✅ Test streaming with real Ollama server
5. ✅ Test tool calling with real Ollama models
6. ✅ Handle edge cases and errors

**Deliverables:**
- Working `OllamaProvider`
- Integration tests with local Ollama
- Error handling documentation

### Phase 4: CLI & UI Integration (Week 4)
**Goal:** Add provider switching to CLI and interactive UI

**Tasks:**
1. ✅ Add `--provider` CLI flag
2. ✅ Add `--ollama-host` CLI flag
3. ✅ Create `/provider` slash command
4. ✅ Update `/models` command to show provider
5. ✅ Add provider indicator to status bar
6. ✅ Update help text and documentation

**Deliverables:**
- CLI provider switching
- Interactive provider switching
- Updated README with examples

### Phase 5: Model Management (Week 5)
**Goal:** Unified model discovery and selection

**Tasks:**
1. ✅ Update `ModelManager` to work with providers
2. ✅ Add `listModels()` to both providers
3. ✅ Create unified model info format
4. ✅ Update `/model` command to list both providers
5. ✅ Add model recommendations per provider
6. ✅ Test model switching between providers

**Deliverables:**
- Unified model listing
- Cross-provider model comparison
- Model recommendation engine updates

### Phase 6: Polish & Documentation (Week 6)
**Goal:** Production-ready multi-provider support

**Tasks:**
1. ✅ Comprehensive testing (unit + integration)
2. ✅ Error message improvements
3. ✅ Performance optimization
4. ✅ Update all documentation
5. ✅ Create migration guide for users
6. ✅ Add provider comparison guide

**Deliverables:**
- 95%+ test coverage
- Complete user documentation
- Migration guide for existing users

---

## Part 7: Testing Strategy

### 7.1 Unit Tests

**Provider Interface:**
- Test `AnthropicProvider` matches interface
- Test `OllamaProvider` matches interface
- Test provider instantiation with various configs

**Message Conversion:**
- Anthropic → Ollama (all message types)
- Ollama → Anthropic (all response types)
- Edge cases: empty messages, complex tool calls, images

**Tool Conversion:**
- Anthropic tool → Ollama tool (all schema types)
- Complex nested schemas
- Required vs optional fields

**Stream Conversion:**
- Ollama stream → Anthropic events (full sequence)
- Partial updates
- Error handling in streams

### 7.2 Integration Tests

**Anthropic Provider:**
- Send message (real API)
- Stream message (real API)
- Tool calling (real API)
- Model listing

**Ollama Provider:**
- Send message (local Ollama)
- Stream message (local Ollama)
- Tool calling (local Ollama with llama3.2)
- Model listing (local Ollama)
- Health check (server down vs up)

**Provider Switching:**
- Switch from Anthropic to Ollama mid-conversation
- Switch from Ollama to Anthropic mid-conversation
- Preserve conversation history

### 7.3 End-to-End Tests

**Scenarios:**
1. Complete conversation with Anthropic
2. Complete conversation with Ollama
3. Tool calling with both providers
4. Model listing and switching
5. Provider health checks and fallback
6. Error recovery (API down, model not found)

---

## Part 8: Open Questions & Decisions

### 8.1 Model ID Format

**Question:** Should we prefix Ollama models to avoid conflicts?

**Options:**
- A) Use as-is: `llama3.2`, `mistral`
- B) Prefix: `ollama:llama3.2`, `ollama:mistral`
- C) Provider-specific aliases: `llama3.2` → `ollama/llama3.2`

**Recommendation:** Option A (use as-is)
- Simpler for users
- Models are already scoped by provider context
- Aliases can be added later in `ModelManager` if needed

### 8.2 API Key Handling for Ollama

**Question:** Should we require an API key for Ollama even though it's not needed?

**Options:**
- A) Make API key optional in `AIClientOptions`
- B) Use a dummy key for Ollama
- C) Separate config types per provider

**Recommendation:** Option C (separate configs)
- Cleaner type safety
- Avoids confusion
- Each provider has its own requirements

### 8.3 Model Recommendations Across Providers

**Question:** How should model recommendations work with multiple providers?

**Options:**
- A) Provider-specific only (`/models recommend --provider ollama`)
- B) Cross-provider comparison (recommend best model across all providers)
- C) Hybrid (default to current provider, allow cross-provider)

**Recommendation:** Option C (hybrid)
- Most flexible
- Doesn't force users to think about providers
- Advanced users can compare across providers

### 8.4 Shorthand Model Names

**Question:** Should we drop shorthand representations (opus/sonnet/haiku)?

**Options:**
- A) Keep only for Anthropic (provider-specific aliases)
- B) Drop entirely (use full model IDs)
- C) Extend to Ollama (add `llama`, `mistral`, etc.)

**Recommendation:** Option A (keep for Anthropic only)
- Aliases are Anthropic-specific conventions
- Ollama models already have short names
- Less confusion about what's available

---

## Part 9: Success Criteria

### Must-Have (Phase 1-4)
- ✅ Anthropic provider works identically to current implementation
- ✅ Ollama provider can send/receive messages
- ✅ Ollama provider supports streaming
- ✅ Provider switching via CLI flags
- ✅ No breaking changes to existing code

### Should-Have (Phase 5-6)
- ✅ Ollama provider supports tool calling
- ✅ Model listing from both providers
- ✅ Interactive provider switching
- ✅ Health checks and error recovery
- ✅ Comprehensive documentation

### Nice-to-Have (Future)
- 🔮 Additional providers (OpenAI, Google Gemini, local models)
- 🔮 Automatic provider fallback (Anthropic → Ollama on API failure)
- 🔮 Cost comparison across providers
- 🔮 Performance benchmarking

---

## Part 10: Future Provider Roadmap

### 10.1 OpenAI Provider

**Complexity:** Medium
- Similar API to Anthropic (messages + tools)
- Different streaming format (Server-Sent Events)
- Function calling instead of tool_use blocks

**Estimated Effort:** 2-3 weeks

### 10.2 Google Gemini Provider

**Complexity:** High
- Very different API structure
- Different content types (parts instead of blocks)
- Unique function calling format

**Estimated Effort:** 3-4 weeks

### 10.3 Local Model Providers

**Options:**
- LM Studio (similar to Ollama)
- llama.cpp HTTP server
- LocalAI
- Text Generation WebUI (ooba)

**Complexity:** Low-Medium (similar to Ollama)
**Estimated Effort:** 1-2 weeks each

---

## Appendix A: Example Usage

### A.1 Basic Ollama Usage

```bash
# Install Ollama
curl https://ollama.ai/install.sh | sh

# Pull a model
ollama pull llama3.2

# Start Sayga with Ollama
sayga --provider ollama
```

```typescript
// In interactive mode
> /provider ollama
✓ Switched to Ollama (http://localhost:11434)

> /models list
Available models from Ollama:
  1. llama3.2 (8B parameters, 4.7GB)
  2. mistral (7B parameters, 4.1GB)
  3. codellama (7B parameters, 3.8GB)

> /model llama3.2
✓ Switched to llama3.2

> Hello! Can you read the file README.md?
[Llama3.2 responds with tool calling...]
```

### A.2 Switching Providers

```typescript
// Start with Anthropic
sayga
> Hello Claude!
[Claude responds...]

// Switch to Ollama
> /provider ollama
✓ Switched to Ollama

> Can you continue our conversation?
[Llama continues based on conversation history...]

// Switch back
> /provider anthropic
✓ Switched to Anthropic

> Thanks for the comparison!
[Claude responds...]
```

### A.3 Model Listing

```bash
# List all models across providers
sayga models list --all

# Output:
Anthropic Models:
  - claude-sonnet-4-5-20250929 (Sonnet 4.5, 200K context)
  - claude-opus-4-20241022 (Opus 4, 200K context)
  - claude-3-5-haiku-20241022 (Haiku 3.5, 200K context)

Ollama Models:
  - llama3.2 (8B, local)
  - mistral (7B, local)
  - codellama (7B, local)
```

---

## Appendix B: Migration Impact

### B.1 Breaking Changes

**None!** All existing code continues to work.

### B.2 Deprecations

**None planned.** Anthropic remains the default provider.

### B.3 New Requirements

**For Ollama support:**
- Ollama server must be installed and running
- At least one model must be pulled
- Default port 11434 must be accessible

**For developers:**
- New `ollama` npm dependency
- Additional test requirements (local Ollama for integration tests)

---

## Summary

This implementation plan provides:

1. **✅ Anthropic-compatible API** - Ollama wrapped to match `@anthropic-ai/sdk`
2. **✅ Provider abstraction** - Clean separation, easy to extend
3. **✅ Backward compatibility** - No breaking changes
4. **✅ Model discovery** - Dynamic listing from both providers
5. **✅ Provider switching** - CLI and interactive support
6. **✅ Comprehensive testing** - Unit, integration, and E2E
7. **✅ Future-proof design** - Easy to add more providers

**Estimated Timeline:** 6 weeks for full implementation
**Estimated Lines of Code:** ~2,000 new lines
**Risk Level:** Low (isolated changes, backward compatible)

Let me know if you'd like me to proceed with implementation!
