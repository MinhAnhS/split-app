import { RELEASES } from '../changelog';
import { Header } from '../components/Header';
import { formatDate } from '../lib/dates';
import { goBack } from '../navigation';

export function Changelog() {
  return (
    <div className="screen">
      <Header onBack={() => goBack('/')} title="Changelog" />
      <main className="content">
        <div className="changelog">
          {[...RELEASES].reverse().map(({ version, date, summary, changes }) => (
            <section key={version} className="release">
              <h2 className="release__head">
                <strong>v{version}</strong>
                <span className="release__line" />
                <span>{formatDate(date)}</span>
              </h2>
              <div className="release__text">
                <p>{summary}</p>
                <ul>
                  {changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
