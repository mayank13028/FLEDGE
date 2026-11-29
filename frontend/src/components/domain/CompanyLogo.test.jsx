// @vitest-environment jsdom
import { expect, test } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { CompanyLogo } from "./CompanyLogo";

test("logo uses the reserved square and consistently falls back to company initials", () => {
  const view = render(<CompanyLogo name="Neem Weave" />);
  const square = view.getByText("NW");
  const color = square.className;
  view.rerender(
    <CompanyLogo name="Neem Weave" logoUrl="/logos/neemweave.svg" />,
  );
  const image = view.getByRole("img", { name: "Neem Weave logo" });
  expect(image.getAttribute("src")).toBe("/logos/neemweave.svg");
  fireEvent.error(image);
  expect(view.getByText("NW")).toBe(square);
  expect(square.className).toBe(color);
  view.unmount();
});
import { vi } from "vitest";
import { api } from "../../lib/api";

test("previews an uploaded logo using its authorized image URL and replaces it", async () => {
  const presign = vi.spyOn(api, "post").mockResolvedValue({ data: { url: "https://storage.example/signed-logo" } });
  const view = render(<CompanyLogo name="Test Company" logoUrl="/files/42" />);
  try {
    const image = await view.findByRole("img", { name: "Test Company logo" });
    expect(presign).toHaveBeenCalledWith("/files/presign", { id: 42 });
    expect(image.getAttribute("src")).toBe("https://storage.example/signed-logo");
    view.rerender(<CompanyLogo name="Test Company" logoUrl="/logos/khetcool.svg" />);
    expect(view.getByRole("img").getAttribute("src")).toBe("/logos/khetcool.svg");
    view.rerender(<CompanyLogo name="Test Company" />);
    expect(view.queryByRole("img")).toBeNull();
  } finally { view.unmount(); presign.mockRestore(); }
});
