import type { ProfileQuote as Quote } from "@entities/website-content/model";

export function ProfileQuote({ quote, placement }: { quote?: Quote; placement: "header" | "card" }) {
  if (!quote?.text.trim()) return null;
  return (
    <figure className={placement === "header"
      ? "min-w-0 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2.5 @2xl/profile:max-w-[50%] @2xl/profile:text-right"
      : "mt-3.5 max-w-full px-2 text-center"}>
      <blockquote className="whitespace-pre-line font-serif text-base italic leading-relaxed text-slate-800 [overflow-wrap:anywhere]">
        &ldquo;{quote.text}&rdquo;
      </blockquote>
      {quote.source.trim() && <figcaption className="mt-1 text-sm font-semibold text-blue-800 [overflow-wrap:anywhere]">
        {quote.source}
      </figcaption>}
    </figure>
  );
}
