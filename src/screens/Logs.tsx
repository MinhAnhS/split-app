import { Header } from '../components/Header';
import { useLogs } from '../data';
import { formatShort } from '../lib/dates';
import { logText } from '../lib/logs';
import type { Expense, Group } from '../lib/types';
import { goBack } from '../navigation';

/** Everything that changed in a group, or in one of its expenses. Newest first. */
export function Logs({ group, expense }: { group: Group; expense?: Expense }) {
  const all = useLogs(group.id);
  const logs = expense ? all?.filter((entry) => entry.expense?.id === expense.id) : all;
  // Groups and expenses from before there were logs have no "created" at the end.
  const oldest = logs?.at(-1);
  const complete = !oldest?.before && oldest?.expense?.id === expense?.id;
  const payer = group.people.find((p) => p.id === expense?.paidBy)?.name ?? '';

  return (
    <div className="screen">
      <Header
        onBack={() => goBack(expense ? `/g/${group.id}/e/${expense.id}` : `/g/${group.id}/settings`)}
        title="Logs"
        details={expense ? [expense.title, payer] : [group.name]}
      />
      <main className="content">
        {logs === undefined && <p className="message">Loading…</p>}
        {logs === null && <p className="message">The logs need a connection. They appear here once you are back online.</p>}
        {logs?.length === 0 && <p className="message">Nothing recorded yet. New changes will appear here.</p>}
        {logs && logs.length > 0 && (
          <ul className="logs">
            {logs.map((entry) => {
              const [day, time] = formatShort(entry.at);
              return (
                <li key={entry.id} className="log">
                  <div className="log__date">
                    <span>{day}</span>
                    <span className="bold">{time}</span>
                  </div>
                  <p className="log__text">{logText(entry, !expense)}</p>
                </li>
              );
            })}
          </ul>
        )}
        {oldest && !complete && <p className="logs__note">*Older changes were not recorded</p>}
      </main>
    </div>
  );
}
