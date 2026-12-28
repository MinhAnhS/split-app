import { Icon } from '../components/Icon';
import { useData, useStatus } from '../data';
import { formatDay } from '../lib/dates';
import { navigate } from '../navigation';

export function Home() {
  const groups = [...useData().groups].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const loading = useStatus() === 'loading' && !groups.length;
  return (
    <main className="screen home">
      <h1 className="content home__title">Split.</h1>
      <div className="content home__list">
        {loading && <p className="message">Loading your groups…</p>}
        {groups.map((group) => (
          <button key={group.id} type="button" className="group-card" onClick={() => navigate(`/g/${group.id}`)}>
            <span className="group-card__text">
              <span className="group-card__name truncate">{group.name}</span>
              <span className="group-card__date">Last update: {formatDay(group.updatedAt)}</span>
            </span>
            <Icon name="chevron-20" turn="right" />
          </button>
        ))}
        <button type="button" className="new-group" onClick={() => navigate('/new')}>
          Create new group
          <Icon name="plus-20" />
        </button>
      </div>
    </main>
  );
}
