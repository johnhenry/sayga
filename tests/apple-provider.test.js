import { test } from 'node:test';
import assert from 'node:assert';
import { platform } from 'node:os';

// Note: These tests use dynamic import to work around TypeScript/ESM issues
// Run with: npx tsx tests/apple-provider.test.js

test('Apple provider - graceful handling on non-macOS', async () => {
  const { AppleProvider } = await import('../src/services/ai/providers/apple/AppleProvider.ts');
  const provider = new AppleProvider();
  
  // Provider should be created successfully
  assert.strictEqual(provider.name, 'apple');
  
  // On non-macOS, should not be available
  if (platform() !== 'darwin') {
    const isAvailable = await provider.isAvailable();
    assert.strictEqual(isAvailable, false, 'Provider should not be available on non-macOS');
    
    const health = await provider.healthCheck();
    assert.strictEqual(health.healthy, false, 'Health check should fail on non-macOS');
    assert.ok(health.error, 'Should have error message');
    assert.ok(health.error.includes('macOS'), 'Error should mention macOS');
    
    const models = await provider.listModels();
    assert.strictEqual(models.length, 0, 'Should return empty model list on non-macOS');
    
    const modelInfo = await provider.getModelInfo('apple-foundation-model');
    assert.strictEqual(modelInfo, null, 'Should return null for model info on non-macOS');
  }
});

test('Apple provider - health check provides helpful details', async () => {
  const { AppleProvider } = await import('../src/services/ai/providers/apple/AppleProvider.ts');
  const provider = new AppleProvider();
  const health = await provider.healthCheck();
  
  if (platform() !== 'darwin') {
    assert.ok(health.details, 'Should have details object');
    assert.ok(health.details.platform, 'Should include platform info');
    assert.ok(health.details.hint, 'Should include helpful hint');
    assert.ok(health.details.hint.includes('macOS 15.0'), 'Hint should mention macOS version');
  }
});

test('Apple provider - cleanup is safe to call', async () => {
  const { AppleProvider } = await import('../src/services/ai/providers/apple/AppleProvider.ts');
  const provider = new AppleProvider();
  
  // Should not throw even if no session is active
  await assert.doesNotReject(
    async () => await provider.cleanup(),
    'Cleanup should not throw'
  );
});
