import { Fragment, type ReactNode } from 'react';

// Our own articles, guides and legal documents are written in a small part
// of Markdown: ## and ### headings, lists, tables, **bold**, `code`, [links](…) and
// > notes. Text never comes from outside, and never becomes raw HTML.

function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`')) return <code key={i} dir="ltr">{part.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!link) return <Fragment key={i}>{part}</Fragment>;
    const outside = link[2].startsWith('http');
    return (
      <a key={i} href={link[2]} {...(outside ? { target: '_blank', rel: 'noopener' } : {})}>
        {link[1]}
      </a>
    );
  });
}

const HEADING = /^## (.+?)(?: \{#([\w-]+)\})?$/;

export interface Heading {
  id: string;
  text: string;
}

const blocksOf = (source: string): string[] => source.trim().split(/\n\s*\n/);

export function headings(source: string): Heading[] {
  return blocksOf(source).flatMap((block, i) => {
    const match = HEADING.exec(block);
    return match ? [{ text: match[1], id: match[2] ?? `part-${i}` }] : [];
  });
}

export function Markdown({ source }: { source: string }) {
  return blocksOf(source).map((block, i) => {
    const lines = block.split('\n').map((line) => line.trim());
    const heading = HEADING.exec(block);
    if (heading) {
      return (
        <h2 key={i} id={heading[2] ?? `part-${i}`}>
          {heading[1]}
        </h2>
      );
    }
    if (block.startsWith('### ')) return <h3 key={i}>{block.slice(4)}</h3>;
    if (lines[0].startsWith('- ')) {
      return (
        <ul key={i}>
          {lines.map((line) => (
            <li key={line}>{rich(line.slice(2))}</li>
          ))}
        </ul>
      );
    }
    if (/^\d+\. /.test(lines[0])) {
      return (
        <ol key={i}>
          {lines.map((line) => (
            <li key={line}>{rich(line.replace(/^\d+\. /, ''))}</li>
          ))}
        </ol>
      );
    }
    if (lines[0].startsWith('|')) {
      const [head, , ...rows] = lines.map((line) => line.slice(1, -1).split('|').map((cell) => cell.trim()));
      return (
        <div key={i} className="article-table" tabIndex={0} role="region" aria-label={head[0]}>
          <table>
            <thead>
              <tr>
                {head.map((cell) => (
                  <th key={cell} scope="col">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, j) => (j === 0 ? <th key={j} scope="row">{rich(cell)}</th> : <td key={j}>{rich(cell)}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (block.startsWith('> ')) {
      return (
        <p key={i} className="article-note">
          {rich(lines.map((line) => line.replace(/^> ?/, '')).join(' '))}
        </p>
      );
    }
    return <p key={i}>{rich(lines.join(' '))}</p>;
  });
}
