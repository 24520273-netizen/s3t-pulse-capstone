import { useEffect, useState } from "react";
import { detectWebMcpSupport } from "../agent/webmcpCompatibility";
import { createWebMcpTools, registerWebMcpTools } from "../agent/webmcpRegistry";
import type { BrowserAppealDraft } from "../agent/webmcpRegistry";
import { fetchDossier } from "../services/dossiers";
import { fetchReels } from "../services/reels";

export function useWebMcpTools() {
  const [status, setStatus] = useState("unavailable");
  const [draft, setDraft] = useState<BrowserAppealDraft | null>(null);
  useEffect(() => {
    const runtime = detectWebMcpSupport();
    if (!runtime.available) return;
    let mounted = true;
    const registry = registerWebMcpTools(runtime, createWebMcpTools({ fetchDossier, fetchReels,
      confirm: message => typeof window.confirm === "function" && !document.hidden ? window.confirm(message) : false,
      stageDraft: value => { if (mounted) setDraft(value); }
    }));
    registry.ready.then(ready => { if (mounted) setStatus(ready ? "registered" : "unavailable"); })
      .catch(() => { if (mounted) setStatus("error"); });
    return () => { mounted = false; registry.cleanup(); };
  }, []);
  return { status, draft };
}
