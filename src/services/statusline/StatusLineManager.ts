/**
 * Status Line Manager - Configure and manage status line display
 */

import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export interface StatusLineConfig {
  showTokens: boolean;
  showCost: boolean;
  showModel: boolean;
  showContextFiles: boolean;
  showStatus: boolean;
  showGitBranch: boolean;
  showSessionDuration: boolean;
  showMemory: boolean;
  showCurrentFile: boolean;
  showTime: boolean;
  format: 'compact' | 'default' | 'verbose';
}

export interface StatusLineState {
  tokens: number;
  cost: number;
  model: string;
  contextFiles: number;
  status: 'idle' | 'loading' | 'error';
  gitBranch?: string;
  sessionStartTime: number;
  memoryUsage?: number;
  currentFile?: string;
}

export class StatusLineManager {
  private config: StatusLineConfig = {
    showTokens: true,
    showCost: true,
    showModel: true,
    showContextFiles: true,
    showStatus: true,
    showGitBranch: false,
    showSessionDuration: false,
    showMemory: false,
    showCurrentFile: false,
    showTime: false,
    format: 'default',
  };

  private state: StatusLineState = {
    tokens: 0,
    cost: 0,
    model: '',
    contextFiles: 0,
    status: 'idle',
    sessionStartTime: Date.now(),
  };

  private gitBranchCache?: { branch: string; timestamp: number };
  private gitBranchCacheTTL = 5000; // 5 seconds

  /**
   * Get current configuration
   */
  getConfig(): StatusLineConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  setConfig(config: Partial<StatusLineConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current state
   */
  getState(): StatusLineState {
    return { ...this.state };
  }

  /**
   * Update state
   */
  setState(state: Partial<StatusLineState>): void {
    this.state = { ...this.state, ...state };
  }

  /**
   * Get Git branch (cached)
   */
  async getGitBranch(): Promise<string | undefined> {
    const now = Date.now();

    // Return cached value if still valid
    if (this.gitBranchCache && now - this.gitBranchCache.timestamp < this.gitBranchCacheTTL) {
      return this.gitBranchCache.branch;
    }

    try {
      const { stdout } = await execAsync('git rev-parse --abbrev-ref HEAD', {
        timeout: 1000,
      });
      const branch = stdout.trim();
      this.gitBranchCache = { branch, timestamp: now };
      return branch;
    } catch {
      return undefined;
    }
  }

  /**
   * Get session duration in formatted string
   */
  getSessionDuration(): string {
    const elapsed = Date.now() - this.state.sessionStartTime;
    const seconds = Math.floor(elapsed / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Get memory usage
   */
  getMemoryUsage(): number {
    const mem = process.memoryUsage();
    return Math.round(mem.heapUsed / 1024 / 1024);
  }

  /**
   * Format status line items based on config
   */
  async formatStatusLine(): Promise<Record<string, string>> {
    const items: Record<string, string> = {};

    if (this.config.showModel) {
      items.model = this.state.model;
    }

    if (this.config.showTokens) {
      items.tokens = this.state.tokens.toLocaleString();
    }

    if (this.config.showCost) {
      items.cost = `$${this.state.cost.toFixed(4)}`;
    }

    if (this.config.showContextFiles && this.state.contextFiles > 0) {
      items.files = `${this.state.contextFiles}`;
    }

    if (this.config.showGitBranch) {
      const branch = await this.getGitBranch();
      if (branch) {
        items.branch = branch;
      }
    }

    if (this.config.showSessionDuration) {
      items.duration = this.getSessionDuration();
    }

    if (this.config.showMemory) {
      const memory = this.getMemoryUsage();
      items.memory = `${memory}MB`;
    }

    if (this.config.showCurrentFile && this.state.currentFile) {
      items.file = this.state.currentFile;
    }

    if (this.config.showTime) {
      items.time = new Date().toLocaleTimeString();
    }

    if (this.config.showStatus) {
      items.status = this.state.status;
    }

    return items;
  }

  /**
   * Get formatted string for compact mode
   */
  async getCompactString(): Promise<string> {
    const items = await this.formatStatusLine();
    const parts: string[] = [];

    if (items.model) parts.push(items.model);
    if (items.tokens) parts.push(`${items.tokens}t`);
    if (items.cost) parts.push(items.cost);
    if (items.files) parts.push(`${items.files}f`);
    if (items.branch) parts.push(`[${items.branch}]`);

    return parts.join(' ');
  }

  /**
   * Get formatted string for default mode
   */
  async getDefaultString(): Promise<string> {
    const items = await this.formatStatusLine();
    const parts: string[] = [];

    if (items.model) parts.push(`Model: ${items.model}`);
    if (items.tokens) parts.push(`Tokens: ${items.tokens}`);
    if (items.cost) parts.push(`Cost: ${items.cost}`);
    if (items.files) parts.push(`Files: ${items.files}`);
    if (items.branch) parts.push(`Branch: ${items.branch}`);
    if (items.duration) parts.push(`Duration: ${items.duration}`);

    return parts.join(' │ ');
  }

  /**
   * Get formatted string for verbose mode
   */
  async getVerboseString(): Promise<string> {
    const items = await this.formatStatusLine();
    const lines: string[] = [];

    if (items.model) lines.push(`Model: ${items.model}`);
    if (items.tokens) lines.push(`Tokens: ${items.tokens}`);
    if (items.cost) lines.push(`Cost: ${items.cost}`);
    if (items.files) lines.push(`Context Files: ${items.files}`);
    if (items.branch) lines.push(`Git Branch: ${items.branch}`);
    if (items.duration) lines.push(`Session Duration: ${items.duration}`);
    if (items.memory) lines.push(`Memory Usage: ${items.memory}`);
    if (items.file) lines.push(`Current File: ${items.file}`);
    if (items.time) lines.push(`Time: ${items.time}`);
    if (items.status) lines.push(`Status: ${items.status}`);

    return lines.join('\n');
  }

  /**
   * Get formatted string based on current format setting
   */
  async getFormattedString(): Promise<string> {
    switch (this.config.format) {
      case 'compact':
        return this.getCompactString();
      case 'verbose':
        return this.getVerboseString();
      default:
        return this.getDefaultString();
    }
  }

  /**
   * Reset session duration
   */
  resetSessionDuration(): void {
    this.state.sessionStartTime = Date.now();
  }

  /**
   * Toggle a configuration option
   */
  toggle(option: keyof StatusLineConfig): void {
    if (typeof this.config[option] === 'boolean') {
      (this.config as any)[option] = !this.config[option];
    }
  }

  /**
   * Get available configuration options
   */
  getAvailableOptions(): Array<{ key: keyof StatusLineConfig; value: any; description: string }> {
    return [
      { key: 'showTokens', value: this.config.showTokens, description: 'Show token count' },
      { key: 'showCost', value: this.config.showCost, description: 'Show cost estimate' },
      { key: 'showModel', value: this.config.showModel, description: 'Show current model' },
      {
        key: 'showContextFiles',
        value: this.config.showContextFiles,
        description: 'Show context file count',
      },
      { key: 'showStatus', value: this.config.showStatus, description: 'Show status indicator' },
      { key: 'showGitBranch', value: this.config.showGitBranch, description: 'Show Git branch' },
      {
        key: 'showSessionDuration',
        value: this.config.showSessionDuration,
        description: 'Show session duration',
      },
      { key: 'showMemory', value: this.config.showMemory, description: 'Show memory usage' },
      {
        key: 'showCurrentFile',
        value: this.config.showCurrentFile,
        description: 'Show current file',
      },
      { key: 'showTime', value: this.config.showTime, description: 'Show current time' },
      { key: 'format', value: this.config.format, description: 'Status line format' },
    ];
  }
}
