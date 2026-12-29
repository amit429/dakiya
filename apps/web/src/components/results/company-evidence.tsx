import type { ResearchResult } from '@dakiya/engine/types';

/** How the email habit was learned, and where each address came from. */
export function CompanyEvidence({ result }: { result: ResearchResult }) {
  const { habit, addresses, sources, stats, company } = result;
  const personal = addresses.filter((a) => a.kind === 'personal');
  const maxVotes = Math.max(1, ...habit.ranked.map((r) => r.votes));
  const readSources = sources.filter((s) => s.emails > 0).slice(0, 12);

  return (
    <div className="flex flex-col gap-12">
      <div>
        <p className="m-0 mb-2 text-muted">
          {company.name}, researched from {stats.pagesRead} public{' '}
          {stats.pagesRead === 1 ? 'page' : 'pages'}
        </p>
        <h2 className="m-0 text-[clamp(28px,4vw,48px)] leading-[1.05] font-bold tracking-[-0.045em]">
          {habit.best ? (
            <>
              {company.name} writes emails as{' '}
              <mark className="bg-sun px-1.5 break-all">{habit.best.example}</mark>
            </>
          ) : (
            <>No published addresses yet, so we used the most common formats.</>
          )}
        </h2>
      </div>

      {habit.ranked.length > 0 && (
        <section className="flex flex-col gap-4">
          <h3 className="m-0 text-xl font-bold tracking-[-0.03em]">Formats we saw</h3>
          <div className="flex flex-col gap-3">
            {habit.ranked.slice(0, 5).map((r, i) => (
              <div
                key={r.id}
                className="grid grid-cols-[120px_1fr_auto] items-center gap-4 font-mono text-sm sm:grid-cols-[160px_1fr_auto]"
              >
                <span className="truncate">{r.id}</span>
                <div className="h-3 bg-mist">
                  <div
                    className={i === 0 ? 'grow h-3 bg-ink' : 'grow h-3 bg-ash'}
                    style={{ width: `${(r.votes / maxVotes) * 100}%` }}
                  />
                </div>
                <span className="text-slate">
                  {r.votes} {r.votes === 1 ? 'address' : 'addresses'}
                </span>
              </div>
            ))}
          </div>
          <p className="m-0 text-sm text-muted">
            Shared inboxes such as info@ and press@ are left out.
            {habit.hintAgrees && ' A public page describing the format agrees.'}
          </p>
        </section>
      )}

      {personal.length > 0 && (
        <section className="flex flex-col gap-4">
          <h3 className="m-0 text-xl font-bold tracking-[-0.03em]">Where the proof comes from</h3>
          <div className="overflow-x-auto rounded-lg border border-ink">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-ink bg-mist font-mono text-[13px] text-slate">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Source
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Address found
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Owner
                  </th>
                </tr>
              </thead>
              <tbody>
                {personal.slice(0, 15).map((a) => (
                  <tr key={a.email + a.sourceUrl} className="border-b border-line last:border-0">
                    <th scope="row" className="max-w-[260px] truncate px-4 py-3 font-normal">
                      <a
                        href={a.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-ink hover:text-moss"
                      >
                        {a.sourceTitle || a.sourceUrl}
                      </a>
                    </th>
                    <td className="px-4 py-3 font-mono break-all">{a.email}</td>
                    <td className="px-4 py-3 text-slate">{a.name ?? 'unknown'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {readSources.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="m-0 text-xl font-bold tracking-[-0.03em]">Pages with addresses</h3>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
            {readSources.map((s) => (
              <li key={s.url} className="flex gap-3">
                <span className="w-6 flex-none font-mono text-stone">{s.emails}</span>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-ink hover:text-moss"
                >
                  {s.title || s.url}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
