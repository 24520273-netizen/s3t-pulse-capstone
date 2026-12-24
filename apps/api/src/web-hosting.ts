import express from "express";
import type { Express } from "express";
import { existsSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

export function installWebRoutes(app: Express, webRoot: string): void {
  const root = resolve(webRoot);
  const indexPath = join(root, "index.html");

  if (!existsSync(indexPath) || !statSync(indexPath).isFile()) {
    throw new Error("Web build is missing: build the web workspace first.");
  }

  // Unknown API requests must never fall through to the React shell.
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use(express.static(root, {
    index: false,
    redirect: false,
    dotfiles: "deny"
  }));

  app.get("/{*splat}", (req, res, next) => {
    let pathname: string;

    try {
      pathname = decodeURIComponent(req.path);
    } catch {
      next();
      return;
    }

    const hiddenPath = pathname.split("/")
      .some(segment => segment.startsWith("."));

    if (
      hiddenPath ||
      pathname === "/assets" ||
      pathname.startsWith("/assets/") ||
      extname(pathname) !== "" ||
      !req.accepts("html")
    ) {
      next();
      return;
    }

    res.set("Cache-Control", "no-store");
    res.sendFile(indexPath, error => {
      if (error) next(error);
    });
  });
}
