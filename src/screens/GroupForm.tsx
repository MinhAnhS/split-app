import { useRef, useState } from 'react';
import { ConfirmDialog } from '../components/Dialog';
import { Header, SaveActions } from '../components/Header';
import { Icon } from '../components/Icon';
import { store } from '../data';
import { FAIL_TEXT, failReason } from '../data/store';
import { peopleWithExpenses } from '../lib/balances';
import { countPeople } from '../lib/dates';
import { newId } from '../lib/id';
import type { Expense, Group, Person } from '../lib/types';
import { goBack, navigate, useLeaveGuard } from '../navigation';

const tidy = (name: string) => name.trim().replace(/\s+/g, ' ');

export function CreateGroup() {
  return <GroupForm expenses={[]} />;
}

export function GroupSettings({ group, expenses }: { group: Group; expenses: Expense[] }) {
  return <GroupForm group={group} expenses={expenses} />;
}

function GroupForm({ group, expenses }: { group?: Group; expenses: Expense[] }) {
  const parent = group ? `/g/${group.id}` : '/';
  /** The saved group this screen started from. */
  const [base, setBase] = useState(group);
  const [id] = useState(() => group?.id ?? newId());
  const [name, setName] = useState(group?.name ?? '');
  const [people, setPeople] = useState<Person[]>(group?.people ?? []);
  /** Text in the "Add more" row, or null while that row is just a button. */
  const [adding, setAdding] = useState<string | null>(null);
  const [asking, setAsking] = useState<'leave' | 'delete' | 'conflict' | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);

  const locked = peopleWithExpenses(expenses);
  const everyone = adding !== null && tidy(adding) ? [...people, { id: newId(), name: adding }] : people;
  const dirty =
    name !== (base?.name ?? '') || JSON.stringify(everyone) !== JSON.stringify(base?.people ?? []);

  const names = everyone.map((p) => tidy(p.name).toLowerCase());
  const nameError = tidy(name) ? '' : 'Give the group a name.';
  const peopleError = names.some((n) => !n)
    ? 'Every person needs a name.'
    : new Set(names).size < names.length
      ? 'Two people have the same name. Make them different so you can tell them apart.'
      : names.length < 2
        ? 'Add at least two people.'
        : '';

  function commitAdding(keepOpen: boolean) {
    if (adding !== null && tidy(adding)) setPeople(everyone);
    setAdding(keepOpen ? '' : null);
  }

  /** Starts again from what is saved now. */
  function reset() {
    setBase(group);
    setFailed('');
    setName(group?.name ?? '');
    setPeople(group?.people ?? []);
    setAdding(null);
    setShowErrors(false);
    setAsking(null);
  }

  // Someone else changed this group while nothing was being edited: show their version.
  if (group && group.version !== base?.version && !dirty && !busy) reset();

  /** `basedOn` is the version these changes replace. */
  async function save(basedOn = base?.version ?? 0) {
    if (busy) return;
    setAsking(null);
    setFailed('');
    commitAdding(false);
    if (nameError || peopleError) return setShowErrors(true);
    setBusy(true);
    const now = new Date().toISOString();
    const next: Group = {
      id,
      createdAt: group?.createdAt ?? now,
      updatedAt: now,
      version: basedOn,
      name: tidy(name),
      people: everyone.map((p) => ({ ...p, name: tidy(p.name) })),
    };
    try {
      await store.saveGroup(next);
    } catch (error) {
      setBusy(false);
      const reason = failReason(error);
      if (reason === 'conflict' && group) setAsking('conflict');
      else setFailed(FAIL_TEXT[reason]);
      return;
    }
    if (group) goBack(parent);
    else navigate(`/g/${next.id}`, { replace: true });
  }

  async function remove() {
    if (busy) return;
    setFailed('');
    setBusy(true);
    try {
      await store.deleteGroup(group!.id);
      navigate('/', { replace: true });
    } catch (error) {
      setBusy(false);
      setAsking(null);
      setFailed(FAIL_TEXT[failReason(error)]);
    }
  }

  const leave = () => (busy ? undefined : dirty ? setAsking('leave') : goBack(parent));
  useLeaveGuard(dirty || busy, () => {
    if (!busy) setAsking('leave');
  });

  return (
    <div className="screen">
      <Header
        onBack={leave}
        title={group && !dirty ? 'Group settings' : undefined}
        details={group ? [group.name] : []}
        actions={
          (!group || dirty) && (
            <SaveActions
              discardLabel="Discard"
              busy={busy}
              onDiscard={() => (group ? reset() : goBack(parent))}
              onSave={() => save()}
            />
          )
        }
      />
      <main className="content group-form">
        <div className="field group-form__name">
          <label className="field__label" htmlFor="group-name">
            Group name
          </label>
          <div className={`box ${showErrors && nameError ? 'box--error' : ''}`}>
            <input
              id="group-name"
              value={name}
              maxLength={60}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {showErrors && nameError && <p className="field__error">{nameError}</p>}
        </div>

        <section className="people">
          <div className="people__head">
            <h2>People in this group</h2>
            <span>{countPeople(everyone.length)}</span>
          </div>
          <ul className="people__list">
            {people.map((person) => (
              <li key={person.id} className="person-row">
                <input
                  aria-label="Name"
                  value={person.name}
                  maxLength={40}
                  autoComplete="off"
                  onChange={(e) =>
                    setPeople(people.map((p) => (p.id === person.id ? { ...p, name: e.target.value } : p)))
                  }
                />
                {!locked.has(person.id) && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${person.name}`}
                    onClick={() => setPeople(people.filter((p) => p.id !== person.id))}
                  >
                    <Icon name="trash-20" />
                  </button>
                )}
              </li>
            ))}
            <li>
              {adding === null ? (
                <button type="button" className="person-row person-row--add" onClick={() => setAdding('')}>
                  Add more
                  <Icon name="plus-20" />
                </button>
              ) : (
                <div className="person-row person-row--add">
                  <input
                    ref={addInput}
                    autoFocus
                    aria-label="Name of the new person"
                    placeholder="Name"
                    value={adding}
                    maxLength={40}
                    autoComplete="off"
                    enterKeyHint="next"
                    onChange={(e) => setAdding(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) commitAdding(tidy(adding) !== '');
                      if (e.key === 'Escape') setAdding(null);
                    }}
                    onBlur={() => commitAdding(false)}
                  />
                </div>
              )}
            </li>
          </ul>
          {showErrors && peopleError && <p className="field__error people__error">{peopleError}</p>}
        </section>

        {group && <p className="group-form__note">*Only people without expenses can be removed</p>}
        {failed && (
          <p className="field__error" role="alert">
            {failed}
          </p>
        )}
        {group && (
          <button type="button" className="pill pill--danger group-form__delete" onClick={() => setAsking('delete')}>
            Delete group
          </button>
        )}
      </main>

      {asking === 'leave' && (
        <ConfirmDialog
          title="Save changes?"
          tone="primary"
          confirmLabel="Save changes"
          cancelLabel="Discard changes"
          onConfirm={() => save()}
          onCancel={() => goBack(parent)}
          onDismiss={() => setAsking(null)}
        >
          You have made changes to this group. Save it?
        </ConfirmDialog>
      )}
      {asking === 'conflict' && group && (
        <ConfirmDialog
          title="Keep your changes?"
          tone="primary"
          confirmLabel="Keep my changes"
          cancelLabel="Use their version"
          onConfirm={() => save(group.version)}
          onCancel={reset}
          onDismiss={() => setAsking(null)}
        >
          Someone else changed the name or people of <strong>{group.name}</strong> while you were editing. Keeping your changes
          replaces theirs.
        </ConfirmDialog>
      )}
      {asking === 'delete' && (
        <ConfirmDialog
          busy={busy}
          title="Delete group?"
          tone="danger"
          confirmLabel="Delete"
          cancelLabel="Go back"
          onConfirm={remove}
          onCancel={() => setAsking(null)}
        >
          You are deleting this group <strong>{group!.name}</strong>. This action cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
