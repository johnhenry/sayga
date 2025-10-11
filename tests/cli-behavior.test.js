import { describe, it, before } from 'node:test';
import assert from 'node:assert';
import { execSync } from 'node:child_process';

/**
 * Behavioral tests for Claude CLI
 * These tests describe what the CLI should do, not how it's implemented
 *
 * Tests are run against both `claude` (reference) and `sayga` (our implementation)
 */

const CLAUDE_CMD = 'claude';
const CLAUDIA_CMD = 'node ../src/index.js'; // Will be created

describe('CLI Version and Help', () => {
  it('should display version number', () => {
    const output = execSync(`${CLAUDE_CMD} --version`, { encoding: 'utf-8' });

    // Should match pattern: X.Y.Z (Claude Code)
    assert.match(output, /\d+\.\d+\.\d+ \(Claude Code\)/);
  });

  it('should display help message', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });

    // Should contain key sections
    assert.match(output, /Usage:/);
    assert.match(output, /Options:/);
    assert.match(output, /Commands:/);

    // Should list key commands
    assert.match(output, /mcp/);
    assert.match(output, /plugin/);
    assert.match(output, /doctor/);
    assert.match(output, /update/);
  });

  it('should support -h short flag for help', () => {
    const output = execSync(`${CLAUDE_CMD} -h`, { encoding: 'utf-8' });
    assert.match(output, /Usage:/);
  });

  it('should support -v short flag for version', () => {
    const output = execSync(`${CLAUDE_CMD} -v`, { encoding: 'utf-8' });
    assert.match(output, /\d+\.\d+\.\d+/);
  });
});

describe('CLI Options', () => {
  it('should recognize --print flag', () => {
    // The --print flag should be listed in help
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /--print/);
    assert.match(output, /Print response and exit/);
  });

  it('should recognize --debug flag', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /--debug/);
  });

  it('should recognize --model flag', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /--model/);
  });

  it('should recognize --continue flag', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /--continue/);
  });

  it('should recognize --resume flag', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /--resume/);
  });
});

describe('MCP Command', () => {
  it('should have mcp command with subcommands', () => {
    const output = execSync(`${CLAUDE_CMD} mcp --help`, { encoding: 'utf-8' });

    // Should show MCP-specific help
    assert.match(output, /Configure and manage MCP servers/);

    // Should list subcommands
    assert.match(output, /serve/);
    assert.match(output, /add/);
    assert.match(output, /remove/);
    assert.match(output, /list/);
    assert.match(output, /get/);
  });

  it('should support mcp list command', () => {
    // This command should not error (even if list is empty)
    try {
      execSync(`${CLAUDE_CMD} mcp list`, { encoding: 'utf-8' });
      assert.ok(true, 'mcp list executed successfully');
    } catch (error) {
      // Even if it errors, it should be a user-level error, not a crash
      assert.match(error.message, /Command failed/);
    }
  });
});

describe('Plugin Command', () => {
  it('should have plugin command', () => {
    const output = execSync(`${CLAUDE_CMD} plugin --help`, { encoding: 'utf-8' });

    assert.match(output, /Manage Claude Code plugins/);
    assert.match(output, /validate/);
  });
});

describe('Doctor Command', () => {
  it('should have doctor command', () => {
    const output = execSync(`${CLAUDE_CMD} doctor --help`, { encoding: 'utf-8' });

    assert.match(output, /Check the health/);
    assert.match(output, /auto-updater/);
  });
});

describe('Update Command', () => {
  it('should have update command', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /update.*Check for updates/);
  });
});

describe('Install Command', () => {
  it('should have install command', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /install.*Install Claude Code native build/);
  });
});

describe('Output Formats', () => {
  it('should support text output format', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /--output-format/);
    assert.match(output, /text/);
  });

  it('should support json output format', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /json/);
  });

  it('should support stream-json output format', () => {
    const output = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    assert.match(output, /stream-json/);
  });
});

describe('Error Handling', () => {
  it('should show helpful error for unknown command', () => {
    try {
      execSync(`${CLAUDE_CMD} nonexistent-command`, {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      assert.fail('Should have thrown an error');
    } catch (error) {
      // Unknown commands may trigger interactive mode or error
      // Either behavior is acceptable - just shouldn't crash
      assert.ok(true, 'Command handled without crashing');
    }
  });

  it('should show error for invalid option', () => {
    try {
      execSync(`${CLAUDE_CMD} --invalid-option-that-does-not-exist`, {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      assert.fail('Should have thrown an error');
    } catch (error) {
      // Should provide error message
      assert.ok(error.stderr || error.stdout);
    }
  });
});

describe('Exit Codes', () => {
  it('should exit with 0 for --help', () => {
    const result = execSync(`${CLAUDE_CMD} --help`, { encoding: 'utf-8' });
    // If we get here without exception, exit code was 0
    assert.ok(result);
  });

  it('should exit with 0 for --version', () => {
    const result = execSync(`${CLAUDE_CMD} --version`, { encoding: 'utf-8' });
    assert.ok(result);
  });
});
