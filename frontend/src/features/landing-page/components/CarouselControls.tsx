import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";
import type Slider from "react-slick";

interface CarouselControlsProps {
    slider: RefObject<Slider | null>;
    current: number;
    count: number;
    suspended?: boolean;
    label: "banner" | "story";
}

export function CarouselControls({ slider, current, count, label, suspended = false }: CarouselControlsProps) {
    const [paused, setPaused] = useState(false);
    // Slick requires an explicit play command to resume after a manual pause.
    useEffect(() => {
        if (paused || suspended) slider.current?.slickPause();
        else slider.current?.slickPlay();
    }, [slider, paused, suspended]);

    const rotationLabel = `${paused ? "Resume" : "Pause"} ${label} rotation`;
    const rotationIcon = paused ? <Play size={16} /> : <Pause size={16} />;
    const toggleRotation = () => setPaused(value => !value);

    if (label === "banner") {
        return (
            <div role="group" aria-label="Banner controls" className="flex flex-wrap items-center text-white">
                {Array.from({ length: count }, (_, index) => (
                    <button key={index} type="button" aria-label={`Show banner ${index + 1}`}
                        aria-current={current === index ? "true" : undefined}
                        onClick={() => slider.current?.slickGoTo(index)}
                        className="group grid h-9 w-6 place-items-center rounded-full focus-visible:outline-2">
                        <span className={`rounded-full transition-colors ${current === index
                            ? "size-2.5 bg-white"
                            : "size-2 bg-white/45 group-hover:bg-white/80"}`} />
                    </button>
                ))}
                <button type="button" onClick={toggleRotation} aria-label={rotationLabel} title={rotationLabel}
                    className="ml-2 grid size-9 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2">
                    {rotationIcon}
                </button>
            </div>
        );
    }

    const buttonClass = "grid size-11 place-items-center rounded-full border border-slate-300 text-brand-primary transition-colors hover:bg-blue-50 focus-visible:outline-2";

    return (
        <div className="flex items-center gap-2">
            <button type="button" aria-label={`Previous ${label}`} onClick={() => slider.current?.slickPrev()} className={buttonClass}>
                <ChevronLeft size={20} />
            </button>
            <span className="px-2 text-sm font-medium tabular-nums">
                {String(current + 1).padStart(2, "0")} <span className="opacity-70">/ {String(count).padStart(2, "0")}</span>
            </span>
            <button type="button" aria-label={`Next ${label}`} onClick={() => slider.current?.slickNext()} className={buttonClass}>
                <ChevronRight size={20} />
            </button>
            <button type="button" onClick={toggleRotation} aria-label={rotationLabel} title={rotationLabel} className={buttonClass}>
                {rotationIcon}
            </button>
        </div>
    );
}
