export interface HeadingItem {
  level: number;
  text: string;
  id: string;
}

interface HeadingExtractOptions {
  minLevel?: number;
  maxLevel?: number;
}

function stripMarkdown(text: string) {
  return text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[`*_~>#-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugifyHeading(text: string) {
  return stripMarkdown(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-') || 'section';
}

function headingKey(level: number, text: string) {
  return `${level}:${slugifyHeading(text)}`;
}

export function extractHeadings(
  markdown: string,
  minOrOptions: number | HeadingExtractOptions = 2,
  maxLevelArg = 3
): HeadingItem[] {
  const options = typeof minOrOptions === 'number'
    ? { minLevel: minOrOptions, maxLevel: maxLevelArg }
    : minOrOptions;
  const minLevel = options.minLevel ?? 2;
  const maxLevel = options.maxLevel ?? 3;
  const lines = markdown.split('\n');
  const headings: HeadingItem[] = [];
  const idCounts = new Map<string, number>();

  for (const line of lines) {
    const match = line.match(/^(#{1,6})\s+(.+)$/);
    if (!match) continue;

    const level = match[1].length;
    if (level < minLevel || level > maxLevel) continue;

    const text = stripMarkdown(match[2]);
    if (!text) continue;
    const baseId = slugifyHeading(text);
    const count = idCounts.get(baseId) || 0;
    idCounts.set(baseId, count + 1);
    const id = count > 0 ? `${baseId}-${count + 1}` : baseId;

    headings.push({
      level,
      text,
      id
    });
  }

  return headings;
}

export function createHeadingIdResolver(headings: HeadingItem[]) {
  const lookup = new Map<string, string[]>();
  const fallbackCounts = new Map<string, number>();

  for (const heading of headings) {
    const key = headingKey(heading.level, heading.text);
    const values = lookup.get(key) || [];
    values.push(heading.id);
    lookup.set(key, values);
  }

  return (level: number, text: string) => {
    const key = headingKey(level, text);
    const queue = lookup.get(key);
    if (queue && queue.length > 0) {
      return queue.shift() as string;
    }

    const base = slugifyHeading(text);
    const count = fallbackCounts.get(base) || 0;
    fallbackCounts.set(base, count + 1);
    return count > 0 ? `${base}-${count + 1}` : base;
  };
}

export function extractFaq(markdown: string) {
  const lines = markdown.split('\n');
  const items: Array<{ question: string; answer: string }> = [];

  for (let i = 0; i < lines.length; i += 1) {
    const heading = lines[i].match(/^#{2,6}\s+(.+\?)\s*$/);
    if (!heading) continue;

    const question = stripMarkdown(heading[1]);
    const answerLines: string[] = [];

    for (let j = i + 1; j < lines.length; j += 1) {
      if (/^#{1,6}\s+/.test(lines[j])) break;
      if (lines[j].trim()) answerLines.push(lines[j].trim());
    }

    const answer = stripMarkdown(answerLines.join(' '));
    if (question && answer) {
      items.push({ question, answer });
    }
  }

  return items.slice(0, 8);
}

export function textFromChildren(children: unknown): string {
  if (typeof children === 'string') return children;
  if (Array.isArray(children)) {
    return children.map((child) => textFromChildren(child)).join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return textFromChildren((children as any).props?.children);
  }
  return '';
}
