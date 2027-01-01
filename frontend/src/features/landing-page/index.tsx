import { Quote } from "lucide-react";
import HeroSlider from "./components/HeroSlider";
import AboutSection from "./components/AboutSection";
import { useWebsiteContent } from "@entities/website-content/api";
import { activeSamagam, imageUrl } from "@entities/website-content/model";

export default function LandingPage() {
    const content = useWebsiteContent();
    const quote = content.quotes.find((q) => q.id === content.featuredQuoteId);
    const banners = content.banners.filter((b) => b.visible);
    return (
        <div className="font-sewa pt-19 md:pt-18">
            <HeroSlider banners={banners} samagam={activeSamagam(content)} showAboutLink={content.about.length > 0} />
            {quote && <figure className="mx-auto max-w-5xl break-words px-4 py-6 sm:px-6 sm:py-8 text-center">
                <blockquote className="text-balance whitespace-pre-line font-sewa-display text-[clamp(1.125rem,1.7vw,1.5rem)] italic leading-relaxed text-slate-800">
                    <Quote aria-hidden="true" className="mr-2 inline size-4 sm:mr-3 sm:size-5 rotate-180 fill-brand-secondary text-brand-secondary align-top" />
                    {quote.text}
                </blockquote>
                {quote.source && <figcaption className="mt-2 text-sm font-medium text-slate-600">{quote.source}</figcaption>}
            </figure>}
            {content.about.length > 0 && <AboutSection aboutImages={content.about.map((item) => ({ ...item, image: imageUrl(item.image) }))} />}
        </div>
    );
}
