import { useRef, useState } from "react";
import type Slider from "react-slick";
import { ArrowRight } from "lucide-react";
import type { AboutItem } from "@entities/website-content/model";
import { Carousel } from "@shared/components/Carousel";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@shared/components/ui/dialog";
import { HOME_ABOUT_PAGE_CONTENT, HOME_ABOUT_PAGE_TITLE } from "@shared/constants";
import { CarouselControls } from "./CarouselControls";

export default function AboutSection({ aboutImages }: { aboutImages: AboutItem[] }) {
    const slider = useRef<Slider>(null);
    const [current, setCurrent] = useState(0);
    const [open, setOpen] = useState(false);
    const story = aboutImages[current] ?? aboutImages[0];
    if (!story) return null;

    const slides = aboutImages.map((item) => (
        <div key={item.id} className="h-full">
            <img src={item.image} alt={item.title} loading="lazy" className="size-full object-contain" />
        </div>
    ));

    return (
        <section id="about-medical-sewa" className="bg-white py-10 sm:py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-7 text-center sm:mb-9">
                    <h2 className="font-sewa-display text-balance text-[clamp(1.75rem,2.8vw,2.5rem)] font-semibold leading-tight tracking-tight text-gray-800">{HOME_ABOUT_PAGE_TITLE}</h2>
                    <div className="bg-to-two-right-theme-gradient mx-auto my-4 h-1 w-24 rounded-full" />
                    <p className="text-balance text-base leading-relaxed text-gray-600 sm:text-lg">{HOME_ABOUT_PAGE_CONTENT}</p>
                </div>
                <div className="grid overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-lg md:grid-cols-2">
                    <div className="min-w-0 bg-slate-50 p-3 sm:p-5">
                        <div className="h-[clamp(12rem,52vw,22rem)] overflow-hidden rounded-2xl md:h-full md:min-h-80 md:relative">
                            <div className="h-full md:absolute md:inset-0">
                                {slides.length > 1 ? (
                                    <Carousel ref={slider} slides={slides} dots={false} interval={10_000}
                                        autoPlay
                                        className="h-full [&_.slick-list]:h-full [&_.slick-track]:h-full [&_.slick-slide>div]:h-full"
                                        settings={{ beforeChange: (_, next) => setCurrent(next) }} />
                                ) : slides[0]}
                            </div>
                        </div>
                    </div>
                    <div className="flex min-w-0 flex-col items-start justify-center gap-5 break-words p-5 sm:p-8 lg:p-10">
                        <h3 className="bg-to-two-right-theme-gradient max-w-full bg-clip-text text-balance text-2xl font-bold leading-tight tracking-tight text-transparent lg:text-3xl">
                            {story.title}
                        </h3>
                        <p className="line-clamp-4 max-w-full text-pretty leading-[1.7] text-gray-600">{story.content}</p>
                        <div className="flex w-full flex-wrap items-center justify-between gap-4">
                            <Dialog open={open} onOpenChange={setOpen}>
                                <DialogTrigger asChild>
                                    <button type="button" className="bg-to-two-right-theme-gradient inline-flex items-center gap-3 rounded-full px-6 py-3 font-bold text-white shadow-md transition hover:shadow-lg">
                                        Learn More <ArrowRight size={18} />
                                    </button>
                                </DialogTrigger>
                                <DialogContent className="font-sewa break-words sm:max-w-2xl">
                                    <DialogTitle className="pr-6 text-balance text-2xl font-bold leading-tight tracking-tight text-brand-primary">{story.title}</DialogTitle>
                                    <img src={story.image} alt="" className="max-h-[40dvh] w-full rounded-xl object-contain" />
                                    <DialogDescription className="whitespace-pre-line text-pretty text-base leading-[1.7] text-gray-700">
                                        {story.content}
                                    </DialogDescription>
                                </DialogContent>
                            </Dialog>
                            {slides.length > 1 && (
                                <CarouselControls slider={slider} current={current} count={slides.length} label="story" suspended={open} />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
