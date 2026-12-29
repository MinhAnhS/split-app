import { useEffect } from 'react';
import { useGroup, useStatus } from './data';
import { navigate, usePath } from './navigation';
import { Balances } from './screens/Balances';
import { ExpenseScreen } from './screens/ExpenseScreen';
import { Changelog } from './screens/Changelog';
import { CreateGroup, GroupSettings } from './screens/GroupForm';
import { GroupPage } from './screens/GroupPage';
import { Home } from './screens/Home';
import { Logs } from './screens/Logs';

/**
 * /                    Home
 * /changelog           What changed in each version
 * /new                 Create group
 * /g/:group            Group page
 * /g/:group/settings   Group settings
 * /g/:group/logs       Everything that changed in the group
 * /g/:group/balances   Individual balances
 * /g/:group/new        New expense
 * /g/:group/e/:expense Expense
 * /g/:group/e/:expense/logs  Everything that changed in the expense
 */
export function App() {
  const status = useStatus();
  return (
    <>
      <Screen />
      {status === 'offline' && (
        <p className="connection" role="status">
          No connection. You can look, but not make changes.
        </p>
      )}
    </>
  );
}

function Screen() {
  const [, first, groupId, page, expenseId, part] = usePath().split('/');
  if (first === 'new') return <CreateGroup />;
  if (first === 'changelog') return <Changelog />;
  if (first === 'g' && groupId) {
    return <GroupRoute key={groupId} groupId={groupId} page={page} expenseId={expenseId} part={part} />;
  }
  return <Home />;
}

function GroupRoute(props: { groupId: string; page?: string; expenseId?: string; part?: string }) {
  const found = useGroup(props.groupId);
  const loading = useStatus() === 'loading';
  const expense = found?.expenses.find((e) => e.id === props.expenseId);
  // Opened something that has been deleted: go up one level.
  const missing = !found ? '/' : props.page === 'e' && !expense ? `/g/${props.groupId}` : null;
  useEffect(() => {
    if (missing && !loading) navigate(missing, { replace: true });
  }, [missing, loading]);
  if (!found || missing) return loading ? <p className="message">Loading…</p> : null;

  switch (props.page) {
    case 'settings':
      return <GroupSettings {...found} />;
    case 'logs':
      return <Logs group={found.group} />;
    case 'balances':
      return <Balances {...found} />;
    case 'new':
      return <ExpenseScreen {...found} />;
    case 'e':
      if (props.part === 'logs') return <Logs group={found.group} expense={expense} />;
      return <ExpenseScreen key={expense!.id} {...found} expense={expense} />;
    default:
      return <GroupPage {...found} />;
  }
}
