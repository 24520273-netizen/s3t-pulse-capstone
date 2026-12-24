import { NavLink, Outlet } from "react-router-dom";
import { ThemeToggle } from "../components/ThemeToggle";
import styles from "./ApplicationShell.module.css";
import { useWebMcpTools } from "../hooks/useWebMcpTools";

export function ApplicationShell() {
  const { status, draft } = useWebMcpTools();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <span className={styles.brand}>S3T Pulse</span>

          <nav
            aria-label="Primary"
            className={styles.navigation}
          >
            <NavLink to="/evidence" className={styles.link}>
              Evidence feed
            </NavLink>

            <NavLink to="/dossier/himass" className={styles.link}>
              Dossiers
            </NavLink>

            <NavLink to="/reels" className={styles.link}>
              Reels
            </NavLink>

            <NavLink to="/football" className={styles.link}>
              Football tracker
            </NavLink>
          </nav>

          <ThemeToggle />
        </div>
      </header>

      <aside className="container" aria-label="Browser assistant">
        <p>Browser WebMCP: {status}. {status !== "registered" && "Use the manual application controls."}</p>
        {draft && <section aria-label="Approved local appeal draft">
          <h2>Approved local appeal draft</h2>
          <p>Nothing has been submitted. Review this draft in the authenticated appeal form.</p>
          <p>Dossier: {draft.dossierId} · Reason: {draft.reason}</p>
          <p>{draft.description}</p>
          <p>Evidence reference: {draft.evidenceReference || "None"}</p>
          <NavLink to={`/dossier/${encodeURIComponent(draft.dossierId)}`}>Open appeal form</NavLink>
        </section>}
      </aside>

      <Outlet />
    </div>
  );
}
