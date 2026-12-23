import { useId } from "react";
import type { Dossier } from "../domain/dossier";

export function DossierDetails({
  dossier
}: {
  dossier: Dossier;
}) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>Dossier details</h2>

      <dl className="dossier-details">
        <div>
          <dt>Case identifier</dt>
          <dd>{dossier.caseId}</dd>
        </div>
        <div>
          <dt>Player</dt>
          <dd>{dossier.playerName}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{dossier.category}</dd>
        </div>
        <div>
          <dt>Review stage</dt>
          <dd>{dossier.reviewStage}</dd>
        </div>
      </dl>

      <h3>Case overview</h3>
      <p>{dossier.summary}</p>
    </section>
  );
}
