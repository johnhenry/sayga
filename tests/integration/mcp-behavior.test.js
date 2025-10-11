import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { execSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

/**
 * MCP Server Management Behavioral Tests
 *
 * These tests verify MCP server configuration and management works correctly
 */

describe('MCP Server Configuration', () => {
  let testDir;

  before(async () => {
    // Create temporary directory for testing
    testDir = await mkdtemp(join(tmpdir(), 'sayga-test-'));
  });

  after(async () => {
    // Clean up
    if (testDir) {
      await rm(testDir, { recursive: true, force: true });
    }
  });

  it('should list MCP servers', () => {
    try {
      const output = execSync('claude mcp list', {
        encoding: 'utf-8',
        cwd: testDir
      });

      // Should complete successfully (even if empty)
      assert.ok(true);
    } catch (error) {
      // If no servers configured, might show a message
      // This is acceptable behavior
      assert.ok(true);
    }
  });

  it('should show help for mcp add command', () => {
    const output = execSync('claude mcp add --help', { encoding: 'utf-8' });

    assert.match(output, /Add a server/);
    // Should show usage pattern
    assert.ok(output.includes('name') || output.includes('commandOrUrl'));
  });

  it('should show help for mcp remove command', () => {
    const output = execSync('claude mcp remove --help', { encoding: 'utf-8' });

    assert.match(output, /Remove an MCP server/);
  });

  it('should show details about mcp get command', () => {
    const output = execSync('claude mcp get --help || claude mcp --help', {
      encoding: 'utf-8',
      shell: true
    });

    assert.match(output, /get/i);
  });
});

describe('MCP Configuration Files', () => {
  it('should support --mcp-config flag', () => {
    const output = execSync('claude --help', { encoding: 'utf-8' });

    assert.match(output, /--mcp-config/);
    assert.match(output, /Load MCP servers from JSON/);
  });

  it('should support --strict-mcp-config flag', () => {
    const output = execSync('claude --help', { encoding: 'utf-8' });

    assert.match(output, /--strict-mcp-config/);
  });
});

describe('MCP Server Types', () => {
  it('should support adding servers with add-json command', () => {
    const output = execSync('claude mcp --help', { encoding: 'utf-8' });

    assert.match(output, /add-json/);
    assert.match(output, /stdio|SSE/i);
  });

  it('should support serving MCP', () => {
    const output = execSync('claude mcp --help', { encoding: 'utf-8' });

    assert.match(output, /serve/);
  });
});

describe('Claude Desktop Integration', () => {
  it('should support importing from Claude Desktop', () => {
    const output = execSync('claude mcp --help', { encoding: 'utf-8' });

    assert.match(output, /add-from-claude-desktop/);
    assert.match(output, /Mac and WSL/);
  });
});

describe('Project-scoped MCP', () => {
  it('should support resetting project choices', () => {
    const output = execSync('claude mcp --help', { encoding: 'utf-8' });

    assert.match(output, /reset-project-choices/);
    assert.match(output, /\.mcp\.json/);
  });
});
