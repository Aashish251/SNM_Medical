import { useRef, useState, type ReactElement } from "react";
import type Slider from "react-slick";
import { Pause, Play } from "lucide-react";
import { Carousel } from "@shared/components/Carousel";
import { imageUrl } from "@entities/website-content/model";
import type { HeroSliderProps } from "../type";

function BannerCarousel({ slides }: { slides: ReactElement[] }) {
    const slider = useRef<Slider>(null);
    const [paused, setPaused] = useState(false);
    const label = paused ? "Resume banner rotation" : "Pause banner rotation";

    function toggleRotation() {
        if (paused) slider.current?.slickPlay();
        else slider.current?.slickPause();
        setPaused(!paused);
    }

    return <>
        <Carousel ref={slider} slides={slides} autoPlay dots={false}
            interval={10_000} settings={{ pauseOnHover: false }} />
        <button type="button" onClick={toggleRotation} aria-label={label} title={label}
            className="absolute right-4 top-4 z-10 grid size-11 place-items-center rounded-full bg-black/70 text-white hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-white">
            {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
        </button>
    </>;
}

export default function HeroSlider({ banners, samagam }: HeroSliderProps) {
    if (!banners.length && !samagam) return null;
    const slides = banners.map((banner) => (
        <div key={banner.id} className="relative w-full h-[50vh] sm:h-[65vh] md:h-[80vh]">
            <img src={imageUrl(banner.image)} alt={banner.alt} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        </div>
    ));
    return (
      <section className="relative mt-18 bg-slate-900 text-white">
        {slides.length > 1 ? <BannerCarousel slides={slides} /> : slides[0]}
        {samagam && <div className={banners.length ? "absolute inset-x-0 bottom-0 max-h-full overflow-auto bg-gradient-to-t from-black/90 to-transparent px-6 py-8 sm:px-12" : "px-6 py-12"}>
          <h1 className="mx-auto max-w-6xl break-words text-3xl font-bold sm:text-5xl">{samagam.title}</h1>
          {samagam.subtitle && <p className="mx-auto mt-2 max-w-6xl break-words text-lg">{samagam.subtitle}</p>}
        </div>}
      </section>
    );
}
