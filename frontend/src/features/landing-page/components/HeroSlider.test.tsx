import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import HeroSlider from "./HeroSlider";

const banners = [
    { id: "first", image: "/first.jpg", alt: "First banner", visible: true },
    { id: "second", image: "/second.jpg", alt: "Second banner", visible: true },
];

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

it("rotates hovered banners every ten seconds, loops, and supports pausing and resuming", () => {
    vi.useFakeTimers();
    const { container } = render(<HeroSlider banners={banners} />);
    const current = () => container.querySelector(".slick-current img")?.getAttribute("alt");
    function advance(ms: number) {
        // Let React commit each slide transition before the next autoplay tick.
        for (let elapsed = 0; elapsed < ms; elapsed += 100) {
            act(() => { vi.advanceTimersByTime(Math.min(100, ms - elapsed)); });
        }
    }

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
