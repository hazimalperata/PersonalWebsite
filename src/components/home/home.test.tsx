// @vitest-environment jsdom
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import enA11y from "../../../messages/en/a11y.json";
import enHome from "../../../messages/en/home.json";
import enProject from "../../../messages/en/project.json";
import enTransit from "../../../messages/en/transit.json";
import trA11y from "../../../messages/tr/a11y.json";
import trHome from "../../../messages/tr/home.json";
import trProject from "../../../messages/tr/project.json";
import trTransit from "../../../messages/tr/transit.json";

vi.mock("@/lib/useMotionEnabled", () => ({ useMotionEnabled: () => false }));
// GSAP registers ScrollTrigger on import, which needs matchMedia; the page does not animate with motion off.
vi.mock("@/components/transit/gsap", () => ({
  gsap: {},
  ScrollTrigger: {},
  useGSAP: () => {},
  visibleMap: () => null,
  num: () => 0,
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { NetworkProvider } from "@/components/transit/NetworkProvider";
import { profile, type ExperienceItem } from "@/data/profile";
import { kindOf } from "@/components/transit/WorkMedia";
import { loadNetwork, type Network } from "@/lib/network";
import { AiLine } from "./AiLine";
import { Contact } from "./Contact";
import { Hero } from "./Hero";
import { Legend } from "./Legend";
import { Range } from "./Range";
import { RangeNeeds } from "./RangeNeeds";
import { Timetable } from "./Timetable";

const messages = {
  en: { home: enHome, a11y: enA11y, project: enProject, transit: enTransit },
  tr: { home: trHome, a11y: trA11y, project: trProject, transit: trTransit },
};

const networks = {} as Record<"en" | "tr", Network>;
beforeAll(async () => {
  networks.en = await loadNetwork("en");
  networks.tr = await loadNetwork("tr");
  // jsdom has neither of these; the page only needs them to exist
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
  HTMLMediaElement.prototype.pause = () => {};
});
afterEach(cleanup);

function view(ui: ReactElement, locale: "en" | "tr" = "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]}>
      <NetworkProvider network={networks[locale]}>{ui}</NetworkProvider>
    </NextIntlClientProvider>,
  );
}

const page = (
  <>
    <Hero />
    <Range />
    <Timetable />
    <AiLine />
    <Legend />
    <Contact appsLive={2} />
  </>
);

describe("home page in the list layout (motion off)", () => {
  it("has exactly one h1, seven line headings and one heading per station", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(page, locale);
      expect(container.querySelectorAll("h1")).toHaveLength(1);
      const lines = networks[locale].lines;
      const lineHeads = container.querySelectorAll(".tn-lsec h3");
      expect(lineHeads).toHaveLength(7);
      expect([...lineHeads].map((h) => h.textContent)).toEqual(lines.map((l) => l.name));
      const stations = lines.flatMap((l) => l.stations);
      const heads = [...container.querySelectorAll(".tn-lsec h4")].map((h) => h.textContent);
      expect(heads).toEqual(stations.map((s) => s.title));
      for (const l of lines) expect(container.querySelector(`#line-${l.id}`)).toBeTruthy();
      for (const s of stations) expect(container.querySelector(`#st-${s.slug}`)).toBeTruthy();
      cleanup();
    }
  });

  it("links every station to its case page, in the ride list and in the timetable", () => {
    const { container } = view(page);
    for (const s of networks.en.lines.flatMap((l) => l.stations)) {
      const panel = container.querySelector(`#st-${s.slug}`) as HTMLElement;
      expect(within(panel).getAllByRole("link").some((a) => a.getAttribute("href") === `/work/${s.slug}`)).toBe(true);
      const row = [...container.querySelectorAll(".tn-row a")].filter((a) => a.getAttribute("href") === `/work/${s.slug}`);
      expect(row).toHaveLength(1);
    }
  });

  it("opens external links in a new tab with the hidden announcement text", () => {
    const { container } = view(page);
    const external = [...container.querySelectorAll("a[href^='http']")];
    expect(external.length).toBeGreaterThan(10);
    for (const a of external) {
      expect(a.getAttribute("target"), a.getAttribute("href") ?? "").toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
      expect(within(a as HTMLElement).getByText(/Opens in a new tab/).className).toContain("sr-only");
    }
  });

  it("gives every station with a clip a muted, inline, labelled video with a poster", () => {
    const { container } = view(page);
    const withClip = networks.en.lines.flatMap((l) => l.stations).filter((s) => s.clip);
    expect(withClip.length).toBeGreaterThanOrEqual(7);
    for (const s of withClip) {
      const panel = container.querySelector(`#st-${s.slug}`) as HTMLElement;
      const video = panel.querySelector("video") as HTMLVideoElement;
      expect(video, s.slug).toBeTruthy();
      expect(video.muted).toBe(true);
      expect(video.hasAttribute("playsinline")).toBe(true);
      expect(video.getAttribute("poster")).toBe(s.clip!.poster);
      expect(video.getAttribute("aria-label")).toBe(s.clip!.label);
    }
  });

  it("puts a portrait clip in a phone frame and never puts a wide still in one", () => {
    const { container } = view(page);
    const mobile = container.querySelector("#st-1likte-mobile-application") as HTMLElement;
    expect(mobile.querySelector(".tn-phone video")).toBeTruthy();
    expect(mobile.querySelector(".tn-phone img")).toBeNull();
    for (const img of container.querySelectorAll(".tn-phone img")) {
      expect(img.getAttribute("src") ?? "").not.toContain("/projects/mobile/mobile.png");
    }
  });

  it("falls back to the labelled diagram for a system with neither screens nor a clip", () => {
    const system = networks.en.lines.flatMap((l) => l.stations).find((s) => s.noScreens)!;
    expect(kindOf({ ...system, clip: null })).toBe("diagram");
    expect(kindOf(system)).toBe("gameclip");
  });

  it("renders no screenshot for a station that has no screens", () => {
    const { container } = view(page);
    const none = networks.en.lines.flatMap((l) => l.stations).filter((s) => s.noScreens);
    expect(none.length).toBeGreaterThan(0);
    for (const s of none) {
      const panel = container.querySelector(`#st-${s.slug}`) as HTMLElement;
      expect(panel.querySelector("img")).toBeNull();
    }
  });

  it("says under the panel recordings that their numbers are sample data", () => {
    for (const [locale, line] of [["en", "Sample data"], ["tr", "Örnek veri"]] as const) {
      const { container } = view(page, locale);
      const sample = networks[locale].lines.flatMap((l) => l.stations).filter((s) => s.sampleData);
      expect(sample.map((s) => s.slug)).toEqual(["1likte-seller-panel", "1likte-admin-panel", "tersane-rota"]);
      for (const s of sample) {
        expect((container.querySelector(`#st-${s.slug} figcaption`) as HTMLElement).textContent).toBe(line);
      }
      cleanup();
    }
  });

  it("marks any English-only project lang=en on the Turkish page", () => {
    const { container } = view(page, "tr");
    const fallback = networks.tr.lines.flatMap((l) => l.stations).filter((s) => s.fallback);
    // no station is English-only today; the loop guards the next one that is
    for (const s of fallback) {
      const h = (container.querySelector(`#st-${s.slug}`) as HTMLElement).querySelector("h4") as HTMLElement;
      expect(h.getAttribute("lang")).toBe("en");
    }
  });

  it("never mentions a GPA or an NDA", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(page, locale);
      expect(container.textContent ?? "").not.toMatch(/\bGPA\b|\bNDA\b/);
      cleanup();
    }
  });
});

describe("Hero", () => {
  it("has one h1 whose text is the headline, in both languages", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(<Hero />, locale);
      const h1 = container.querySelectorAll("h1");
      expect(h1).toHaveLength(1);
      expect(h1[0].getAttribute("aria-label")).toBe(messages[locale].home.hero.title);
      cleanup();
    }
  });

  it("writes the name in capitals in both languages, so locale-aware uppercasing never changes it", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(<Hero />, locale);
      expect(container.querySelector(".tn-eyebrow b")?.textContent).toBe("HAZIM ALPER ATA");
      cleanup();
    }
  });

  it("draws both renderings of the map with a station for every piece of work, labelled in the page language", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(<Hero />, locale);
      const maps = container.querySelectorAll("svg.tn-map");
      expect(maps).toHaveLength(2);
      const count = networks[locale].lines.reduce((n, l) => n + l.stations.length, 0);
      for (const m of maps) expect(m.querySelectorAll(".tn-stn")).toHaveLength(count);
      expect(container.querySelector("ul.tn-legend-m")?.querySelectorAll("li")).toHaveLength(7);
      const text = container.textContent ?? "";
      if (locale === "tr") expect(text).not.toMatch(/Mobile apps|Websites|Games/);
      cleanup();
    }
  });
});

describe("Contact", () => {
  it("links the English CV on both locales, counts the live apps from the prop and keeps the localized label", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(<Contact appsLive={2} />, locale);
      const a = container.querySelector("a[download]");
      expect(a?.getAttribute("href")).toBe("/Hazim_Alper_Ata-EN-CV.pdf");
      expect(a?.textContent?.trim()).toBe(messages[locale].home.contact.cv);
      expect(container.querySelector(".tn-facts")?.textContent).toContain("2");
      cleanup();
    }
  });
});

describe("AiLine", () => {
  it("lists the four steps with index, title and line, and no buttons", () => {
    const { container } = view(<AiLine />);
    const items = container.querySelectorAll("ol li");
    expect(items).toHaveLength(4);
    expect(items[0].textContent).toContain(enHome.ai.steps.spec.title);
    expect(items[3].textContent).toContain(enHome.ai.steps.gates.title);
    // plain language first, the technical terms on a small line underneath
    expect(items[1].querySelector(".tn-svc-tech")?.textContent).toContain("Claude Code");
    expect(items[0].querySelector("p:not(.tn-svc-tech)")?.textContent).not.toMatch(/\bspec\b|\bagents?\b|\bbranch/i);
    expect(container.querySelector("button")).toBeNull();
    expect(screen.getAllByRole("link", { name: /See the station/ })).toHaveLength(3);
  });
});

describe("RangeNeeds", () => {
  it("shows the seven needs in the visitor's words, with the line name as the small label, in both languages", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(<RangeNeeds />, locale);
      const items = [...container.querySelectorAll(".tn-needs li")];
      expect(items).toHaveLength(7);
      networks[locale].lines.forEach((line, i) => {
        expect(items[i].querySelector(".tn-need")?.textContent).toBe(line.need);
        expect(items[i].querySelector(".tn-need-line")?.textContent).toContain(line.name);
        expect(items[i].querySelector("a")?.getAttribute("href")).toBe(`#line-${line.id}`);
      });
      cleanup();
    }
  });
});

describe("Contact: what happens next", () => {
  it("says what happens after writing and that he is available, in both languages", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(<Contact appsLive={2} />, locale);
      const c = messages[locale].home.contact;
      expect(container.querySelector(".tn-contact-next")?.textContent).toBe(c.next);
      expect(container.querySelector(".tn-facts")?.textContent).toContain(c.facts.available);
      cleanup();
    }
  });
});

describe("Legend", () => {
  it("shows every line with its stack and the experience from the profile, in the page language", () => {
    const { container } = view(<Legend />, "tr");
    expect(container.querySelectorAll(".tn-keys li")).toHaveLength(7);
    expect(container.querySelector(".tn-exp")?.textContent).toContain("Tersane Dijital");
    expect(container.querySelector(".tn-exp")?.textContent).toContain("Yazılım Geliştirici");
    expect(container.querySelector(".tn-exp-about")?.textContent).toBe("Şu an çalıştığım dijital ajans");
  });

  it("lists the work inside the current job: every station by its own name with a link, the rest as text", () => {
    for (const locale of ["en", "tr"] as const) {
      const { container } = view(<Legend />, locale);
      const work = (profile.experience as ExperienceItem[]).flatMap((e) => e.work ?? []);
      const items = [...container.querySelectorAll<HTMLElement>(".tn-exp-w > li")];
      expect(items).toHaveLength(work.length);
      work.forEach((w, i) => {
        expect(items[i].querySelector("p")?.textContent).toBe(w.text[locale]);
        const name = items[i].querySelector("h5")!;
        if ("slug" in w) {
          const station = networks[locale].lines.flatMap((l) => l.stations).find((s) => s.slug === w.slug);
          expect(station, `${w.slug} is not on the network`).toBeDefined();
          expect(name.querySelector("a")?.getAttribute("href")).toBe(station!.href);
          expect(name.textContent).toBe(station!.title);
        } else {
          expect(name.textContent).toBe(w.name[locale]);
          expect(name.querySelector("a")).toBeNull();
        }
      });
      cleanup();
    }
  });
});
