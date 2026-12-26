// 検索の索引。ページ・人物・流れ図の場面を1つの JSON にして静的に出力する（検索を開いたときだけ読み込む）
import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';
import { gamesSorted, pagesOf, slugOf } from '../lib/content';
import { theoryId } from '../lib/toc';
import { url } from '../lib/url';

export interface SearchItem { t: 'page' | 'char' | 'scene' | 'theory'; g: string; n: string; /** 補足 */ s?: string; /** 名前のほかに当てる言葉 */ k?: string; u: string }

export const GET: APIRoute = async () => {
  const out: SearchItem[] = [];
  const diagrams = new Map((await getCollection('diagrams')).map((d) => [d.id, d.data]));
  for (const g of await gamesSorted()) {
    const game = g.data.title;
    out.push({ t: 'page', g: game, n: game, s: g.data.tagline, k: g.data.title_ja, u: url(`games/${g.id}`) });
    const pages = await pagesOf(g.id);
    for (const p of pages) {
      const u = url(`games/${g.id}/${slugOf(p.id)}`);
      out.push({ t: 'page', g: game, n: p.data.title, s: p.data.description, u });
      for (const m of (p.body ?? '').matchAll(/<Theory\s[^>]*?title="([^"]+)"/g)) out.push({ t: 'theory', g: game, n: m[1], s: p.data.title, u: `${u}#${theoryId(m[1])}` });
      // 場面のカードがあるのは、上から順に読む流れ図（list）だけ
      for (const m of (p.body ?? '').matchAll(/<Diagram id="([^"]+)"/g)) {
        const d = diagrams.get(m[1]);
        if (d?.type !== 'flow' || d.layout !== 'list') continue;
        for (const n of d.nodes) out.push({ t: 'scene', g: game, n: n.label, s: [p.data.title, n.sub].filter(Boolean).join('、'), k: n.detail, u: `${u}#${m[1].replace('/', '-')}-${n.id}` });
      }
    }
    // 本編のページの中で扱う DLC（自分のページが無い titles）は、章の見出しへ案内する
    for (const t of g.data.titles) {
      if (!t.parent || pages.some((p) => p.data.work === t.id)) continue;
      const host = pages.find((p) => p.data.work === t.parent && p.data.section === 'story');
      if (host) out.push({ t: 'page', g: game, n: `${host.data.title} ${t.label}`, s: t.synopsis, u: `${url(`games/${g.id}/${slugOf(host.id)}`)}#${t.id}` });
    }
    const charPage = pages.find((p) => p.body?.includes('<Characters'));
    if (charPage) for (const c of (await getEntry('characters', g.id))?.data.characters ?? []) {
      out.push({ t: 'char', g: game, n: c.name, s: c.role, k: [c.name_en, ...c.aliases].filter(Boolean).join(' '), u: `${url(`games/${g.id}/${slugOf(charPage.id)}`)}#ch-${c.id}` });
    }
  }
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
};
