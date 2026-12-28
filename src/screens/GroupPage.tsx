import { Header } from '../components/Header';
import { Icon } from '../components/Icon';
import { computeBalances } from '../lib/balances';
import { countPeople, formatDayTime, formatShort } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Expense, Group } from '../lib/types';
import { goBack, navigate } from '../navigation';

export function GroupPage({ group, expenses }: { group: Group; expenses: Expense[] }) {
  const base = `/g/${group.id}`;
  const totals = computeBalances(expenses).map(({ currency, total }) => formatMoney(total, currency));
  const nameOf = (id: string) => group.people.find((p) => p.id === id)?.name ?? '';

  return (
    <div className="screen">
      <Header
        onBack={() => goBack('/')}
        title={group.name}
        details={[`Last update: ${formatDayTime(group.updatedAt)}`, countPeople(group.people.length)]}
      >
        <div className="group-bar">
          <div className="group-total">
            <span className="group-total__label">Group total spending</span>
            <span className="group-total__amounts">
              {(totals.length ? totals : [formatMoney(0, 'EUR')]).map((text) => (
                <span key={text}>{text}</span>
              ))}
            </span>
          </div>
          <button type="button" className="round-button" aria-label="Group settings" onClick={() => navigate(`${base}/settings`)}>
            <Icon name="settings-24" />
          </button>
          <button type="button" className="round-button" aria-label="Individual balances" onClick={() => navigate(`${base}/balances`)}>
            <Icon name="receipt-24" />
          </button>
          <button type="button" className="round-button" aria-label="Add expense" onClick={() => navigate(`${base}/new`)}>
            <Icon name="plus-24" />
          </button>
        </div>
      </Header>
      <main className="content expense-list">
        {expenses.map((expense) => {
          const [day, time] = formatShort(expense.date);
          return (
            <button key={expense.id} type="button" className="expense-card" onClick={() => navigate(`${base}/e/${expense.id}`)}>
              <span className="expense-card__date">
                <span>{day}</span>
                <strong>{time}</strong>
              </span>
              <span className="expense-card__text">
                <span className="expense-card__title truncate">{expense.title}</span>
                <span className="expense-card__payer truncate">{nameOf(expense.paidBy)}</span>
              </span>
              <span className="expense-card__amount">{formatMoney(expense.amount, expense.currency)}</span>
            </button>
          );
        })}
        {!expenses.length && <p className="message">No expenses yet. Tap + to add the first one.</p>}
      </main>
    </div>
  );
}
