import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { WebsitePreviewContext } from "@entities/website-content/api";
import { defaultProfileQuotes, type WebsiteContent } from "@entities/website-content/model";
import { ProfileQuote } from "../profile/ProfileQuote";
import LandingPage from "@features/landing-page";
import Contact from "@features/contact";
import BloodDonation from "@features/blood-donation";
import HealthCheckups from "@features/free-health-checkups";
import Footer from "@shared/components/Footer";
import { HeaderShell } from "@widgets/header/ui/HeaderShell";
import { Monitor, Smartphone } from "lucide-react";
import { Button } from "@shared/components/ui/button";

const pages = { Homepage: LandingPage, Contact, "Blood Donation": BloodDonation, "Free Health Check-ups": HealthCheckups };
const previewDocument = '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>';

type PreviewPage = keyof typeof pages | "My Profile";
export default function ContentPreview({ content, initialPage }: { content: WebsiteContent; initialPage: PreviewPage }) {
  const [page, setPage] = useState<PreviewPage>(initialPage);
  const [mobile, setMobile] = useState(() => window.innerWidth < 1024);
  const viewport = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (viewport.current) observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);
  const frameWidth = mobile ? 375 : 1280;
  const scale = Math.min(1, (width || frameWidth) / frameWidth);
  const frameHeight = mobile ? 600 : 720;
  const [body, setBody] = useState<HTMLElement | null>(null);
  // Incomplete image uploads must not leave broken slides in a draft preview.
  const previewContent = useMemo(() => ({
    ...content,
    banners: content.banners.filter(banner => banner.image),
    about: content.about.filter(item => item.image),
  }), [content]);
  const Page = page === "My Profile" ? null : pages[page];
  const quotes = content.profileQuotes ?? defaultProfileQuotes;
  return <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4" aria-label="Website preview">
    <div className="flex flex-wrap items-center gap-3">
      <label className="mr-auto flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium">Preview page
        <select value={page} className="min-w-0 max-w-full rounded-md border bg-card p-2"
          onChange={(e) => setPage(e.target.value as PreviewPage)}>
          {Object.keys(pages).map((name) => <option key={name}>{name}</option>)}
          <option>My Profile</option>
        </select>
      </label>
      <Button variant={mobile ? "default" : "outline"} aria-pressed={mobile} onClick={() => setMobile(true)}><Smartphone /> Mobile</Button>
      <Button variant={mobile ? "outline" : "default"} aria-pressed={!mobile} onClick={() => setMobile(false)}><Monitor /> Desktop</Button>
    </div>
    <div ref={viewport} className="min-w-0 overflow-hidden rounded-lg border bg-muted p-1">
      <div className="mx-auto overflow-hidden" style={{ width: frameWidth * scale, height: frameHeight * scale }}>
        <iframe key={page} title="Website content preview" sandbox="allow-same-origin" srcDoc={previewDocument}
          style={{ width: frameWidth, height: frameHeight, transform: `scale(${scale})` }}
          className="block max-w-none origin-top-left border-0 bg-white"
          onLoad={(e) => {
            const doc = e.currentTarget.contentDocument;
            if (!doc || doc.body === body) return;
            document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
              doc.head.appendChild(node.cloneNode(true));
            });
            setBody(doc.body);
          }} />
      </div>
    </div>
    {body && createPortal(<WebsitePreviewContext value={previewContent}>
      <div inert className="bg-gray-50">{Page ? <>
        <HeaderShell scrolled={false} activeMenu={page === "Homepage" ? "/" : null} isAuthenticated={false}
          dashboardNav={[]} onLogout={() => {}} onOpenDrawer={() => {}} />
        <Page /><Footer />
      </> : <div className="space-y-5 p-4">
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Profile</h1>
          <ProfileQuote quote={quotes.first} placement="header" />
        </header>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center md:max-w-[280px]">
          <h2 className="text-base font-semibold text-slate-900">Profile card</h2>
          <ProfileQuote quote={quotes.second} placement="card" />
        </div>
      </div>}</div>
    </WebsitePreviewContext>, body)}
  </section>;
}
