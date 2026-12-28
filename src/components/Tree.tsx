import type { ReactNode } from 'react';
import { Icon } from './Icon';

/** People connected by a line, as used under an expense and in the balances. */
export function Tree({ rows }: { rows: { key: string; content: ReactNode }[] }) {
  return (
    <ul className="tree">
      {rows.map(({ key, content }, i) => (
        <li key={key} className="tree__row">
          <Icon name={i === rows.length - 1 ? 'link-end' : 'link-middle'} />
          <span className="tree__text">{content}</span>
        </li>
      ))}
    </ul>
  );
}
