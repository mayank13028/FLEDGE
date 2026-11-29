// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "../../components/ui/Toast";
import { api } from "../../lib/api";
import StartupDetailPage from "./StartupDetailPage";

test("interest draft keeps focus and sends the exact text after editing", async () => {
  // jsdom has no layout; make connected dialog controls visible to the focus trap.
  vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(
    function () {
      return this.parentElement;
    },
  );
  vi.spyOn(api, "get").mockResolvedValue({
    data: { id: 7, company_name: "Demo" },
  });
  const post = vi
    .spyOn(api, "post")
    .mockResolvedValue({ data: { status: "pending" } });
  const withdraw = vi
    .spyOn(api, "delete")
    .mockResolvedValue({ data: { withdrawn: true } });
  const user = userEvent.setup();
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={["/startups/7"]}>
          <Routes>
            <Route path="/startups/:id" element={<StartupDetailPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  try {
    const open = async () =>
      user.click(
        (await screen.findAllByRole("button", { name: "Express Interest" }))[0],
      );
    await open();
    const box = screen.getByLabelText("Optional message");
    await user.click(box);
    // Allow an animation frame between keystrokes, as with human typing.
    await user.keyboard("b");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(document.activeElement).toBe(box);
    await user.keyboard("etter terms{Enter}Q31{Backspace}");
    await user.paste(" at 4%  ");
    const message = "better terms\nQ3 at 4%  ";
    expect(box.value).toBe(message);
    expect(screen.getByText(message.length + " / 500")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Send Interest" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/startups/7/interest", { message }),
    );
    await user.click(
      (await screen.findAllByRole("button", { name: "Withdraw" }))[0],
    );
    expect(withdraw).toHaveBeenCalledWith("/startups/7/interest");
    await open();
    const next = screen.getByLabelText("Optional message");
    await waitFor(() => expect(document.activeElement).toBe(next));
    expect(next.value).toBe("");
    await user.paste("x".repeat(510));
    expect(next.value).toHaveLength(500);
    await user.keyboard("{Escape}");
    await open();
    expect(screen.getByLabelText("Optional message").value).toBe("");
  } finally {
    view.unmount();
    vi.restoreAllMocks();
  }
});
