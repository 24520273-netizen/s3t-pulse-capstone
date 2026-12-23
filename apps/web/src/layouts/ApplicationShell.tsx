import { NavLink, Outlet } from "react-router-dom";
import { ThemeToggle } from "../components/ThemeToggle";
import styles from "./ApplicationShell.module.css";

export function ApplicationShell() {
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

      <Outlet />
    </div>
  );
}
