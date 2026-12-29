import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface HeaderProps {
  onBack: () => void;
  title: string;
  /** Small grey texts under the title, separated by a line. */
  details?: string[];
  /** Buttons on the right. */
  actions?: ReactNode;
  /** Buttons that slide in from the right, in place of the title and `actions`, once something is changed. */
  changeActions?: ReactNode;
  changed?: boolean;
  /** Extra row under the title. */
  children?: ReactNode;
}

export function Header({ onBack, title, details = [], actions, changeActions, changed = false, children }: HeaderProps) {
  return (
    <header className="header">
      <div className="header__inner">
        <div className={`header__row ${changed ? 'header__row--changed' : ''}`}>
          <button type="button" className="round-button" onClick={onBack} aria-label="Back">
            <Icon name="chevron-24" />
          </button>
          <div className="header__text" inert={changed}>
            <h1 className="header__title truncate">{title}</h1>
            {details.length > 0 && (
              <div className="header__details">
                {details.map((text, i) => (
                  <span key={i} className="truncate">
                    {text}
                  </span>
                ))}
              </div>
            )}
          </div>
          {actions && (
            <div className="header__actions" inert={changed}>
              {actions}
            </div>
          )}
          {changeActions && (
            <div className="header__changes" inert={!changed}>
              {changeActions}
            </div>
          )}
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
  /** Save slides away and only Discard is left, because what is filled in cannot be saved. */
  hideSave?: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  return (
    <div className={`save-actions ${props.hideSave ? 'save-actions--no-save' : ''}`}>
      <button type="button" className="pill pill--outline" disabled={props.busy} onClick={props.onDiscard}>
        {props.discardLabel}
      </button>
      <button
        type="button"
        className={`pill save-actions__save ${props.incomplete ? 'pill--off' : 'pill--primary'}`}
        disabled={props.busy || props.incomplete}
        inert={props.hideSave}
        onClick={props.onSave}
      >
        {props.busy ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}
