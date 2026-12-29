import { useId, useState } from 'react';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';
import { Tree } from '../components/Tree';
import { computeBalances, peopleWithExpenses, type CurrencyBalances } from '../lib/balances';
import { formatMoney } from '../lib/money';
import type { Expense, Group, Person } from '../lib/types';
import { goBack } from '../navigation';

export function Balances({ group, expenses }: { group: Group; expenses: Expense[] }) {
  const currencies = computeBalances(expenses);
  const involved = peopleWithExpenses(expenses);
  const find = (id: string) => group.people.find((p) => p.id === id);

  return (
    <div className="screen">
      <Header onBack={() => goBack(`/g/${group.id}`)} title="Individual balances" details={[group.name]} />
      <main className="content balances">
        {!currencies.length && <p className="message">No expenses yet, so nobody owes anything.</p>}
        {currencies.length > 0 &&
          group.people.map((person) => (
            <Balance
              key={person.id}
              person={person}
              currencies={currencies}
              settledText={involved.has(person.id) ? 'all settled' : 'no expense'}
              find={find}
            />
          ))}
      </main>
    </div>
  );
}

interface BalanceProps {
  person: Person;
  currencies: CurrencyBalances[];
  /** Shown when nothing is owed either way. */
  settledText: string;
  find: (id: string) => Person | undefined;
}

/** When a line is too long, the longer name is cut. A short name stays whole, so "Vic" never becomes "V…". */
const canShrink = (name: string, other: string) => (name.length >= other.length || name.length > 12 ? 1 : 0);

/** One person: what they owe or get back, and, when opened, with whom, what they paid and their own share. */
function Balance({ person, currencies, settledText, find }: BalanceProps) {
  const [open, setOpen] = useState(false);
  const panel = useId();

  /** Currencies are never added together: "42,54 € + 10,00 $". */
  const amounts = (list: CurrencyBalances[], of: 'net' | 'spent' | 'paid') =>
    list.map((c) => formatMoney(Math.abs(c[of][person.id]!), c.currency)).join(' + ');
  const getsBack = currencies.filter((c) => (c.net[person.id] ?? 0) > 0);
  const owes = currencies.filter((c) => (c.net[person.id] ?? 0) < 0);
  const total = (of: 'spent' | 'paid') =>
    amounts(currencies.filter((c) => c[of][person.id]), of) || formatMoney(0, currencies[0]!.currency);

  const debts = currencies.flatMap(({ currency, debts }) =>
    debts.filter((d) => d.from === person.id || d.to === person.id).map((debt) => ({ ...debt, currency })),
  );

  return (
    <section className={`balance ${open ? 'balance--open' : ''}`}>
      <h2>
        <button type="button" className="balance__head" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
          <span className="balance__title">
            <strong>{person.name}</strong>
            {getsBack.length > 0 && (
              <>
                {' gets back '}
                <span className="positive">{amounts(getsBack, 'net')}</span>
              </>
            )}
            {getsBack.length > 0 && owes.length > 0 && ','}
            {owes.length > 0 && (
              <>
                {' owes '}
                <span className="negative">{amounts(owes, 'net')}</span>
              </>
            )}
            {!getsBack.length && !owes.length && ` ${settledText}`}
          </span>
          <Icon name="chevron-20" turn="down" />
        </button>
      </h2>
      <div id={panel} className="balance__panel" inert={!open}>
        <div className="balance__details">
          {debts.length > 0 && (
            <Tree
              rows={debts.map((debt) => {
                const receives = debt.to === person.id;
                const from = find(debt.from)?.name ?? '';
                const to = find(debt.to)?.name ?? '';
                const payment = receives ? undefined : find(debt.to)?.payment;
                return {
                  key: debt.currency + debt.from + debt.to,
                  content: (
                    <span className="debt">
                      <span className="debt__line">
                        <span className={`truncate ${receives ? 'bold' : ''}`} style={{ flexShrink: canShrink(from, to) }}>
                          {from}
                        </span>
                        <span> owes </span>
                        <span className={receives ? 'positive' : 'negative'}>{formatMoney(debt.amount, debt.currency)}</span>
                        <span> to </span>
                        <span className={`truncate ${receives ? '' : 'bold'}`} style={{ flexShrink: canShrink(to, from) }}>
                          {to}
                        </span>
                      </span>
                      {payment && <span className="debt__payment">({payment})</span>}
                    </span>
                  ),
                };
              })}
            />
          )}
          <div className="balance__sums">
            <p>Amount paid: {total('paid')}</p>
            <p>Personal share: {total('spent')}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
