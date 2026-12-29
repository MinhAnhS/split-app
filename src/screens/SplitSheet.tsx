import { useState } from 'react';
import { Modal } from '../components/Dialog';
import { SaveActions } from '../components/Header';
import { Icon } from '../components/Icon';
import { countPeople } from '../lib/dates';
import {
  amountToInput,
  CURRENCIES,
  formatMoney,
  formatPercent,
  parseMoney,
  parsePercent,
  type CurrencyCode,
} from '../lib/money';
import { FULL_PERCENT, isSplitComplete, splitProgress } from '../lib/split';
import type { Person, Split, SplitMethod } from '../lib/types';
import { useLeaveGuard } from '../navigation';

const METHODS: [SplitMethod, string][] = [
  ['equal', 'Equally'],
  ['exact', 'Exact amount'],
  ['percent', 'Percentage'],
];

interface SplitSheetProps {
  people: Person[];
  currency: CurrencyCode;
  amount: number;
  split: Split;
  onApply: (split: Split) => void;
  /** The window has finished sliding away. */
  onClosed: () => void;
}

export function SplitSheet({ people, currency, amount, split, onApply, onClosed }: SplitSheetProps) {
  /** Nobody is chosen yet: everyone is ticked as a suggestion, which can be saved right away. */
  const [suggesting] = useState(() => Object.keys(split.values).length === 0);
  /** The split this window opened with. Saving changes `split` while the window is still sliding away. */
  const [start] = useState<Split>(() =>
    suggesting ? { method: 'equal', values: Object.fromEntries(people.map((p) => [p.id, 1])) } : split,
  );
  const [closing, setClosing] = useState(false);
  const [method, setMethod] = useState(start.method);
  const [chosen, setChosen] = useState(() => new Set(Object.keys(start.values).filter((id) => start.values[id])));
  /** What is typed, per method, so switching back and forth loses nothing. */
  const [typed, setTyped] = useState<Record<'exact' | 'percent', Record<string, string>>>(() => {
    const texts = (format: (n: number) => string) =>
      Object.fromEntries(Object.entries(split.values).map(([id, n]) => [id, format(n)]));
    return {
      exact: split.method === 'exact' ? texts((n) => amountToInput(n, currency)) : {},
      percent: split.method === 'percent' ? texts(formatPercent) : {},
    };
  });

  const texts = method === 'equal' ? {} : typed[method];
  const read = (text: string) => (method === 'percent' ? parsePercent(text) : parseMoney(text, currency));
  const unreadable = Object.values(texts).some((text) => text.trim() !== '' && read(text) === null);
  const draft: Split = {
    method,
    values:
      method === 'equal'
        ? Object.fromEntries(people.filter((p) => chosen.has(p.id)).map((p) => [p.id, 1]))
        : Object.fromEntries(people.map((p) => [p.id, read(texts[p.id] ?? '') ?? 0] as const).filter(([, n]) => n > 0)),
  };
  const { used, target } = splitProgress(draft, amount);
  const left = target - used;
  const ready = !unreadable && isSplitComplete(draft, amount);
  const changed =
    unreadable ||
    method !== start.method ||
    people.some(({ id }) => (draft.values[id] ?? 0) !== (start.values[id] ?? 0));
  const canSave = changed || suggesting;
  const count = Object.keys(draft.values).length;
  const everyone = count === people.length;

  const money = (n: number) => formatMoney(n, currency);
  const each = count ? Math.floor(amount / count) : 0;
  const zero = method === 'percent' ? '0,00' : amountToInput(0, currency);

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };

  const close = () => setClosing(true);
  const save = () => {
    onApply(draft);
    close();
  };
  // Changes are only thrown away with the Discard button, never by a stray tap or swipe.
  const dismiss = () => {
    if (!changed) close();
  };
  useLeaveGuard(true, dismiss, changed);

  return (
    <Modal className="sheet" label="Split options" onClose={dismiss} closing={closing} onClosed={onClosed}>
      <div className="split__top">
        <div className={`split__head ${canSave ? 'split__head--changed' : ''}`}>
          <div className="split__back" inert={canSave}>
            <button type="button" className="round-button" aria-label="Back" onClick={close}>
              <Icon name="chevron-24" />
            </button>
          </div>
          <h2 className="split__title">Split options</h2>
          <div className="split__actions" inert={!canSave}>
            <SaveActions discardLabel="Discard" incomplete={!ready} onDiscard={close} onSave={save} />
          </div>
        </div>

        <div className="switch" role="group" aria-label="How to split">
          <span className="switch__thumb" style={{ translate: `${METHODS.findIndex(([key]) => key === method) * 100}%` }} />
          {METHODS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="switch__option"
              aria-pressed={key === method}
              onClick={() => setMethod(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="split__summary">
          <div className="split__sum" aria-live="polite">
            {method === 'equal' ? (
              <>
                <span>
                  {count > 0 && amount % count ? '~' : ''}
                  {money(each)} per person
                </span>
                <span className="split__left">{countPeople(count)}</span>
              </>
            ) : (
              <>
                <span>
                  {method === 'percent'
                    ? `${formatPercent(used)}% of ${formatPercent(FULL_PERCENT)}%`
                    : `${money(used)} of ${money(amount)}`}
                </span>
                <span className={`split__left ${left < 0 ? 'split__left--over' : left === 0 && used ? 'split__left--done' : ''}`}>
                  {method === 'exact' && !amount
                    ? 'Enter the expense amount first'
                    : `${method === 'percent' ? `${formatPercent(left)}%` : money(left)} left`}
                </span>
              </>
            )}
          </div>
          {method === 'equal' && (
            <button
              type="button"
              className="split__all"
              aria-pressed={everyone}
              onClick={() => setChosen(new Set(everyone ? [] : people.map((p) => p.id)))}
            >
              Select all
              <Tick on={everyone} />
            </button>
          )}
        </div>
        <hr className="split__line" />
      </div>

      <div className="split__people">
        {people.map((person) => {
          if (method === 'equal') {
            const on = chosen.has(person.id);
            return (
              <button key={person.id} type="button" className="split-row" aria-pressed={on} onClick={() => toggle(person.id)}>
                <span className="truncate">{person.name}</span>
                <Tick on={on} />
              </button>
            );
          }
          const text = texts[person.id] ?? '';
          const input = (
            <input
              inputMode="decimal"
              autoComplete="off"
              aria-label={`${person.name}, ${method === 'percent' ? 'percent' : currency}`}
              placeholder={zero}
              value={text}
              onChange={(e) =>
                setTyped({ ...typed, [method]: { ...typed[method], [person.id]: e.target.value } })
              }
            />
          );
          return (
            <label key={person.id} className={`split-row ${draft.values[person.id] ? 'split-row--on' : ''}`}>
              <span className="truncate">{person.name}</span>
              <span className="split-row__value">
                {method === 'percent' ? (
                  <>
                    {input}
                    <span>%</span>
                  </>
                ) : (
                  <>
                    <span>{CURRENCIES[currency].symbol}</span>
                    {input}
                  </>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </Modal>
  );
}

function Tick({ on }: { on: boolean }) {
  return <span className={`tick ${on ? 'tick--on' : ''}`}>{on && <Icon name="check-12" />}</span>;
}
