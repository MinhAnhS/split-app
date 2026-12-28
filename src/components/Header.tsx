import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface HeaderProps {
  onBack: () => void;
  title?: string;
  /** Small grey texts under the title, separated by a line. */
  details?: string[];
  /** Buttons on the right. */
  actions?: ReactNode;
  /** Extra row under the title. */
  children?: ReactNode;
}

export function Header({ onBack, title, details = [], actions, children }: HeaderProps) {
  return (
    <header className="header">
      <div className="header__inner">
        <div className="header__row">
          <button type="button" className="round-button" onClick={onBack} aria-label="Back">
            <Icon name="chevron-24" />
          </button>
          {title !== undefined && (
            <div className="header__text">
              <h1 className="header__title truncate">{title}</h1>
              <div className="header__details">
                {details.map((text, i) => (
                  <span key={i} className="truncate">
                    {text}
                  </span>
                ))}
              </div>
            </div>
          )}
          {actions && <div className="header__actions">{actions}</div>}
        </div>
        {children}
      </div>
    </header>
  );
}

/** The Discard and Save pair shown while something is being created or changed. */
export function SaveActions(props: {
  discardLabel: string;
  busy?: boolean;
  /** Save is greyed out: what is filled in cannot be saved yet. */
  incomplete?: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  return (
    <>
      <button type="button" className="pill pill--outline" disabled={props.busy} onClick={props.onDiscard}>
        {props.discardLabel}
      </button>
      <button type="button" className={`pill ${props.incomplete ? 'pill--off' : 'pill--primary'}`} disabled={props.busy || props.incomplete} onClick={props.onSave}>
        {props.busy ? 'Saving…' : 'Save'}
      </button>
    </>
  );
}
