/**
 * LandingPageTemplate — one-offer page for Google Ads traffic.
 * Structure: Hero + form (above the fold) → Book online → (optional savings band) → What you get
 *            → How it works → Meet Brad → Reviews carousel → (optional free course) → FAQ → Final CTA.
 * Headline variants are picked with ?v=<key> so one page can match several ad groups.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Phone, Star } from "lucide-react";
import LandingLayout, { PhoneLink } from "./LandingLayout";
import Reveal from "./Reveal";
import ReviewsCarousel from "./ReviewsCarousel";
import {
  BOOKING_URL,
  COURSE_OFFER,
  GOOGLE_RATING,
  LP_FORM_ID,
  LP_FORM_NAME,
  PHONE_DISPLAY,
  trackEvent,
} from "@/lib/landing";

const NAVY = "oklch(0.18 0.06 250)";
const CYAN = "oklch(0.66 0.16 218)";
const GOLD = "oklch(0.82 0.14 85)";
const CREAM = "oklch(0.97 0.008 80)";
const serif = { fontFamily: "'Playfair Display', serif" };

export interface HeadlineVariant {
  eyebrow: string;
  headline: string;
  subhead: string;
}

export interface LandingPageProps {
  pageTitle: string;
  /** "default" is required; other keys are selected with ?v=key. */
  variants: { default: HeadlineVariant } & Record<string, HeadlineVariant>;
  heroBullets: string[];
  urgency?: string;
  priceLine?: string | null;
  outcomesHeading: string;
  outcomes: { title: string; description: string }[];
  steps: { title: string; description: string }[];
  faqs: { q: string; a: string }[];
  finalHeadline: string;
  finalSubtext: string;
  /** Savings figures from Brad, shown in a navy band under the proof strip. Page copy only, never in ads. */
  benefits?: { stats: { value: string; label: string; highlight?: boolean }[]; quote: string; footnote?: string };
  /** Bold stat chips shown in the hero instead of the check-mark bullets. */
  heroStats?: { value: string; label: string; highlight?: boolean }[];
  /** Form card heading and helper line (defaults: "Book your free consultation"). */
  formTitle?: string;
  formSubtitle?: string;
  /** Final call-to-action button text (default "Book a free consultation"). */
  finalButton?: string;
  /** Show the free Teachable course box (COURSE_OFFER) near the bottom of the page. */
  showCourseOffer?: boolean;
}

const BRAD_FACTS = [
  "CPA since 1994 and an Enrolled Agent, federally authorized to represent you before the IRS.",
  "MBA in Finance from Saint Xavier University.",
  "Fortune 500 financial management background, including Sara Lee Corporation.",
  "Advising small business owners since 1997, and the author of Profits Driven.",
];


function pickVariant(variants: LandingPageProps["variants"]): { key: string; v: HeadlineVariant } {
  const key = new URLSearchParams(window.location.search).get("v") ?? "default";
  return variants[key] ? { key, v: variants[key] } : { key: "default", v: variants.default };
}

function SectionHeader({ eyebrow, title, lede }: { eyebrow: string; title: string; lede?: string }) {
  return (
    <div className="max-w-2xl mx-auto text-center mb-10 md:mb-14">
      <p className="section-label mb-3">{eyebrow}</p>
      <h2 className="text-3xl md:text-4xl font-bold text-gray-900 leading-tight" style={{ ...serif, textWrap: "balance" }}>
        {title}
      </h2>
      {lede && <p className="text-lg text-gray-600 mt-4 leading-relaxed">{lede}</p>}
    </div>
  );
}

export default function LandingPageTemplate(props: LandingPageProps) {
  const { key, v } = useMemo(() => pickVariant(props.variants), [props.variants]);

  // LeadConnector form embed script (resizes the iframe and passes ad attribution to GHL)
  useEffect(() => {
    const scriptSrc = "https://link.msgsndr.com/js/form_embed.js";
    if (document.querySelector(`script[src="${scriptSrc}"]`)) return;
    const script = document.createElement("script");
    script.src = scriptSrc;
    script.async = true;
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    trackEvent("lp_view", { lp_variant: key });
  }, [key]);

  // Always open at the top, once, instantly. (The calendar embed below is lazy-mounted so it
  // can no longer grab focus during load and drag the page down to itself.)
  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    if (window.location.hash) return;
    const html = document.documentElement;
    const prev = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    html.style.scrollBehavior = prev;
  }, []);

  // Mount the booking calendar only when the visitor gets near it, so it can't steal focus on load.
  const bookRef = useRef<HTMLElement>(null);
  const [showBooking, setShowBooking] = useState(false);
  const [calendarLoadedAt, setCalendarLoadedAt] = useState(0);
  const calendarRef = useRef<HTMLIFrameElement>(null);
  const calendarBoxRef = useRef<HTMLDivElement>(null);

  // The OnceHub page focuses itself after it loads (sometimes more than once), and the browser can then
  // jump the parent page to the calendar. For a few seconds after the calendar loads, undo a jump only
  // when the visitor isn't touching, wheeling or pressing keys, so their own scrolling (including a
  // phone fling that coasts after the finger lifts) is never undone.
  useEffect(() => {
    if (!showBooking) return;
    const start = calendarLoadedAt || Date.now();
    const GUARD_MS = 10_000;
    let lastY = window.scrollY;
    let lastInput = 0;
    let touching = false;
    let touchEndedAt = 0;
    const mark = () => { lastInput = Date.now(); };
    const onTouchStart = () => { touching = true; mark(); };
    const onTouchEnd = () => { touching = false; touchEndedAt = Date.now(); };
    const visitorIsScrolling = () => {
      const now = Date.now();
      return touching || now - lastInput < 600 || now - touchEndedAt < 2000;
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (
        Date.now() - start < GUARD_MS &&
        !visitorIsScrolling() &&
        document.activeElement === calendarRef.current &&
        Math.abs(y - lastY) > 80
      ) {
        calendarRef.current?.blur();
        window.scrollTo({ top: lastY, behavior: "instant" as ScrollBehavior });
        return;
      }
      lastY = y;
    };
    const inputs: (keyof WindowEventMap)[] = ["wheel", "keydown", "mousedown", "pointerdown"];
    inputs.forEach((t) => window.addEventListener(t, mark, { passive: true }));
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    const remove = () => {
      inputs.forEach((t) => window.removeEventListener(t, mark));
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("scroll", onScroll);
    };
    const stop = window.setTimeout(remove, Math.max(0, start + GUARD_MS - Date.now()) + 6_000);
    return () => {
      window.clearTimeout(stop);
      remove();
    };
  }, [showBooking, calendarLoadedAt]);

  // Mount the calendar once the visitor has scrolled and its box is actually on screen, so whatever
  // it focuses is already in view and there's nothing for the browser to jump to.
  useEffect(() => {
    const el = calendarBoxRef.current;
    if (!el || showBooking) return;
    if (!("IntersectionObserver" in window)) { setShowBooking(true); return; }
    let visible = false;
    let scrolled = window.scrollY > 0;
    const tryMount = () => { if (visible && scrolled) { setShowBooking(true); cleanup(); } };
    const io = new IntersectionObserver(
      (entries) => { visible = entries.some((e) => e.isIntersecting); tryMount(); },
      { threshold: 0.12 },
    );
    const onScroll = () => { scrolled = true; tryMount(); };
    const cleanup = () => { io.disconnect(); window.removeEventListener("scroll", onScroll); };
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return cleanup;
  }, [showBooking]);

  return (
    <LandingLayout pageTitle={props.pageTitle}>
      {/* ── 1. HERO + FORM ── */}
      <section className="relative py-10 md:py-16" style={{ backgroundColor: NAVY }}>
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{ backgroundImage: `radial-gradient(ellipse at 20% 30%, ${CYAN}, transparent 55%)` }}
        />
        <div className="container relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 lg:pt-6">
            <p className="section-label mb-3" style={{ color: CYAN }}>{v.eyebrow}</p>
            <h1 className="text-white text-3xl md:text-5xl font-bold leading-tight mb-5" style={serif}>
              {v.headline}
            </h1>
            <p className="text-white/80 text-lg leading-relaxed mb-6">{v.subhead}</p>
            {props.heroStats ? (
              <ul className="grid grid-cols-3 gap-2 sm:gap-3 mb-6">
                {props.heroStats.map((st) => (
                  <li
                    key={st.value}
                    className="rounded-xl px-2.5 py-2.5 sm:px-4 sm:py-3 border"
                    style={{
                      borderColor: st.highlight ? GOLD : "rgb(255 255 255 / 0.2)",
                      backgroundColor: st.highlight ? "oklch(0.82 0.14 85 / 0.12)" : "rgb(255 255 255 / 0.06)",
                    }}
                  >
                    <p className="text-xl sm:text-2xl md:text-3xl font-bold leading-none mb-1" style={{ ...serif, color: st.highlight ? GOLD : "white" }}>
                      {st.value}
                    </p>
                    <p className="text-xs sm:text-sm text-white/75 leading-snug">{st.label}</p>
                  </li>
                ))}
              </ul>
            ) : (
            <ul className="space-y-3 mb-6">
              {props.heroBullets.map((b) => (
                <li key={b} className="flex gap-3 text-white/90">
                  <CheckCircle2 size={20} className="shrink-0 mt-0.5" style={{ color: CYAN }} />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            )}
            {props.priceLine && <p className="text-white font-semibold mb-4">{props.priceLine}</p>}
            {props.urgency && (
              <p className="inline-block text-sm text-white/90 border border-white/25 rounded px-3 py-2 mb-6">
                {props.urgency}
              </p>
            )}
            <div className="flex items-center gap-4">
              <img
                src="/manus-storage/brad_headshot_web.webp"
                alt="Brad Filmanowicz, CPA, MBA, EA"
                width={472}
                height={600}
                className="w-14 h-14 rounded-full object-cover object-top border-2 border-white/80"
              />
              <div>
                <p className="text-white font-semibold">Brad Filmanowicz, CPA, MBA, EA</p>
                <p className="text-white/60 text-sm">You meet with Brad himself.</p>
                {GOOGLE_RATING && (
                  <p className="flex items-center gap-1 text-sm text-white/80 mt-1">
                    <Star size={14} fill="currentColor" className="text-amber-400" />
                    {GOOGLE_RATING.stars} on Google ({GOOGLE_RATING.count} reviews)
                  </p>
                )}
              </div>
            </div>
          </div>

          <div id="get-started" className="lg:col-span-5 scroll-mt-4">
            <div className="bg-white rounded-xl shadow-xl p-5 md:p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-1" style={serif}>{props.formTitle ?? "Book your free consultation"}</h2>
              <p className="text-sm text-gray-500 mb-4">{props.formSubtitle ?? "Tell us a little about your business and Brad will be in touch."}</p>
              <iframe
                src={`https://api.leadconnectorhq.com/widget/form/${LP_FORM_ID}`}
                style={{ width: "100%", height: "620px", border: "none", borderRadius: "8px" }}
                id={`inline-${LP_FORM_ID}`}
                data-layout="{'id':'INLINE'}"
                data-trigger-type="alwaysShow"
                data-trigger-value=""
                data-activation-type="alwaysActivated"
                data-activation-value=""
                data-deactivation-type="neverDeactivate"
                data-deactivation-value=""
                data-form-name={LP_FORM_NAME}
                data-height="542"
                data-layout-iframe-id={`inline-${LP_FORM_ID}`}
                data-form-id={LP_FORM_ID}
                title={LP_FORM_NAME}
              />
              <div className="border-t border-gray-100 pt-4 mt-2 text-sm text-gray-600 text-center space-y-1">
                <p>
                  Prefer to talk? Call{" "}
                  <PhoneLink location="form_card" className="font-semibold text-gray-900 underline" />
                </p>
                <p>
                  Or{" "}
                  <a href="#book" className="font-semibold underline" style={{ color: CYAN }}>
                    pick a time on Brad's calendar
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. BOOK ONLINE (right under the hero) ── */}
      <section id="book" ref={bookRef} className="py-16 md:py-24 scroll-mt-4" style={{ backgroundColor: CREAM }}>
        <div className="container">
          <Reveal>
            <SectionHeader
              eyebrow="Book online"
              title="Pick a time with Brad"
              lede="Free 1-on-1 consultation over Zoom. Book directly on his calendar."
            />
          </Reveal>
          <Reveal>
            <div
              ref={calendarBoxRef}
              className="max-w-4xl mx-auto bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden"
            >
              {showBooking ? (
                <iframe
                  ref={calendarRef}
                  src={BOOKING_URL}
                  style={{ width: "100%", height: "760px", border: "none" }}
                  title="Schedule a consultation with Brad Filmanowicz"
                  onLoad={() => setCalendarLoadedAt(Date.now())}
                />
              ) : (
                <div style={{ height: "760px" }} className="grid place-items-center text-gray-400 text-sm">
                  Loading Brad's calendar…
                </div>
              )}
            </div>
            <p className="text-center text-sm text-gray-500 mt-4">
              Calendar not loading?{" "}
              <a
                href={BOOKING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline"
                style={{ color: CYAN }}
                onClick={() => trackEvent("booking_link_click", { click_location: "book_section" })}
              >
                Open the booking page
              </a>
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── 2b. BENEFITS (Brad's savings figures) ── */}
      {props.benefits && (
        <section className="py-14 md:py-20 text-white" style={{ backgroundColor: NAVY }}>
          <div className="container max-w-5xl">
            <Reveal>
              <p className="section-label mb-3 text-center" style={{ color: CYAN }}>What planning is worth</p>
              <h2 className="text-white text-3xl md:text-4xl font-bold text-center mb-10" style={{ ...serif, textWrap: "balance" }}>
                Brad's tax planning pays for itself, or it's free
              </h2>
            </Reveal>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6 text-center">
              {props.benefits.stats.map((b, i) => (
                <Reveal key={b.value} delay={i * 110}>
                  <div
                    className="rounded-2xl border px-6 py-9 h-full"
                    style={{
                      borderColor: b.highlight ? GOLD : "rgb(255 255 255 / 0.15)",
                      backgroundColor: b.highlight ? "oklch(0.82 0.14 85 / 0.1)" : "rgb(255 255 255 / 0.05)",
                    }}
                  >
                    <p className="text-5xl md:text-6xl font-bold mb-3" style={{ ...serif, color: b.highlight ? GOLD : "white" }}>{b.value}</p>
                    <p className="leading-relaxed" style={{ color: b.highlight ? GOLD : "rgb(255 255 255 / 0.8)" }}>{b.label}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal delay={200}>
              <blockquote className="mt-10 md:mt-12 text-center">
                <p className="text-3xl md:text-4xl leading-snug" style={{ ...serif, textWrap: "balance" }}>
                  &ldquo;{props.benefits.quote}&rdquo;
                </p>
                <footer className="mt-3 text-white/70">Brad Filmanowicz, CPA, MBA, EA</footer>
              </blockquote>
              <div className="mt-8 text-center">
                <a
                  href="#get-started"
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white"
                  style={{ backgroundColor: CYAN }}
                  onClick={() => trackEvent("cta_click", { click_location: "benefits" })}
                >
                  Book my free 15 minutes <ArrowRight size={18} />
                </a>
              </div>
              {props.benefits.footnote && (
                <p className="mt-6 text-center text-xs text-white/50">{props.benefits.footnote}</p>
              )}
            </Reveal>
          </div>
        </section>
      )}

      {/* ── 3. WHAT YOU GET ── */}
      <section className="py-16 md:py-24 bg-white">
        <div className="container">
          <Reveal>
            <SectionHeader eyebrow="What you get" title={props.outcomesHeading} />
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10 max-w-6xl mx-auto">
            {props.outcomes.map((o, i) => (
              <Reveal key={o.title} delay={(i % 3) * 90}>
                <div className="flex gap-4">
                  <span
                    className="shrink-0 inline-grid place-items-center w-10 h-10 rounded-full"
                    style={{ backgroundColor: "oklch(0.66 0.16 218 / 0.12)" }}
                  >
                    <CheckCircle2 size={20} style={{ color: CYAN }} />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1.5">{o.title}</h3>
                    <p className="text-gray-600 leading-relaxed">{o.description}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── 4. HOW IT WORKS ── */}
      <section className="py-16 md:py-24" style={{ backgroundColor: CREAM }}>
        <div className="container max-w-5xl">
          <Reveal>
            <SectionHeader eyebrow="How it works" title="Three steps, no pressure" />
          </Reveal>
          <ol className="relative grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
            <span aria-hidden="true" className="hidden md:block absolute top-6 left-[17%] right-[17%] h-px bg-gray-300" />
            {props.steps.map((s, i) => (
              <li key={s.title} className="relative">
                <Reveal delay={i * 120} className="flex md:flex-col md:text-center gap-4 md:gap-0">
                  <span
                    className="relative z-10 inline-grid place-items-center w-12 h-12 shrink-0 rounded-full text-white font-bold text-lg md:mb-5 ring-4"
                    style={{ backgroundColor: CYAN, ["--tw-ring-color" as string]: CREAM }}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1.5">{s.title}</h3>
                    <p className="text-gray-600 leading-relaxed">{s.description}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── 5. MEET BRAD ── */}
      <section className="py-16 md:py-24 bg-white border-b border-gray-100">
        <div className="container grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <Reveal className="lg:col-span-5">
            <div className="relative max-w-sm mx-auto lg:mx-0">
              <img
                src="/manus-storage/brad_headshot_web.webp"
                alt="Brad Filmanowicz, CPA, MBA, EA"
                width={472}
                height={600}
                loading="lazy"
                className="w-full rounded-2xl object-cover object-top shadow-lg"
                style={{ aspectRatio: "4 / 5" }}
              />
              <img
                src="/manus-storage/book_mockup_web.jpg"
                alt="Profits Driven, the book by Brad Filmanowicz"
                width={899}
                height={1350}
                loading="lazy"
                className="absolute -bottom-6 -right-4 sm:-right-8 w-24 sm:w-32 rounded-md shadow-2xl ring-4 ring-white rotate-3"
              />
            </div>
          </Reveal>
          <Reveal className="lg:col-span-7" delay={120}>
            <p className="section-label mb-3">Who you'll be working with</p>
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 leading-tight mb-5" style={serif}>
              Meet Brad Filmanowicz, CPA, MBA, EA
            </h2>
            <p className="text-lg text-gray-600 leading-relaxed mb-6">
              Brad runs 1st Chicago Accounting from New Lenox, Illinois, and works with small business owners, self-employed professionals and families.
              Every consultation and every plan is with him directly.
            </p>
            <ul className="space-y-3 mb-8">
              {BRAD_FACTS.map((f) => (
                <li key={f} className="flex gap-3 text-gray-700">
                  <CheckCircle2 size={20} className="shrink-0 mt-0.5" style={{ color: CYAN }} />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <a href="#book" className="btn-primary px-7 py-3.5">Pick a time with Brad</a>
              <PhoneLink
                location="meet_brad"
                className="inline-flex items-center gap-2 font-semibold text-gray-900 hover:underline"
                label={`or call ${PHONE_DISPLAY}`}
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── 7. REVIEWS (rotating library of real Google reviews) ── */}
      <ReviewsCarousel />

      {/* ── 8. FREE COURSE ── */}
      {props.showCourseOffer && COURSE_OFFER.enabled && (
        <section className="py-14" style={{ backgroundColor: CREAM }}>
          <div className="container max-w-3xl text-center">
            <Reveal>
              <p className="section-label mb-3">Not ready to talk yet?</p>
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3" style={serif}>{COURSE_OFFER.title}</h2>
              <p className="text-gray-600 mb-5">
                Learn the strategies Brad uses with his clients, at your own pace.
                {COURSE_OFFER.promoCode && <> Use code <b>{COURSE_OFFER.promoCode}</b> at checkout.</>}
              </p>
              <a
                href={COURSE_OFFER.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 font-semibold underline"
                style={{ color: CYAN }}
                onClick={() => trackEvent("course_click", { click_location: "lp_course" })}
              >
                Get the free course <ArrowRight size={16} />
              </a>
            </Reveal>
          </div>
        </section>
      )}

      {/* ── 9. FAQ ── */}
      <section className="py-16 md:py-24 bg-white border-t border-gray-100">
        <div className="container max-w-3xl">
          <Reveal>
            <SectionHeader eyebrow="Common questions" title="Before you book" />
          </Reveal>
          <Reveal>
            <div className="divide-y divide-gray-200 border-y border-gray-200">
              {props.faqs.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="cursor-pointer font-semibold text-gray-900 list-none flex justify-between items-start gap-4">
                    {f.q}
                    <span className="text-gray-400 text-xl leading-none group-open:rotate-45 transition-transform">+</span>
                  </summary>
                  <p className="text-gray-600 leading-relaxed mt-3 pr-8">{f.a}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── 10. FINAL CTA ── */}
      <section className="py-16 md:py-24 text-center" style={{ backgroundColor: NAVY }}>
        <div className="container max-w-2xl">
          <Reveal>
            <h2 className="text-white text-3xl md:text-4xl font-bold mb-4" style={serif}>{props.finalHeadline}</h2>
            <p className="text-white/75 text-lg mb-8">{props.finalSubtext}</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a href="#get-started" className="btn-primary px-8 py-4 text-base">{props.finalButton ?? "Book a free consultation"}</a>
              <PhoneLink location="final_cta" className="btn-outline-white px-8 py-4 text-base" label={`Call ${PHONE_DISPLAY}`} />
            </div>
            <p className="flex items-center justify-center gap-2 text-white/50 text-sm mt-6">
              <Phone size={14} /> Calls go to Brad's office, not a call center.
            </p>
          </Reveal>
        </div>
      </section>
    </LandingLayout>
  );
}
