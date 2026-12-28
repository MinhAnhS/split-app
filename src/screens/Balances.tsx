import { Header } from '../components/Header';
import { Tree } from '../components/Tree';
import { computeBalances, peopleWithExpenses } from '../lib/balances';
import { formatMoney } from '../lib/money';
import type { Expense, Group } from '../lib/types';
import { goBack } from '../navigation';

export function Balances({ group, expenses }: { group: Group; expenses: Expense[] }) {
  const currencies = computeBalances(expenses);
  const involved = peopleWithExpenses(expenses);
  const nameOf = (id: string) => group.people.find((p) => p.id === id)?.name ?? '';

  return (
    <div className="screen">
      <Header onBack={() => goBack(`/g/${group.id}`)} title="Individual balances" details={[group.name]} />
      <main className="content balances">
        {!currencies.length && <p className="message">No expenses yet, so nobody owes anything.</p>}
        {currencies.length > 0 &&
          group.people.map((person) => {
            const spent = currencies
              .filter((c) => c.spent[person.id])
              .map((c) => formatMoney(c.spent[person.id]!, c.currency));
            const open = currencies.filter((c) => c.net[person.id]);
            return (
              <section key={person.id} className="balance">
                <h2 className="balance__title">
                  <strong>{person.name}</strong>{' '}
                  <span className="balance__spent">spent {spent.join(' + ') || formatMoney(0, currencies[0]!.currency)} in total</span>
                </h2>
                {!open.length && (
                  <div className="balance__currency">
                    <p className="balance__spent">{involved.has(person.id) ? 'All settled' : 'No expense'}</p>
                  </div>
                )}
                {open.map(({ currency, net, debts }) => {
                  const getsBack = net[person.id]! > 0;
                  const tone = getsBack ? 'positive' : 'negative';
                  const own = debts.filter((d) => d.from === person.id || d.to === person.id);
                  return (
                    <div key={currency} className="balance__currency">
                      <p>
                        {getsBack ? 'Gets back ' : 'Owes '}
                        <span className={tone}>{formatMoney(Math.abs(net[person.id]!), currency)}</span>
                      </p>
                      <Tree
                        rows={own.map((debt) => ({
                          key: debt.from + debt.to,
                          content: (
                            <>
                              <span className={`truncate ${getsBack ? 'bold' : ''}`}>{nameOf(debt.from)}</span>
                              <span> owes </span>
                              <span className={tone}>{formatMoney(debt.amount, currency)}</span>
                              <span> to </span>
                              <span className={`truncate ${getsBack ? '' : 'bold'}`}>{nameOf(debt.to)}</span>
                            </>
                          ),
                        }))}
                      />
                    </div>
                  );
                })}
              </section>
            );
          })}
      </main>
    </div>
  );
}
