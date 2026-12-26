// ページの中の目次。MDX の大見出し（##）と、章の見出し（<Chapter id="...">）と、考察のカード（<Theory title="...">）を出てくる順に並べる
import type { MarkdownHeading } from 'astro';

export interface TocItem { id: string; label: string; /** 章の見出し。目次で太くする */ head?: boolean }

/** 考察のカードの id。題名から作る（記号と空白だけを - に置き換える） */
export const theoryId = (title: string) => `t-${title.replace(/[\s"'#%?&<>/\\]+/g, '-')}`;

export function tocOf(body: string, headings: MarkdownHeading[], titles: { id: string; label: string }[] = []): TocItem[] {
  const h2 = headings.filter((h) => h.depth === 2);
  let i = 0;
  const items: TocItem[] = [];
  for (const m of body.matchAll(/^## .+$|<Theory\s[^>]*?title="([^"]+)"|<Chapter\s([^>]*)>/gm)) {
    if (m[1]) items.push({ id: theoryId(m[1]), label: m[1] });
    else if (m[2]) {
      const id = m[2].match(/\bid="([^"]+)"/)?.[1] ?? '';
      items.push({ id, label: m[2].match(/\blabel="([^"]+)"/)?.[1] ?? titles.find((t) => t.id === id)?.label ?? id, head: true });
    } else if (h2[i]) { items.push({ id: h2[i].slug, label: h2[i].text }); i++; }
  }
  return items;
}
