import { ReelsPage } from "./pages/ReelsPage";
import type { ReactNode } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import type { AppealSubmitter } from "./context/AppealFormContext";
import { ApplicationShell } from "./layouts/ApplicationShell";
import { DossierPage } from "./pages/DossierPage";
function PendingPage({ title }: { title: string }) {
  return <main className="container"><h1>{title}</h1><p>This module is pending integration.</p></main>;
}
function NotFoundPage() {
  return <main className="container"><h1>Page not found</h1><Link to="/evidence">Return to Evidence Feed</Link></main>;
}
export function CapstoneRoutes({ evidence, submitAppeal }: { evidence: ReactNode; submitAppeal?: AppealSubmitter }) {
  return (
    <Routes>
      <Route element={<ApplicationShell />}>
        <Route index element={<Navigate to="/evidence" replace />} />
        <Route path="evidence" element={evidence} />
        <Route path="dossier/:id" element={<DossierPage onSubmitAppeal={submitAppeal} />} />
        <Route path="reels" element={<ReelsPage />} />
        <Route path="football" element={<PendingPage title="Man Dan FC" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
