import type { ReactNode } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useParams
} from "react-router-dom";
import { ApplicationShell } from "./layouts/ApplicationShell";

function PendingPage({ title }: { title: string }) {
  return (
    <main>
      <h1>{title}</h1>
      <p>This module is pending integration.</p>
    </main>
  );
}

function DossierRoute() {
  const { id } = useParams();

  return (
    <main>
      <h1>Dossier</h1>
      <p>Dossier identifier: {id}</p>
      <p>Dossier integration is pending.</p>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main>
      <h1>Page not found</h1>
      <Link to="/evidence">Return to Evidence Feed</Link>
    </main>
  );
}

export function CapstoneRoutes({
  evidence
}: {
  evidence: ReactNode;
}) {
  return (
    <Routes>
      <Route element={<ApplicationShell />}>
        <Route index element={<Navigate to="/evidence" replace />} />
        <Route path="evidence" element={evidence} />
        <Route path="dossier/:id" element={<DossierRoute />} />
        <Route path="reels" element={<PendingPage title="Video Reels" />} />
        <Route path="football" element={<PendingPage title="Man Dan FC" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
