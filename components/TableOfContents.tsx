import React from 'react';
import { HeadingItem } from './markdownSeo';

interface TableOfContentsProps {
  headings: HeadingItem[];
}

const TableOfContents: React.FC<TableOfContentsProps> = ({ headings }) => {
  if (headings.length === 0) return null;

  return (
    <aside className="bg-gray-50 border border-gray-200 rounded-xl p-4 sticky top-24 self-start">
      <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-3">Table of Contents</h2>
      <nav aria-label="Table of contents">
        <ol className="space-y-2">
          {headings.map((heading) => (
            <li key={heading.id} className={heading.level === 3 ? 'ml-3' : ''}>
              <a href={`#${heading.id}`} className="text-sm text-indigo-700 hover:text-indigo-900">
                {heading.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </aside>
  );
};

export default TableOfContents;
