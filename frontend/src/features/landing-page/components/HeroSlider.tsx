import { useRef, useState } from "react";
import type Slider from "react-slick";
import { ArrowDown, HeartPulse } from "lucide-react";
import { Carousel } from "@shared/components/Carousel";
import { bannerPhoto, imageUrl, isRetiredPoster } from "@entities/website-content/model";
import { CarouselControls } from "./CarouselControls";
import type { HeroSliderProps } from "../type";

export default function HeroSlider({ banners, samagam, showAboutLink }: HeroSliderProps) {
    const slider = useRef<Slider>(null);
    const [current, setCurrent] = useState(0);
    const available = banners.filter((banner) => !isRetiredPoster(banner.image));
    if (!available.length && !samagam) return null;

    const slides = available.map((banner, index) => {
        const photo = bannerPhoto(banner.image);
        const alt = photo && /^Slide \d+$/.test(banner.alt) ? photo.alt : banner.alt;
        return (
            <div key={banner.id} className="h-full">
                <img src={imageUrl(banner.image)} alt={alt} fetchPriority={index === 0 ? "high" : "auto"}
                    className="size-full object-cover object-[95%_36%] md:object-[76%_36%]" />
            </div>
        );
    });
    const rotating = slides.length > 1;
    return (
        <section aria-label="Medical Sewa" className="relative isolate bg-[#092e58] text-white">
            {slides.length > 0 && (
                <div className={`h-[clamp(13rem,60vw,24rem)] ${samagam ? "md:absolute md:inset-0 md:h-full" : "md:h-[clamp(25rem,39vw,40rem)]"}`}>
                    {rotating ? (
                        <Carousel ref={slider} slides={slides} autoPlay dots={false} interval={10_000}
                            className="h-full [&_.slick-list]:h-full [&_.slick-track]:h-full [&_.slick-slide>div]:h-full"
                            settings={{ pauseOnHover: false, beforeChange: (_, next) => setCurrent(next) }} />
                    ) : slides[0]}
                    {samagam && <div className="pointer-events-none absolute inset-0 hidden bg-linear-to-r from-[#06264a]/85 via-[#06264a]/65 via-34% to-transparent to-53% md:block" />}
                </div>
            )}
            {(samagam || rotating) && (
                <div className={`pointer-events-none mx-auto flex max-w-7xl flex-col items-start justify-center px-4 sm:px-6 lg:px-8
                    ${samagam ? "relative gap-7 py-8 md:py-12" : "absolute inset-x-0 bottom-3"}
                    ${samagam && slides.length ? "md:min-h-[clamp(27rem,38vw,39rem)]" : ""}`}>
                    {samagam && (
                        <div className={`pointer-events-auto w-full break-words ${slides.length ? "md:w-[44%]" : ""}`}>
                            <p className="mb-4 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] sm:text-[0.8125rem]">
                                <HeartPulse aria-hidden="true" className="size-6 text-orange-300" /> Medical Sewa
                            </p>
                            <h1 className="font-sewa-display text-balance text-[clamp(2rem,3.8vw,3.75rem)] font-semibold leading-[1.13] tracking-[-0.03em]">{samagam.title}</h1>
                            {samagam.subtitle && <p className="mt-4 text-pretty text-base leading-relaxed sm:text-lg">{samagam.subtitle}</p>}
                            {showAboutLink && (
                                <a href="#about-medical-sewa" className="mt-6 inline-flex items-center gap-3 rounded-full bg-white px-6 py-3 font-bold text-brand-primary transition hover:bg-blue-50">
                                    About Medical Sewa <ArrowDown size={18} />
                                </a>
                            )}
                        </div>
                    )}
                    {rotating && (
                        <div className={samagam ? "pointer-events-auto" : "pointer-events-auto rounded-full bg-black/65 p-1"}>
                            <CarouselControls slider={slider} current={current} count={slides.length} label="banner" />
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
