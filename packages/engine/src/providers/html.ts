import { load } from 'cheerio';

export interface ParsedHtml {
  title: string;
  text: string;
  links: { href: string; text: string }[];
}

const MAX_TEXT = 200_000;

/** Turn an HTML page into readable text, keeping mailto addresses and links. */
export function parseHtml(html: string, baseUrl: string): ParsedHtml {
  const $ = load(html);
  const title = ($('title').first().text() || $('h1').first().text()).trim().replace(/\s+/g, ' ');

  const links: ParsedHtml['links'] = [];
  const mailtos: string[] = [];
  $('a[href]').each((_, el) => {
    const raw = $(el).attr('href') ?? '';
    const text = $(el).text().trim().replace(/\s+/g, ' ');
    if (/^mailto:/i.test(raw)) {
      const address = decodeURIComponent(raw.slice(7).split('?')[0] ?? '');
      if (address) mailtos.push(`${text} ${address}`);
      return;
    }
    try {
      links.push({ href: new URL(raw, baseUrl).toString(), text });
    } catch {
      // ignore malformed links
    }
  });

  $('script, style, noscript, svg, iframe, template').remove();
  $('br, p, div, li, h1, h2, h3, h4, h5, h6, tr, section, article, header, footer').after('\n');
  const body = $('body').length ? $('body').text() : $.root().text();
  const text = (body + '\n' + mailtos.join('\n'))
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
    .slice(0, MAX_TEXT);

  return { title, text, links };
}

/** Text around a position, for showing where an address was found. */
export function snippetAround(text: string, index: number, radius = 90): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  return (
    (start > 0 ? '…' : '') +
    text.slice(start, end).replace(/\s+/g, ' ').trim() +
    (end < text.length ? '…' : '')
  );
}
