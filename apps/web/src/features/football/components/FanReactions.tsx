import type { Reaction } from "@s3t-pulse/football";

export function FanReactions({
  reactions
}: {
  reactions: readonly Reaction[];
}) {
  return (
    <section
      className="panel"
      aria-labelledby="reactions-heading"
    >
      <h2 id="reactions-heading">Fan reaction stories</h2>

      <div aria-live="polite">
        {reactions.length === 0 ? (
          <p>No fan reactions yet.</p>
        ) : (
          <ul className="reaction-list">
            {reactions.map(reaction => (
              <li key={reaction.id}>
                <article className="reaction">
                  <h3>{reaction.author}</h3>

                  <p className="reaction-meta">
                    Match {reaction.matchId.toUpperCase()}
                  </p>

                  <p>{reaction.message}</p>

                  <time dateTime={reaction.createdAt}>
                    {new Date(reaction.createdAt)
                      .toISOString().slice(0, 10)}
                  </time>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
