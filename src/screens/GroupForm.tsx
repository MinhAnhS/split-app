import { useState } from 'react';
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

/** The same text for the same people, whether an empty payment info is '' or missing. */
const textOf = (people: Person[]) => JSON.stringify(people.map((p) => [p.id, p.name, p.payment ?? '']));

function hasSameName(people: Person[]) {
  const names = people.map((p) => tidy(p.name).toLowerCase()).filter(Boolean);
  return new Set(names).size < names.length;
}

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
  /** The person added last, who gets the cursor. */
  const [added, setAdded] = useState('');
  /** The person whose name or payment info is being typed right now. */
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState<'leave' | 'logs' | 'delete' | 'conflict' | null>(null);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);

  const locked = peopleWithExpenses(expenses);
  const isNew = (person: Person) => !base?.people.some((p) => p.id === person.id);
  const isEmpty = (person: Person) => isNew(person) && !tidy(person.name) && !tidy(person.payment ?? '');
  /** Added rows that are still empty do not count and are not saved. */
  const everyone = people.filter((p) => !isEmpty(p));
  const dirty = name !== (base?.name ?? '') || textOf(everyone) !== textOf(base?.people ?? []);

  const canSave =
    tidy(name) !== '' && everyone.length >= 2 && everyone.every((p) => tidy(p.name)) && !hasSameName(everyone);
  // These wait until a row is finished, because "An" may still become "Anna".
  const finished = everyone.filter((p) => p.id !== editing);
  const sameName = hasSameName(finished);
  const noName = finished.some((p) => !tidy(p.name));

  const edit = (id: string, change: Partial<Person>) =>
    setPeople(people.map((p) => (p.id === id ? { ...p, ...change } : p)));

  /** Adds an empty row, or goes to the one that is already there. */
  function addPerson() {
    const empty = people.find(isEmpty);
    if (empty) return document.getElementById(`name-${empty.id}`)?.focus();
    const person = { id: newId(), name: '' };
    setPeople([...people, person]);
    setAdded(person.id);
  }

  /** Starts again from what is saved now. */
  function reset() {
    setBase(group);
    setFailed('');
    setName(group?.name ?? '');
    setPeople(group?.people ?? []);
    setEditing(null);
    setAsking(null);
  }

  // Someone else changed this group while nothing was being edited: show their version.
  if (group && group.version !== base?.version && !dirty && !busy) reset();

  /** `basedOn` is the version these changes replace. */
  async function save(basedOn = base?.version ?? 0, then = () => goBack(parent)) {
    if (busy) return;
    setAsking(null);
    setFailed('');
    if (!canSave) return;
    setBusy(true);
    const now = new Date().toISOString();
    const next: Group = {
      id,
      createdAt: group?.createdAt ?? now,
      updatedAt: now,
      version: basedOn,
      name: tidy(name),
      people: everyone.map((p) => {
        const payment = tidy(p.payment ?? '');
        return { id: p.id, name: tidy(p.name), ...(payment && { payment }) };
      }),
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
    if (group) then();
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
  const openLogs = () => navigate(`${parent}/logs`);
  /** Where the question about unsaved changes leads to. */
  const goOn = asking === 'logs' ? openLogs : () => goBack(parent);
  const leaving = asking === 'leave' || asking === 'logs';
  useLeaveGuard(dirty || busy, () => {
    if (!busy) setAsking('leave');
  });

  return (
    <div className="screen">
      <Header
        onBack={leave}
        title={group ? 'Group settings' : 'New group'}
        details={group ? [group.name] : []}
        changed={dirty}
        changeActions={
          <SaveActions discardLabel="Discard" busy={busy} hideSave={!canSave} onDiscard={reset} onSave={() => save()} />
        }
      />
      <main className="content group-form">
        <div className="field group-form__name">
          <label className="field__label" htmlFor="group-name">
            Group name
          </label>
          <div className="box">
            <input
              id="group-name"
              value={name}
              maxLength={60}
              autoComplete="off"
              placeholder="group name"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </div>

        <section className="people">
          <div className="people__head">
            <h2>People in this group</h2>
            <span>{countPeople(everyone.length)}</span>
          </div>
          <ul className="people__list">
            {people.map((person) => (
              <li
                key={person.id}
                className="person-row"
                onFocus={() => setEditing(person.id)}
                onBlur={() => setEditing(null)}
                onKeyDown={(e) => {
                  // Enter on the last new person goes on to the next one.
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return;
                  if (person === people.at(-1) && isNew(person) && tidy(person.name)) addPerson();
                  else e.target.blur();
                }}
              >
                <label className="person-row__name">
                  <Icon name="user-14" />
                  <input
                    id={`name-${person.id}`}
                    autoFocus={person.id === added}
                    aria-label="Name"
                    placeholder="name"
                    value={person.name}
                    maxLength={40}
                    autoComplete="off"
                    onChange={(e) => edit(person.id, { name: e.target.value })}
                  />
                </label>
                <label className="person-row__payment">
                  <Icon name="payment-14" />
                  <input
                    aria-label={`Payment info of ${tidy(person.name) || 'this person'} (optional)`}
                    placeholder="payment info (optional)"
                    value={person.payment ?? ''}
                    maxLength={60}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(e) => edit(person.id, { payment: e.target.value })}
                  />
                </label>
                {!locked.has(person.id) && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${tidy(person.name) || 'this person'}`}
                    onClick={() => setPeople(people.filter((p) => p.id !== person.id))}
                  >
                    <Icon name="trash-20" />
                  </button>
                )}
              </li>
            ))}
            <li>
              <button type="button" className="person-row person-row--add" onClick={addPerson}>
                Add more
                <Icon name="plus-20" />
              </button>
            </li>
          </ul>
          {everyone.length < 2 && <p className="group-form__note people__message">*A group needs at least two people</p>}
          {noName && <p className="group-form__note people__message">*Everyone needs a name</p>}
          {sameName && (
            <p className="field__error people__message">
              Two people have the same name. Make them different so you can tell them apart.
            </p>
          )}
        </section>

        {group && <p className="group-form__note">*Only people without expenses can be removed</p>}
        {failed && (
          <p className="field__error" role="alert">
            {failed}
          </p>
        )}
        {group && (
          <div className="group-form__end">
            <button
              type="button"
              className="pill pill--outline"
              disabled={busy}
              onClick={() => (dirty ? setAsking('logs') : openLogs())}
            >
              <Icon name="logs-24" />
              Group logs
            </button>
            <button type="button" className="pill pill--danger" onClick={() => setAsking('delete')}>
              Delete group
            </button>
          </div>
        )}
      </main>

      {leaving && !canSave && (
        <ConfirmDialog
          title={group ? 'Discard changes?' : 'Discard group?'}
          tone="neutral"
          confirmLabel={group ? 'Discard changes' : 'Discard group'}
          cancelLabel="Go back"
          onConfirm={goOn}
          onCancel={() => setAsking(null)}
        >
          {group
            ? 'Some details are missing or need fixing, so your changes can’t be saved. If you leave now, they will be lost.'
            : 'This group is not complete yet, so it can’t be saved. If you leave now, what you filled in will be lost.'}
        </ConfirmDialog>
      )}
      {leaving && canSave && (
        <ConfirmDialog
          title={group ? 'Save changes?' : 'Save group?'}
          tone="primary"
          confirmLabel={group ? 'Save changes' : 'Save new group'}
          cancelLabel={group ? 'Discard changes' : 'Discard group'}
          onConfirm={() => save(undefined, goOn)}
          onCancel={goOn}
          onDismiss={() => setAsking(null)}
        >
          {group ? 'You have made changes to this group. Save it?' : 'Do you want to save this new group?'}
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
