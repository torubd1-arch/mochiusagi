import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve } from 'node:path';

/** ビルド後に Service Worker（オフライン用のプリキャッシュ一覧付き）を生成する */
function serviceWorker(): Plugin {
  let outDir = 'app';
  return {
    name: 'tanidash-service-worker',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (d: string) => {
        for (const f of readdirSync(d)) {
          const p = join(d, f);
          if (statSync(p).isDirectory()) walk(p);
          else files.push(relative(outDir, p).replace(/\\/g, '/'));
        }
      };
      walk(outDir);
      // 読み上げの 音声（voice/）は 数が 多いので 先に 全部は 入れず、使ったときに キャッシュする
      const list = files.filter((f) => f !== 'sw.js' && !f.endsWith('.txt') && !f.endsWith('.map') && !f.startsWith('voice/'));
      const hash = createHash('sha256');
      for (const f of list.sort()) hash.update(f).update(readFileSync(join(outDir, f)));
      const version = hash.digest('hex').slice(0, 12);
      const tpl = readFileSync('src/sw-template.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(['./', ...list]));
      writeFileSync(join(outDir, 'sw.js'), tpl);
    },
  };
}

export default defineConfig({
  base: './',
  // 漢字に ふりがなを つける JSX ランタイム（src/furi）。おうちの人の 画面は ファイルの先頭の @jsxImportSource react で はずす
  plugins: [react({ jsxImportSource: 'furi' }), serviceWorker()],
  resolve: {
    alias: [
      { find: /^furi\/jsx-runtime$/, replacement: resolve(__dirname, 'src/furi/jsx-runtime.ts') },
      { find: /^furi\/jsx-dev-runtime$/, replacement: resolve(__dirname, 'src/furi/jsx-dev-runtime.ts') },
    ],
  },
  build: { outDir: 'app', emptyOutDir: true, chunkSizeWarningLimit: 800 },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60000,
  },
} as Parameters<typeof defineConfig>[0]);
