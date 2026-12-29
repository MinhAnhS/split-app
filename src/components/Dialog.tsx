import { useEffect, useRef, type ReactNode } from 'react';

interface ModalProps {
  className: string;
  label: string;
  /** Escape, the back key or a tap outside. */
  onClose: () => void;
  /** Set to true to play the closing animation (`.is-closing` in the styles). `onClosed` follows when it ends. */
  closing?: boolean;
  onClosed?: () => void;
  children: ReactNode;
}

/** Window on top of the screen. */
export function Modal(props: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const { closing = false } = props;
  const closed = props.onClosed ?? props.onClose;
  const latest = useRef(closed);
  useEffect(() => {
    latest.current = closed;
  });
  useEffect(() => {
    if (!closing) return;
    let waiting = true;
    // With "reduce motion" on there is nothing to wait for, so this ends at once.
    const running = ref.current?.getAnimations({ subtree: true }) ?? [];
    void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
      if (waiting) latest.current();
    });
    return () => {
      waiting = false;
    };
  }, [closing]);

  return (
    <dialog
      ref={ref}
      className={`${props.className} ${closing ? 'is-closing' : ''}`}
      aria-label={props.label}
      // Focus lands on the window itself, so no keyboard pops up and no button looks selected.
      tabIndex={-1}
      autoFocus
      style={{ outline: 'none' }}
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
      // A second press of the back key closes the window without asking; keep the app in step.
      onClose={(event) => !event.currentTarget.open && closed()}
      onClick={(event) => event.target === event.currentTarget && props.onClose()}
    >
      {props.children}
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  children: ReactNode;
  /** Colour of the first button. */
  tone: 'primary' | 'danger' | 'neutral';
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  /** The second button. */
  onCancel: () => void;
  /** Tapping outside. Defaults to the second button. */
  onDismiss?: () => void;
  /** The action is running: the buttons wait. */
  busy?: boolean;
}

export function ConfirmDialog(props: ConfirmProps) {
  return (
    <Modal className="dialog" label={props.title} onClose={props.onDismiss ?? props.onCancel}>
      <h2 className="dialog__title">{props.title}</h2>
      <p className="dialog__text">{props.children}</p>
      <div className="dialog__actions">
        <button type="button" className={`pill pill--${props.tone}`} disabled={props.busy} onClick={props.onConfirm}>
          {props.confirmLabel}
        </button>
        <button type="button" className="pill pill--outline" disabled={props.busy} onClick={props.onCancel}>
          {props.cancelLabel}
        </button>
      </div>
    </Modal>
  );
}
