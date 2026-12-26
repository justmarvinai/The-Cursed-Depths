import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Release builds (VITE_RELEASE=1) leave out the developer menu.
const devTools = process.env.VITE_RELEASE !== '1';

/** The version of the game, and the exact state of the code it was built from. */
function versionOf(): string {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  let commit = process.env.VERCEL_GIT_COMMIT_SHA ?? '';
  try {
    commit ||= execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    // Built from a copy without its history. The number alone has to do.
  }
  return [version, commit.slice(0, 7)].filter(Boolean).join(' · ');
}

/** Everything of others that reaches the player. Their licences want to be passed on with it. */
const BORROWED = [
  'three',
  'postprocessing',
  'n8ao',
  'react',
  'react-dom',
  'scheduler',
  'zustand',
  'meshoptimizer',
  '@fontsource/grenze-gotisch',
  '@fontsource/alegreya',
  '@fontsource/alegreya-sc',
];

/** Collects all licences in one file next to the game. */
function licences(): Plugin {
  const name = 'licenses.txt';
  const read = (id: string): string => {
    const folder = `node_modules/${id}`;
    const { version, license } = JSON.parse(readFileSync(`${folder}/package.json`, 'utf8')) as {
      version: string;
      license: string;
    };
    const file = ['LICENSE', 'LICENSE.md'].map((f) => `${folder}/${f}`).find((f) => existsSync(f));
    if (!file) throw new Error(`${id} has no licence file`);
    return `${id} ${version} (${license})\n\n${readFileSync(file, 'utf8').trim()}`;
  };
  const all = (): string => `${BORROWED.map(read).join(`\n\n${'-'.repeat(80)}\n\n`)}\n`;
  return {
    name: 'licences',
    configureServer(server) {
      server.middlewares.use(`/${name}`, (_, answer) => {
        answer.setHeader('Content-Type', 'text/plain; charset=utf-8');
        answer.end(all());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: name, source: all() });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), licences()],
  define: { __DEV_TOOLS__: JSON.stringify(devTools), __VERSION__: JSON.stringify(versionOf()) },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        manualChunks: (id: string) => {
          if (/node_modules\/(three|postprocessing|n8ao)\//.test(id)) return 'engine';
          if (/node_modules\/(react|react-dom|scheduler|zustand)\//.test(id)) return 'interface';
          return undefined;
        },
      },
    },
  },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 15_000 },
});
