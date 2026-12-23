// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { Link, MemoryRouter } from "react-router-dom";
import { AppProvider } from "../src/context/AppProvider";
import { CapstoneRoutes } from "../src/CapstoneRoutes";
import {
  DossierApiError,
  fetchDossier
} from "../src/services/dossiers";
import type { Dossier } from "../src/domain/dossier";

vi.mock("../src/services/dossiers", async importOriginal => {
  const actual =
    await importOriginal<typeof import("../src/services/dossiers")>();

  return {
    ...actual,
    fetchDossier: vi.fn()
  };
});

const load = vi.mocked(fetchDossier);

const demo: Dossier = {
  id: "demo-1",
  playerName: "Demo Player",
  caseId: "DEMO-001",
  category: "Academic demonstration",
  reviewStage: "Pending review",
  status: "Open",
  summary: "Fictional demonstration dossier.",
  evidence: ["Demo evidence reference"]
};

function renderDossier(path = "/dossier/demo-1") {
  render(
    <AppProvider>
      <MemoryRouter initialEntries={[path]}>
        <Link to="/dossier/demo-2">Open second dossier</Link>
        <CapstoneRoutes evidence={<h1>Evidence Feed</h1>} />
      </MemoryRouter>
    </AppProvider>
  );
}

beforeEach(() => {
  load.mockReset();
  load.mockImplementation(() => new Promise<Dossier>(() => {}));
});

afterEach(cleanup);

describe("Dossier route interface", () => {
  it("announces loading while waiting for the dossier", () => {
    renderDossier();

    expect(screen.getByRole("status"))
      .toHaveTextContent("Loading dossier");
  });

  it("displays dossier details and identifies fictional data", async () => {
    load.mockResolvedValue(demo);

    renderDossier();

    expect(await screen.findByRole("heading", {
      name: "Demo Player"
    })).toBeVisible();

    expect(screen.getByText("DEMO-001")).toBeVisible();
    expect(screen.getByText("Pending review")).toBeVisible();
    expect(screen.getByText("Demo evidence reference")).toBeVisible();

    expect(screen.getByText(
      "Fictional demonstration data.",
      { exact: false }
    )).toBeVisible();

    expect(load).toHaveBeenCalledWith(
      "demo-1",
      expect.any(AbortSignal)
    );
  });

  it("shows a missing dossier message for HTTP 404", async () => {
    load.mockRejectedValue(new DossierApiError(404));

    renderDossier();

    expect(await screen.findByRole("heading", {
      name: "Dossier not found"
    })).toBeVisible();

    expect(screen.queryByText("DEMO-001")).not.toBeInTheDocument();
  });

  it("allows retry after a failed request", async () => {
    const user = userEvent.setup();

    load
      .mockRejectedValueOnce(new DossierApiError(503))
      .mockResolvedValueOnce(demo);

    renderDossier();

    expect(await screen.findByRole("alert"))
      .toHaveTextContent("Unable to load dossier.");

    await user.click(screen.getByRole("button", {
      name: "Retry"
    }));

    expect(await screen.findByRole("heading", {
      name: "Demo Player"
    })).toBeVisible();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("loads the new dossier when the route identifier changes", async () => {
    const user = userEvent.setup();

    load
      .mockResolvedValueOnce(demo)
      .mockResolvedValueOnce({
        ...demo,
        id: "demo-2",
        playerName: "Second Demo Player",
        caseId: "DEMO-002"
      });

    renderDossier();

    await screen.findByRole("heading", {
      name: "Demo Player"
    });

    await user.click(screen.getByRole("link", {
      name: "Open second dossier"
    }));

    expect(await screen.findByRole("heading", {
      name: "Second Demo Player"
    })).toBeVisible();

    expect(screen.queryByText("DEMO-001")).not.toBeInTheDocument();
    expect(screen.getByText("DEMO-002")).toBeVisible();

    expect(load).toHaveBeenLastCalledWith(
      "demo-2",
      expect.any(AbortSignal)
    );
  });
});
