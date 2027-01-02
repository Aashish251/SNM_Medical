import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AboutSection from "./AboutSection";
import HeroSlider from "./HeroSlider";

const banners = [
    { id: "first", image: "/first.jpg", alt: "First banner", visible: true },
    { id: "second", image: "/second.jpg", alt: "Second banner", visible: true },
];

function advance(ms: number) {
    // Let React commit each slide transition before the next autoplay tick.
    for (let elapsed = 0; elapsed < ms; elapsed += 100) {
        act(() => { vi.advanceTimersByTime(Math.min(100, ms - elapsed)); });
    }
}

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

it("rotates hovered banners every ten seconds, loops, and supports pausing and resuming", () => {
    vi.useFakeTimers();
    const { container } = render(<HeroSlider banners={banners} />);
    const current = () => container.querySelector(".slick-current img")?.getAttribute("alt");
    fireEvent.mouseOver(screen.getByRole("img", { name: "First banner" }));
    advance(9_999);
    expect(current()).toBe("First banner");
    advance(201);
    expect(current()).toBe("Second banner");
    advance(10_100);
    expect(current()).toBe("First banner");

    fireEvent.click(screen.getByRole("button", { name: "Pause banner rotation" }));
    advance(15_000);
    expect(current()).toBe("First banner");
    fireEvent.click(screen.getByRole("button", { name: "Resume banner rotation" }));
    advance(10_100);
    expect(current()).toBe("Second banner");
});

it("starts rotation when a second banner becomes visible and displays a single banner as a still image", () => {
    const { rerender, container } = render(<HeroSlider banners={[]} />);
    expect(container.firstChild).toBeNull();
    rerender(<HeroSlider banners={banners.slice(0, 1)} />);
    expect(screen.getByAltText("First banner")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<HeroSlider banners={banners} />);
    expect(screen.getByRole("button", { name: "Pause banner rotation" })).toBeTruthy();
    rerender(<HeroSlider banners={banners.slice(1)} />);
    expect(screen.getByAltText("Second banner")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
});

it("shows the camp image, active event and optional link to the About section", () => {
    const camp = [{ ...banners[0], image: "builtin:banner:0", alt: "Slide 1" }];
    const samagam = { id: "event", title: "Community event", subtitle: "Welcome", bloodDonation: true, healthCheckups: true };
    const { rerender } = render(<HeroSlider banners={camp} samagam={samagam} showAboutLink />);
    expect(screen.getByRole("img", { name: /volunteer doctor/ }).getAttribute("src")).toBe("/img/medical-sewa-camp.jpg");
    expect(screen.getByRole("link").getAttribute("href")).toBe("#about-medical-sewa");
    const migrated = "https://res.cloudinary.com/demo/image/upload/v1/snm_medical/website/cms-banner-0-0123456789abcdef0123456789abcdef.jpg";
    rerender(<HeroSlider banners={[{ ...camp[0], image: migrated }]} samagam={samagam} />);
    expect(screen.getByRole("img", { name: /volunteer doctor/ }).getAttribute("src")).toBe(migrated);
    rerender(<HeroSlider banners={[]} samagam={samagam} />);
    expect(screen.getByRole("heading", { name: samagam.title })).toBeTruthy();
    expect(screen.getByText(samagam.subtitle)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
});

it("shows four full-width photos for the original ten CMS slots and loops back to the first", () => {
    vi.useFakeTimers();
    const slots = Array.from({ length: 10 }, (_, i) => ({
        id: String(i), image: "builtin:banner:" + i, alt: "Slide " + (i + 1), visible: true,
    }));
    const { container } = render(<HeroSlider banners={slots} />);
    expect(container.querySelectorAll(".slick-slide:not(.slick-cloned)")).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: /^Show banner / })).toHaveLength(4);
    expect(screen.queryByRole("button", { name: /^(Previous|Next) banner$/ })).toBeNull();
    expect(screen.getByRole("group", { name: "Banner controls" }).textContent).toBe("");
    for (const scene of ["camp", "donation", "vision", "dispensary", "camp"]) {
        const image = container.querySelector(".slick-current img");
        expect(image?.getAttribute("src")).toBe("/img/medical-sewa-" + scene + ".jpg");
        expect(image?.classList.contains("object-cover")).toBe(true);
        expect(image?.getAttribute("alt")).not.toMatch(/^Slide /);
        advance(10_100);
    }
});

it("keeps uploads in retired slots and respects custom image descriptions", () => {
    const retired = { ...banners[0], image: "builtin:banner:8" };
    const upload = { ...retired, image: "/uploads/website/photo.jpg" };
    const { rerender, container } = render(<HeroSlider banners={[retired]} />);
    expect(container.firstChild).toBeNull();
    rerender(<HeroSlider banners={[upload]} />);
    expect(screen.getByRole("img", { name: upload.alt }).getAttribute("src")).toContain(upload.image);
    rerender(<HeroSlider banners={[{ ...banners[1], image: "builtin:banner:1" }]} />);
    expect(screen.getByRole("img", { name: banners[1].alt })).toBeTruthy();
});

it("selects banners with the dots and stays paused", () => {
    vi.useFakeTimers();
    const { container } = render(<HeroSlider banners={banners} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause banner rotation" }));
    for (const banner of [2, 1]) {
        const dot = screen.getByRole("button", { name: "Show banner " + banner });
        fireEvent.click(dot);
        advance(11_000);
        expect(container.querySelector(".slick-current img")?.getAttribute("alt")).toBe(banners[banner - 1].alt);
        expect(screen.getByRole("button", { current: true })).toBe(dot);
    }
});

it("keeps the selected story open until closed and then resumes rotation", () => {
    vi.useFakeTimers();
    const stories = banners.map(({ id, image }) => ({ id, image, title: id, content: id + " full description" }));
    render(<AboutSection aboutImages={stories} />);
    expect(screen.getByRole("button", { name: "Next story" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Previous story" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Learn More" }));
    advance(11_000);
    expect(screen.getByRole("dialog", { name: "first" }).textContent).toContain("first full description");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    advance(11_000);
    expect(screen.getByRole("heading", { name: "second" })).toBeTruthy();
});
