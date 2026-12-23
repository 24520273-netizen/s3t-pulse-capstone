import type { Match } from "@s3t-pulse/football";

export function MatchHistory({
  matches
}: {
  matches: readonly Match[];
}) {
  const ordered = [...matches].sort(
    (a, b) =>
      Date.parse(b.playedAt) - Date.parse(a.playedAt)
  );

  const labels = {
    win: "Win",
    draw: "Draw",
    loss: "Loss"
  };

  return (
    <section className="panel">
      <h2>Match history</h2>

      {ordered.length === 0 ? (
        <p>No matches available.</p>
      ) : (
        <table aria-label="Match history">
          <thead>
            <tr>
              <th scope="col">Match</th>
              <th scope="col">Date (UTC)</th>
              <th scope="col">Result</th>
            </tr>
          </thead>

          <tbody>
            {ordered.map(match => (
              <tr key={match.id}>
                <td>{match.id.toUpperCase()}</td>

                <td>
                  <time dateTime={match.playedAt}>
                    {new Date(match.playedAt)
                      .toISOString().slice(0, 10)}
                  </time>
                </td>

                <td>
                  <span className={`status ${match.result ?? ""}`}>
                    {match.result
                      ? labels[match.result]
                      : match.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
