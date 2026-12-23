// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { AppealFormProvider } from "../src/context/AppealFormProvider";
import { AppealForm } from "../src/components/AppealForm";
import type { AppealSubmitter } from "../src/context/AppealFormContext";
afterEach(cleanup);
function setup(fail = false) {
  const onSubmit = vi.fn<AppealSubmitter>();
  if (fail) onSubmit.mockRejectedValue(new Error("private diagnostic"));
  else onSubmit.mockResolvedValue({ id: "demo-appeal", status: "submitted" });
  render(<AppealFormProvider dossierId="himass" onSubmit={onSubmit}><AppealForm playerName="Demo Player" /></AppealFormProvider>);
  return { user: userEvent.setup(), onSubmit };
}
async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText("Appeal reason"), "procedural");
  await user.type(screen.getByLabelText("Description"), "Academic demonstration request for a fictional case review.");
  await user.click(screen.getByRole("checkbox", { name: /academic demonstration/ }));
}
describe("Appeal form interface", () => {
  it("labels its controls and initially disables submission", () => {
    setup();
    expect(screen.getByLabelText("Appeal reason")).toBeVisible();
    expect(screen.getByLabelText("Description")).toBeVisible();
    expect(screen.getByRole("button", { name: "Submit appeal" })).toBeDisabled();
  });
  it("submits validated values and announces a receipt", async () => {
    const { user, onSubmit } = setup(); await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit appeal" }));
    expect(await screen.findByText(/Appeal submitted\. Reference:/)).toBeVisible();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Submit appeal" })).toBeDisabled();
  });
  it("shows a safe failure and lets the user retry", async () => {
    const { user, onSubmit } = setup(true); await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit appeal" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to submit appeal");
    expect(screen.queryByText("private diagnostic")).not.toBeInTheDocument();
    onSubmit.mockResolvedValue({ id: "demo-retry", status: "submitted" });
    await user.click(screen.getByRole("button", { name: "Submit appeal" }));
    expect(await screen.findByText(/demo-retry/)).toBeVisible();
    expect(onSubmit.mock.calls[0][0].clientRequestId).toBe(onSubmit.mock.calls[1][0].clientRequestId);
  });
});
