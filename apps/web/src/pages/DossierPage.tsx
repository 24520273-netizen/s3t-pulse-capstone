import { useId } from "react";
import { Link, useParams } from "react-router-dom";
import { DossierDetails } from "../components/DossierDetails";
import { AppealForm } from "../components/AppealForm";
import { AppealFormProvider } from "../context/AppealFormProvider";
import type { AppealSubmitter } from "../context/AppealFormContext";
import { useDossier } from "../hooks/useDossier";
export function DossierPage({ onSubmitAppeal }: { onSubmitAppeal?: AppealSubmitter } = {}) {
  const { id = "" } = useParams();
  const { status, dossier, error, retry } = useDossier(id);
  const evidenceHeadingId = useId();
  const evidenceReferences = [...new Set(dossier?.evidence ?? [])];
  return (
    <main className="container">
      <h1>Dossier</h1>
      <p className="dossier-notice">Fictional demonstration data. No real-world allegations or official case findings are represented.</p>
      <nav aria-label="Demo dossiers" className="dossier-links">
        <Link to="/dossier/himass">Himass demo dossier</Link>
        <Link to="/dossier/tanvuu">TanVuu demo dossier</Link>
      </nav>
      {status === "loading" && <p role="status">Loading dossier...</p>}
      {status === "error" && <section aria-label="Dossier loading error">
        <p role="alert">{error}</p><button type="button" onClick={retry}>Retry</button>
      </section>}
      {status === "not-found" && <section><h2>Dossier not found</h2>
        <p>The requested demonstration dossier does not exist.</p><Link to="/evidence">Return to Evidence Feed</Link>
      </section>}
      {status === "success" && dossier && <>
        <h2>{dossier.playerName}</h2><p>Review status: {dossier.status}</p>
        <DossierDetails dossier={dossier} />
        <section aria-labelledby={evidenceHeadingId}>
          <h2 id={evidenceHeadingId}>Evidence references</h2>
          {evidenceReferences.length ? <ul className="dossier-evidence-list">
            {evidenceReferences.map(reference => <li key={reference}>{reference}</li>)}
          </ul> : <p>No evidence references available.</p>}
        </section>
        {onSubmitAppeal && <AppealFormProvider dossierId={dossier.id} onSubmit={onSubmitAppeal}>
          <AppealForm playerName={dossier.playerName} />
        </AppealFormProvider>}
      </>}
    </main>
  );
}
