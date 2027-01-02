import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { defaultContent, type WebsiteContent } from "@entities/website-content/model";
import { MemoryRouter } from "react-router-dom";
import WebsiteContentPage from "./index";
import { ContentFields, type Section } from "./ContentFields";

const editor = vi.hoisted(() => ({
  query: vi.fn(), change: vi.fn(), upload: vi.fn(),
}));
vi.mock("@entities/website-content/api", () => ({
  useWebsiteEditorQuery: editor.query,
  useChangeWebsiteMutation: () => [editor.change],
  useUploadWebsiteImageMutation: () => [editor.upload],
}));
vi.mock("@admin/components/layout/header", () => ({ Header: () => null }));
vi.mock("@admin/components/layout/main", () => ({ Main: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@admin/components/profile-dropdown", () => ({ ProfileDropdown: () => null }));
vi.mock("@admin/components/search", () => ({ Search: () => null }));
vi.mock("@admin/components/theme-switch", () => ({ ThemeSwitch: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderSection(section: Section, initial = defaultContent) {
  let latest = initial;
  function Harness() {
    const [content, setContent] = useState(initial);
    function change(patch: Partial<WebsiteContent>) {
      latest = { ...content, ...patch };
      setContent(latest);
    }
    return <ContentFields section={section} content={content} change={change} upload={vi.fn()} />;
  }
  render(<Harness />);
  return () => latest;
}

describe("website content editor", () => {
  it("manages the homepage and both profile quotes in the same editor for older publications", () => {
    const value = renderSection("Quotes", { ...defaultContent, quotes: [{ id: "story", text: "Community", source: "Volunteers" }] });
    expect(screen.getByLabelText<HTMLTextAreaElement>("First quote text").value).toContain("Serving with compassion");
    fireEvent.change(screen.getByLabelText("Featured homepage quote"), { target: { value: "story" } });
    fireEvent.change(screen.getByLabelText("Copy a saved quote into the first slot"), { target: { value: "story" } });
    fireEvent.change(screen.getByLabelText("Second quote text"), { target: { value: "Together." } });
    fireEvent.change(screen.getByLabelText("Second quote author or source (optional)"), { target: { value: "Team" } });
    expect(value().profileQuotes).toEqual({ first: { text: "Community", source: "Volunteers" }, second: { text: "Together.", source: "Team" } });
    fireEvent.change(screen.getByLabelText("First quote text"), { target: { value: "" } });
    expect(value().profileQuotes?.first.text).toBe("");
    expect(value().profileQuotes?.second.text).toBe("Together.");
    expect(value().featuredQuoteId).toBe("story");
    expect(value().quotes).toEqual([{ id: "story", text: "Community", source: "Volunteers" }]);
  });
  it("features a quote, keeps its attribution, and clears the selection when removed", () => {
    const value = renderSection("Quotes");
    fireEvent.click(screen.getByText("Add quote"));
    fireEvent.change(screen.getByLabelText("Quote text"), { target: { value: "Serve together." } });
    fireEvent.change(screen.getByLabelText("Author or source (optional)"), { target: { value: "Volunteers" } });
    const id = value().quotes[0].id;
    fireEvent.change(screen.getByLabelText("Featured homepage quote"), { target: { value: id } });
    expect(value().featuredQuoteId).toBe(id);
    expect(value().quotes[0].source).toBe("Volunteers");
    fireEvent.change(screen.getByLabelText("Copy a saved quote into the second slot"), { target: { value: id } });
    fireEvent.click(screen.getByLabelText("Remove quote 1"));
    expect(value().featuredQuoteId).toBeNull();
    expect(value().profileQuotes?.second).toEqual({ text: "Serve together.", source: "Volunteers" });
  });
  it("selects a current Samagam and its camp page placement", () => {
    const value = renderSection("Samagam titles");
    fireEvent.click(screen.getByText("Add Samagam title"));
    fireEvent.change(screen.getByLabelText("Samagam title"), { target: { value: "Annual Samagam" } });
    fireEvent.click(screen.getByLabelText("Also show on Blood Donation when current"));
    const samagam = value().samagams[0];
    fireEvent.change(screen.getByLabelText("Current Samagam for the homepage, reports and new duties"), { target: { value: samagam.id } });
    expect(value().activeSamagamId).toBe(samagam.id);
    expect(samagam.bloodDonation).toBe(true);
    expect(samagam.healthCheckups).toBe(false);
  });
  it("reorders and hides individual banners", () => {
    const value = renderSection("Banners");
    fireEvent.click(screen.getByLabelText("Move banner 2 up"));
    fireEvent.click(screen.getByText("Slide 2"));
    fireEvent.click(screen.getByLabelText("Show this banner"));
    expect(value().banners[0]).toMatchObject({ id: "banner-1", visible: false });
    expect(defaultContent.banners[0].id).toBe("banner-0");
    expect(screen.getByText("3 of 4 visible")).toBeTruthy();
  });

  it("skips retired posters when moving banners and preserves their saved positions", () => {
    const [first, second] = defaultContent.banners;
    const retired = { ...first, image: "builtin:banner:6", alt: "Poster", id: "poster" };
    const value = renderSection("Banners", { ...defaultContent, banners: [first, retired, second] });
    expect(screen.getByText("2 of 2 visible")).toBeTruthy();
    expect(screen.getByText("Retired posters (1)").closest("details")?.open).toBe(false);
    fireEvent.click(screen.getByLabelText("Move banner 2 up"));
    expect(value().banners).toEqual([second, retired, first]);
  });

  it("focuses the image field when adding a banner", () => {
    renderSection("Banners");
    fireEvent.click(screen.getByRole("button", { name: "Add banner" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Upload image"));
    expect(screen.getByText("Needs image")).toBeTruthy();
  });

  it("keeps reversed edits clean and sends only a confirmed saved revision to publish", async () => {
    const initial = { revision: 7, draft: null, published: defaultContent, canRestore: false };
    const draft = { ...defaultContent, banners: defaultContent.banners.map((b, i) => i ? b : { ...b, visible: false }) };
    editor.query.mockReturnValue({ data: initial });
    editor.change.mockReturnValueOnce({ unwrap: () => Promise.resolve({ ...initial, revision: 8, draft }) })
      .mockReturnValueOnce({ unwrap: () => Promise.resolve({ ...initial, revision: 9, published: draft, canRestore: true }) });
    render(<MemoryRouter><WebsiteContentPage /></MemoryRouter>);
    const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save draft" });
    const publish = screen.getByRole<HTMLButtonElement>("button", { name: "Publish draft" });
    fireEvent.click(screen.getByText("Slide 1"));
    const toggle = screen.getByLabelText("Show this banner");
    fireEvent.click(toggle);
    expect(save.disabled).toBe(false);
    expect(publish.disabled).toBe(true);
    fireEvent.click(toggle);
    expect(save.disabled).toBe(true);
    fireEvent.click(toggle);
    fireEvent.click(save);
    await waitFor(() => expect(publish.disabled).toBe(false));
    expect(editor.change).toHaveBeenCalledWith({ action: "draft", revision: 7, content: draft });
    fireEvent.click(publish);
    fireEvent.click(screen.getByText("Cancel"));
    expect(editor.change).toHaveBeenCalledTimes(1);
    fireEvent.click(publish);
    fireEvent.click(screen.getByText("Confirm publish"));
    await screen.findByText("Revision 9");
    expect(editor.change).toHaveBeenLastCalledWith({ action: "publish", revision: 8 });
    expect(publish.disabled).toBe(true);
  });

  it("rejects invalid images locally and retains unsaved changes after a revision conflict", async () => {
    editor.query.mockReturnValue({ data: { revision: 2, draft: null, published: defaultContent, canRestore: true } });
    const conflict = Object.assign(new Error("Conflict"), { status: 409, data: { message: "Reload the latest version." } });
    editor.change.mockReturnValue({ unwrap: () => Promise.reject(conflict) });
    render(<MemoryRouter><WebsiteContentPage /></MemoryRouter>);
    fireEvent.click(screen.getByText("Slide 1"));
    const input = screen.getByLabelText("Replace image");
    for (const file of [new File([], "empty.png"), new File(["bad"], "x.svg"), new File([new Uint8Array(5242881)], "big.jpg")]) {
      fireEvent.change(input, { target: { files: [file] } });
      expect(screen.getByRole("alert").textContent).toContain("JPG or PNG");
    }
    expect(editor.upload).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Image description"), { target: { value: "Local changes" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await screen.findByText("Reload the latest version.");
    expect(screen.getByLabelText<HTMLInputElement>("Image description").value).toBe("Local changes");
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
  });
});
