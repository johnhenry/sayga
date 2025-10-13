/**
 * Example usage of Apple Foundation Models Provider
 * 
 * This example shows how the Apple provider would be used on macOS.
 * On non-macOS systems, it will gracefully report unavailability.
 */

import { AppleProvider } from './AppleProvider.js';

async function main() {
  console.log('Apple Foundation Models Provider Example\n');

  const provider = new AppleProvider();

  // Check if available
  const isAvailable = await provider.isAvailable();
  console.log(`Provider available: ${isAvailable}\n`);

  if (!isAvailable) {
    const health = await provider.healthCheck();
    console.log('Provider not available:');
    console.log(`- Error: ${health.error}`);
    console.log(`- Hint: ${health.details?.hint}\n`);
    return;
  }

  // List available models
  const models = await provider.listModels();
  console.log('Available models:');
  models.forEach(model => {
    console.log(`- ${model.id}: ${model.name}`);
    console.log(`  Streaming: ${model.capabilities?.streaming}`);
    console.log(`  Tools: ${model.capabilities?.toolCalling}`);
    console.log(`  Vision: ${model.capabilities?.vision}`);
  });
  console.log();

  // Send a message (example - would work on macOS)
  try {
    const response = await provider.sendMessage({
      model: 'apple-foundation-model',
      max_tokens: 1024,
      messages: [
        { role: 'user', content: 'Write a haiku about TypeScript' }
      ]
    });

    console.log('Response:');
    console.log(response.content);
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : error);
  }

  // Clean up
  await provider.cleanup();
}

main().catch(console.error);
