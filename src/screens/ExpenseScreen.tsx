import { useState } from 'react';
import { ConfirmDialog } from '../components/Dialog';
import { Header, SaveActions } from '../components/Header';
import { Icon } from '../components/Icon';
import { Tree } from '../components/Tree';
import { store } from '../data';
import { FAIL_TEXT, failReason } from '../data/store';
import { countPeople, formatFull, toLocalInput } from '../lib/dates';
import { newId } from '../lib/id';
import { amountToInput, CURRENCIES, CURRENCY_CODES, formatMoney, formatPercent, parseMoney, type CurrencyCode } from '../lib/money';
import { computeShares, includedPeople, isSplitComplete, splitProgress } from '../lib/split';
import type { Expense, Group, Split } from '../lib/types';
import { goBack, useLeaveGuard } from '../navigation';
import { SplitSheet } from './SplitSheet';

interface Draft {
  title: string;
  currency: CurrencyCode;
  amount: string;
  date: string;
  /** Empty until someone is chosen. */
  paidBy: string;
  /** Has no values until people are chosen. */
  split: Split;
}

function startingDraft(expenses: Expense[], expense?: Expense): Draft {
  if (expense) {
    const { title, currency, amount, date, paidBy, split } = expense;
    return { title, currency, amount: amountToInput(amount, currency), date, paidBy, split };
  }
  return {
    title: '',
    currency: expenses[0]?.currency ?? 'EUR',
    amount: '',
    date: toLocalInput(new Date()),
    paidBy: '',
    split: { method: 'equal', values: {} },
  };
}

/** Leaves out people who were removed from the group while this screen was open. */
function withoutRemoved(draft: Draft, people: string[]): Draft {
  const known = Object.entries(draft.split.values).filter(([id]) => people.includes(id));
  const complete = known.length === Object.keys(draft.split.values).length;
  const payerKnown = !draft.paidBy || people.includes(draft.paidBy);
  if (complete && payerKnown) return draft;
  return {
    ...draft,
    paidBy: payerKnown ? draft.paidBy : '',
    split: complete ? draft.split : { ...draft.split, values: Object.fromEntries(known) },
  };
}

export function ExpenseScreen({ group, expenses, expense }: { group: Group; expenses: Expense[]; expense?: Expense }) {
  const parent = `/g/${group.id}`;
  /** What this screen started from: the saved expense, and the same as form values. */
  const [base, setBase] = useState(() => ({ expense, draft: startingDraft(expenses, expense) }));
  const initial = base.draft;
  const [typed, setDraft] = useState(initial);
  const [id] = useState(() => expense?.id ?? newId());
  const [splitting, setSplitting] = useState(false);
  const [asking, setAsking] = useState<'leave' | 'delete' | 'conflict' | null>(null);
  const [typingAmount, setTypingAmount] = useState(false);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const dirty = JSON.stringify(typed) !== JSON.stringify(initial);

  /** Starts again from what is saved now. */
  function reload() {
    const draft = startingDraft(expenses, expense);
    setBase({ expense, draft });
    setDraft(draft);
    setAsking(null);
  }
  // Someone else changed this expense while it was only being viewed: show their version.
  if (expense && expense.version !== base.expense?.version && !dirty && !busy) reload();

  const peopleIds = group.people.map((p) => p.id);
  const draft = withoutRemoved(typed, peopleIds);
  const nameOf = (personId: string) => group.people.find((p) => p.id === personId)?.name ?? '';
  const amount = parseMoney(draft.amount, draft.currency) ?? 0;
  const money = (n: number) => formatMoney(n, draft.currency);
  const included = includedPeople(draft.split, peopleIds);
  // An expense keeps the shares it was saved with until its amount, currency or split changes,
  // so this screen always agrees with the balances and a new title never moves a cent.
  const sameSplit =
    base.expense &&
    amount === base.expense.amount &&
    draft.currency === base.expense.currency &&
    draft.split === initial.split;
  const shares = sameSplit ? base.expense!.shares : computeShares(draft.split, amount, peopleIds, id);

  const hasSplit = amount > 0 && included.length > 0;
  const splitError = !hasSplit || isSplitComplete(draft.split, amount) ? '' : splitMessage();
  // Only what is typed can be wrong. An empty field shows its grey hint, and Save stays away until it is filled in.
  const amountError = draft.amount.trim() && !(amount > 0) && !typingAmount ? 'This amount is not valid.' : '';
  const canSave = draft.title.trim() !== '' && draft.paidBy !== '' && hasSplit && !splitError;
  // A new expense shows who owes what once that is known, or what is wrong with the split.
  const showBreakdown = expense || splitError || (hasSplit && draft.paidBy);

  function splitMessage() {
    const { used, target } = splitProgress(draft.split, amount);
    const text = draft.split.method === 'percent' ? (n: number) => `${formatPercent(n)}%` : money;
    return `The split adds up to ${text(used)} instead of ${text(target)}. Tap here to change it.`;
  }

  function changeCurrency(currency: CurrencyCode) {
    let { split } = draft;
    const shift = CURRENCIES[currency].decimals - CURRENCIES[draft.currency].decimals;
    if (split.method === 'exact' && shift) {
      const rescale = (n: number) => Math.round(n * 10 ** shift);
      split = { ...split, values: Object.fromEntries(Object.entries(split.values).map(([p, n]) => [p, rescale(n)])) };
    }
    update({ currency, split });
  }

  /** `basedOn` is the version these changes replace. */
  async function save(basedOn = base.expense?.version ?? 0) {
    if (busy) return;
    setAsking(null);
    setFailed('');
    if (!canSave || !shares) return;
    setBusy(true);
    try {
      await store.saveExpense({
        id,
        groupId: group.id,
        title: draft.title.trim(),
        currency: draft.currency,
        amount,
        date: draft.date,
        paidBy: draft.paidBy,
        split: draft.split,
        shares,
        updatedAt: new Date().toISOString(),
        version: basedOn,
      });
    } catch (error) {
      setBusy(false);
      const reason = failReason(error);
      if (reason === 'conflict' && expense) setAsking('conflict');
      else setFailed(FAIL_TEXT[reason]);
      return;
    }
    goBack(parent);
  }

  async function remove() {
    if (busy) return;
    setFailed('');
    setBusy(true);
    try {
      await store.deleteExpense(id);
    } catch (error) {
      setBusy(false);
      setAsking(null);
      return setFailed(FAIL_TEXT[failReason(error)]);
    }
    goBack(parent);
  }

  function discard() {
    setFailed('');
    reload();
  }

  // While something is missing or wrong there is nothing to save, so going back leaves without asking.
  const askFirst = dirty && canSave;
  const leave = () => (busy ? undefined : askFirst ? setAsking('leave') : goBack(parent));
  useLeaveGuard(askFirst || busy, () => {
    setSplitting(false);
    if (!busy) setAsking('leave');
  });

  return (
    <div className="screen">
      <Header
        onBack={leave}
        title={expense ? expense.title : 'New expense'}
        details={expense ? [group.name, nameOf(draft.paidBy)] : [group.name]}
        changed={dirty}
        actions={
          expense && (
            <button
              type="button"
              className="round-button round-button--danger"
              aria-label="Delete expense"
              onClick={() => setAsking('delete')}
            >
              <Icon name="trash-24" />
            </button>
          )
        }
        changeActions={
          <SaveActions
            discardLabel="Discard changes"
            busy={busy}
            hideSave={!canSave}
            onDiscard={discard}
            onSave={() => save()}
          />
        }
      />
      <main className="content form">
        <div className="field">
          <label className="field__label" htmlFor="title">
            Expense info
          </label>
          <div className="box">
            <input
              id="title"
              value={draft.title}
              maxLength={80}
              autoComplete="off"
              placeholder="expense name"
              onChange={(e) => update({ title: e.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="amount">
            Amount
          </label>
          <div className="field__row">
            <div className="box box--hug">
              {draft.currency}
              <Icon name="chevron-16" turn="down" />
              <select
                className="box__native"
                aria-label="Currency"
                value={draft.currency}
                onChange={(e) => changeCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code} {CURRENCIES[code].symbol}
                  </option>
                ))}
              </select>
            </div>
            <div className={`box ${amountError ? 'box--error' : ''}`}>
              <input
                id="amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder={amountToInput(0, draft.currency)}
                value={draft.amount}
                onChange={(e) => update({ amount: e.target.value })}
                onFocus={() => setTypingAmount(true)}
                onBlur={() => setTypingAmount(false)}
              />
            </div>
          </div>
          {amountError && <p className="field__error">{amountError}</p>}
        </div>

        <div className="field">
          <span className="field__label">Time</span>
          <div className="box">
            <span className="box__value truncate">{formatFull(draft.date)}</span>
            <Icon name="calendar-16" />
            <input
              type="datetime-local"
              className="box__native"
              aria-label="Time"
              value={draft.date}
              onChange={(e) => e.target.value && update({ date: e.target.value.slice(0, 16) })}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // Older browsers open the picker by themselves.
                }
              }}
            />
          </div>
        </div>

        <div className="form__pair">
          <div className="field">
            <span className="field__label">Paid by</span>
            <div className="box">
              <span className={`box__value truncate ${draft.paidBy ? '' : 'box__value--empty'}`}>{nameOf(draft.paidBy) || 'choose'}</span>
              <Icon name="chevron-16" turn="down" />
              <select className="box__native" aria-label="Paid by" value={draft.paidBy} onChange={(e) => update({ paidBy: e.target.value })}>
                {/* Without this, the first person would look chosen already and could not be picked. */}
                {!draft.paidBy && (
                  <option value="" disabled hidden>
                    choose
                  </option>
                )}
                {group.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <span className="field__label">Split with</span>
            <button type="button" className="box" onClick={() => setSplitting(true)}>
              <span className={`box__value truncate ${included.length ? '' : 'box__value--empty'}`}>
                {included.length ? countPeople(included.length) : 'choose'}
              </span>
              <Icon name="people-16" />
            </button>
          </div>
        </div>

        {showBreakdown && (
          <section className="breakdown">
            <div className="breakdown__head">
              <h2 className="tree__text">
                <span className="truncate">{nameOf(draft.paidBy)}</span>
                <span>
                  {draft.paidBy ? ' paid ' : 'Paid '}
                  {money(amount)}
                </span>
              </h2>
              <button type="button" className="icon-button" aria-label="Split options" onClick={() => setSplitting(true)}>
                <Icon name="edit-20" />
              </button>
            </div>
            {splitError ? (
              <button type="button" className="field__error breakdown__error" onClick={() => setSplitting(true)}>
                {splitError}
              </button>
            ) : (
              <Tree
                rows={included.map((personId) => ({
                  key: personId,
                  content: (
                    <>
                      <strong className="truncate">{nameOf(personId)}</strong>
                      <span>
                        {personId === draft.paidBy ? '’s share ' : ' owes '}
                        {money(shares?.[personId] ?? 0)}
                      </span>
                    </>
                  ),
                }))}
              />
            )}
          </section>
        )}
        {failed && (
          <p className="field__error" role="alert">
            {failed}
          </p>
        )}
      </main>

      {splitting && (
        <SplitSheet
          people={group.people}
          currency={draft.currency}
          amount={amount}
          split={draft.split}
          onApply={(split) => update({ split })}
          onClosed={() => setSplitting(false)}
        />
      )}
      {asking === 'leave' && (
        <ConfirmDialog
          title={expense ? 'Save changes?' : 'Save expense?'}
          tone="primary"
          confirmLabel={expense ? 'Save changes' : 'Save new expense'}
          cancelLabel={expense ? 'Discard changes' : 'Discard expense'}
          onConfirm={() => save()}
          onCancel={() => goBack(parent)}
          onDismiss={() => setAsking(null)}
        >
          {expense ? 'You have made changes to this expense. Save it?' : 'Do you want to save this new expense?'}
        </ConfirmDialog>
      )}
      {asking === 'conflict' && expense && (
        <ConfirmDialog
          title="Keep your changes?"
          tone="primary"
          confirmLabel="Keep my changes"
          cancelLabel="Use their version"
          onConfirm={() => save(expense.version)}
          onCancel={reload}
          onDismiss={() => setAsking(null)}
        >
          Someone else saved <strong>{expense.title}</strong> ({formatMoney(expense.amount, expense.currency)}) while you were
          editing it. Keeping your changes replaces theirs.
        </ConfirmDialog>
      )}
      {asking === 'delete' && (
        <ConfirmDialog
          busy={busy}
          title="Delete expense?"
          tone="danger"
          confirmLabel="Delete"
          cancelLabel="Go back"
          onConfirm={remove}
          onCancel={() => setAsking(null)}
        >
          You are deleting this expense <strong>{expense!.title}</strong>. This action cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
