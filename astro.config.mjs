// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// GitHub Pages（プロジェクトページ）で配信する。リンクは必ず src/lib/url.ts の url() を通す
export default defineConfig({
  site: 'https://ystk-kai.github.io',
  base: '/yokai-game-lore',
  trailingSlash: 'always',
  integrations: [mdx()],
  // リンクに触れた時点で次のページを読み込んでおく（Astro に付属の機能。依存は増えない）
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
