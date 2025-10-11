import { defineConfig } from 'rolldown';

export default defineConfig({
  input: 'src/index.ts',
  output: {
    dir: 'dist/sayga',
    format: 'esm',
  },
  external: [
    // External all node_modules
    /^node:/,
    /^@anthropic-ai\//,
    /^@modelcontextprotocol\//,
    /^commander$/,
    /^chalk$/,
    /^ink$/,
    /^react$/,
    /^react\//,  // Also external react/jsx-runtime and other react/* imports
    /^zod$/,
    /^axios$/,
    /^chokidar$/,
    /^execa$/,
    /^form-data$/,
    /^graceful-fs$/,
    /^highlight\.js$/,
    /^ignore$/,
    /^is-docker$/,
    /^lodash$/,
    /^mime-types$/,
    /^minimatch$/,
    /^semver$/,
    /^signal-exit$/,
    /^yoga-layout-prebuilt$/,
  ],
  resolve: {
    extensions: ['.ts', '.tsx', '.js', '.jsx'],
  },
});
