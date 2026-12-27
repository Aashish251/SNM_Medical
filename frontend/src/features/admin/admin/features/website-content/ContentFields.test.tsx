import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { defaultContent, type WebsiteContent } from "@entities/website-content/model";
import { ContentFields, type Section } from "./ContentFields";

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
  });
});
