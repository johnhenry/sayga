/**
 * Sayga - Clean reverse-engineered implementation of Claude Code CLI
 *
 * This is the main entry point for the CLI application.
 */

import { createProgram } from './cli/program.js';

async function main() {
  const program = createProgram();

  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
