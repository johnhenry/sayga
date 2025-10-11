/**
 * /init command - Initialize project with CLAUDE.md
 */

import type { SlashCommand, CommandContext, CommandResult} from '../types.js';
import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const initCommand: SlashCommand = {
  name: 'init',
  aliases: ['initialize', 'setup'],
  description: 'Initialize project with CLAUDE.md file',
  usage: '/init [project-name]',

  async execute(args: string[], context: CommandContext): Promise<CommandResult> {
    const projectName = args.join(' ') || 'My Project';
    const filePath = join(process.cwd(), 'CLAUDE.md');

    if (existsSync(filePath)) {
      return {
        success: false,
        error: `CLAUDE.md already exists at ${filePath}\nUse /memory project to edit it`,
      };
    }

    // Create default CLAUDE.md template
    const template = `# ${projectName}

## Project Overview

[Describe your project here]

## Development Guidelines

### Code Style
- [Your coding standards]

### Architecture
- [Your architecture decisions]

### Testing
- [Your testing approach]

## Commands

### Build
\`\`\`bash
# Add your build commands
\`\`\`

### Test
\`\`\`bash
# Add your test commands
\`\`\`

### Run
\`\`\`bash
# Add your run commands
\`\`\`

## Dependencies

- [List key dependencies]

## Notes

- [Any additional context or notes]
`;

    try {
      writeFileSync(filePath, template, 'utf-8');

      let output = `✅ Project initialized!\n\n`;
      output += `Created: ${filePath}\n\n`;
      output += `📝 Next Steps:\n`;
      output += `  1. Edit CLAUDE.md with project-specific info:\n`;
      output += `     /memory project\n`;
      output += `  2. Add more context:\n`;
      output += `     - Project structure\n`;
      output += `     - Coding conventions\n`;
      output += `     - Common commands\n`;
      output += `  3. Claude will use this context in all conversations\n\n`;
      output += `💡 Memory Hierarchy:\n`;
      output += `  • Global:  ~/.claude/CLAUDE.md (all projects)\n`;
      output += `  • Project: ./CLAUDE.md (this project) ✓\n`;
      output += `  • Local:   ./.claude/CLAUDE.md (git-ignored)\n`;

      context.addMessage({
        role: 'system',
        content: output,
      });

      return { success: true, clearInput: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to create CLAUDE.md: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  },
};
