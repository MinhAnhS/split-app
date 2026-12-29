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
  /** Text in the "Add more" row, or null while that row is just a button. */
  const [adding, setAdding] = useState<string | null>(null);
  /** The person whose name is being typed right now. */
  const [renaming, setRenaming] = useState<string | null>(null);
  const [asking, setAsking] = useState<'leave' | 'logs' | 'delete' | 'conflict' | null>(null);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);

  const locked = peopleWithExpenses(expenses);
  const everyone = adding !== null && tidy(adding) ? [...people, { id: newId(), name: adding }] : people;
  const dirty =
    name !== (base?.name ?? '') || JSON.stringify(everyone) !== JSON.stringify(base?.people ?? []);

  const canSave =
    tidy(name) !== '' && everyone.length >= 2 && everyone.every((p) => tidy(p.name)) && !hasSameName(everyone);
  // Waits until a name is finished, because "An" may still become "Anna".
  const sameName = hasSameName(people.filter((p) => p.id !== renaming));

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
    setRenaming(null);
    setAsking(null);
  }

  // Someone else changed this group while nothing was being edited: show their version.
  if (group && group.version !== base?.version && !dirty && !busy) reset();

  /** `basedOn` is the version these changes replace. */
  async function save(basedOn = base?.version ?? 0, then = () => goBack(parent)) {
    if (busy) return;
    setAsking(null);
    setFailed('');
    commitAdding(false);
    if (!canSave) return;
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
              <li key={person.id} className="person-row">
                <input
                  aria-label="Name"
                  placeholder="Name"
                  value={person.name}
                  maxLength={40}
                  autoComplete="off"
                  onChange={(e) =>
                    setPeople(people.map((p) => (p.id === person.id ? { ...p, name: e.target.value } : p)))
                  }
                  onFocus={() => setRenaming(person.id)}
                  onBlur={() => setRenaming(null)}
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
          {everyone.length < 2 && <p className="group-form__note people__message">*A group needs at least two people</p>}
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
