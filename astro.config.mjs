// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// GitHub Pages（プロジェクトページ）で配信する。リンクは必ず src/lib/url.ts の url() を通す
export default defineConfig({
  site: 'https://ystk-kai.github.io',
  base: '/yokai-game-lore',
  trailingSlash: 'always',
  integrations: [mdx()],
  // 『3』の追加チャプターは『3』のページにまとめた。前の URL はそこへ転送する
  redirects: {
    '/games/little-nightmares/work-ln3-dlc': '/yokai-game-lore/games/little-nightmares/work-ln3/#ln3-dlc1',
    '/games/little-nightmares/theory-ln3-dlc': '/yokai-game-lore/games/little-nightmares/theory-ln3/#ln3-dlc1',
  },
  // リンクに触れた時点で次のページを読み込んでおく（Astro に付属の機能。依存は増えない）
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
