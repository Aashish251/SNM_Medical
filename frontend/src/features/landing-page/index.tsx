import HeroSlider from "./components/HeroSlider";
import AboutSection from "./components/AboutSection";
import { useWebsiteContent } from "@entities/website-content/api";
import { activeSamagam, imageUrl } from "@entities/website-content/model";

export default function LandingPage() {
    const content = useWebsiteContent();
    const quote = content.quotes.find((q) => q.id === content.featuredQuoteId);
    const banners = content.banners.filter((b) => b.visible);
    return (
        <>
            <HeroSlider banners={banners} samagam={activeSamagam(content)} />
            {quote && <figure className="mx-auto max-w-3xl break-words px-6 py-10 text-center">
                <blockquote className="whitespace-pre-line text-xl leading-relaxed text-slate-800">{quote.text}</blockquote>
                {quote.source && <figcaption className="mt-3 text-sm text-slate-600">{quote.source}</figcaption>}
            </figure>}
            {content.about.length > 0 && <AboutSection aboutImages={content.about.map((item) => ({ ...item, image: imageUrl(item.image) }))} />}
        </>
    );
}
