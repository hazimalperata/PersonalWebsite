// @vitest-environment jsdom
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { createTranslator } from "next-intl";
import enA11y from "../../../messages/en/a11y.json";
import enProject from "../../../messages/en/project.json";
import enTransit from "../../../messages/en/transit.json";
import trA11y from "../../../messages/tr/a11y.json";
import trProject from "../../../messages/tr/project.json";
import trTransit from "../../../messages/tr/transit.json";

const catalogues = {
  en: { project: enProject, a11y: enA11y, transit: enTransit },
  tr: { project: trProject, a11y: trA11y, transit: trTransit },
};
let currentLocale: "en" | "tr" = "en";
const translator = (namespace: string) =>
  createTranslator({
    locale: currentLocale,
    messages: catalogues[currentLocale],
    namespace: namespace as never,
  });

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => translator(namespace),
}));
vi.mock("next-intl", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next-intl")>()),
  useTranslations: (namespace: string) => translator(namespace),
}));
vi.mock("@/lib/useMotionEnabled", () => ({ useMotionEnabled: () => false }));
// GSAP registers ScrollTrigger on import, which needs matchMedia; the page does not animate with motion off.
vi.mock("@/components/transit/gsap", () => ({
  gsap: {},
  ScrollTrigger: {},
  useGSAP: () => {},
  visibleMap: () => null,
  num: () => 0,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { NetworkProvider } from "@/components/transit/NetworkProvider";
import { profile } from "@/data/profile";
import type { ProjectMeta } from "@/lib/content";
import { getProject } from "@/lib/content";
import { loadNetwork, type Network } from "@/lib/network";
import { NextStop } from "./NextStop";
import { ProjectCta } from "./ProjectCta";
import { StationSign } from "./StationSign";
import { leadStation } from "./StationStage";
import { kindOf } from "@/components/transit/WorkMedia";
import { locate, neighbours } from "./stops";

const networks = {} as Record<"en" | "tr", Network>;
beforeAll(async () => {
  networks.en = await loadNetwork("en");
  networks.tr = await loadNetwork("tr");
});
afterEach(() => {
  cleanup();
  currentLocale = "en";
});

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);

/** Server components are async: resolve them (children included) so that jsdom can render the tree. */
async function resolve(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolve));
  if (!isValidElement(node)) return node;
  const el = node as ReactElement<{ children?: ReactNode }>;
  if (typeof el.type === "function" && el.type.constructor.name === "AsyncFunction") {
    return resolve(await (el.type as (p: unknown) => Promise<ReactNode>)(el.props));
  }
  if (el.props.children === undefined) return el;
  const kids = await Promise.all(Children.toArray(el.props.children).map(resolve));
  return cloneElement(el, undefined, ...kids);
}

async function meta(slug: string, locale: "en" | "tr" = "en"): Promise<ProjectMeta> {
  const p = await getProject(slug, locale);
  if (!p) throw new Error(`no project ${slug}`);
  return p.meta;
}

async function renderSign(slug: string, locale: "en" | "tr" = "en") {
  currentLocale = locale;
  const where = locate(networks[locale], slug);
  const ui = await resolve(await StationSign({ meta: await meta(slug, locale), where }));
  return {
    where,
    ...render(<NetworkProvider network={networks[locale]}>{ui}</NetworkProvider>),
  };
}

function renderNext(slug: string, locale: "en" | "tr" = "en") {
  currentLocale = locale;
  const where = locate(networks[locale], slug);
  return render(
    <NetworkProvider network={networks[locale]}>
      <NextStop stop={where} />
    </NetworkProvider>,
  );
}

describe("StationSign", () => {
  it("shows the line name, the number and the station name as the only h1, with the whole line as a strip", async () => {
    const { where } = await renderSign("posme");
    const line = where!.line;
    expect(line.stations.length).toBeGreaterThan(2);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Posme");
    expect(screen.getAllByText(line.name).length).toBeGreaterThan(0);
    expect(screen.getAllByText(String(line.n)).length).toBeGreaterThan(0);

    const strip = screen.getByRole("navigation", { name: `${line.name} line` });
    const items = within(strip).getAllByRole("listitem");
    expect(items).toHaveLength(line.stations.length);
    const current = strip.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe(where!.station.short);
    // every other station is a link to its page
    const links = within(strip).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(
      line.stations.filter((s) => s.slug !== "posme").map((s) => `/work/${s.slug}`),
    );
  });

  it("links back to all work on the home page's work section", async () => {
    await renderSign("dremly");
    expect(screen.getByRole("link", { name: /All work/ }).getAttribute("href")).toBe("/#work");
  });

  it("renders a project on no line without a line name or a strip", async () => {
    const { where, container } = await renderSign("1likte-landing-page-old");
    expect(where).toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(container.querySelector(".st-strip")).toBeNull();
    expect(container.querySelector("style")).toBeNull();
  });

  it("marks English text on a Turkish page and keeps the labels Turkish", async () => {
    // the retired landing page has only an .en.mdx
    await renderSign("1likte-landing-page-old", "tr");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.getAttribute("lang")).toBe("en");
    expect(screen.getByRole("link", { name: new RegExp(trProject.back) })).toBeTruthy();
  });
});

describe("NextStop", () => {
  it("links to the next station of the line", () => {
    const here = locate(networks.en, "dremly")!;
    renderNext("dremly");
    const next = here.line.stations[1];
    const link = screen.getByRole("link", {
      name: new RegExp(esc(next.title)),
    });
    expect(link.getAttribute("href")).toBe(`/work/${next.slug}`);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(enProject.nextStop);
  });

  it("at the last station of a line says change here and links to the first station of the next line", () => {
    const first = networks.en.lines[0];
    const last = first.stations[first.stations.length - 1];
    renderNext(last.slug);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(enProject.changeHere);
    const target = networks.en.lines[1].stations[0];
    expect(screen.getByRole("link", { name: new RegExp(esc(target.title)) }).getAttribute("href")).toBe(
      `/work/${target.slug}`,
    );
    expect(screen.getByRole("link", { name: new RegExp(networks.en.lines[1].name) })).toBeTruthy();
  });

  it("at the last station of the last line wraps to the first station of the first line", () => {
    const lastLine = networks.en.lines[networks.en.lines.length - 1];
    const last = lastLine.stations[lastLine.stations.length - 1];
    renderNext(last.slug);
    const target = networks.en.lines[0].stations[0];
    expect(screen.getByRole("link", { name: new RegExp(esc(target.title)) }).getAttribute("href")).toBe(
      `/work/${target.slug}`,
    );
  });

  it("offers the previous stop as a smaller link", () => {
    renderNext("posme");
    const prev = screen.getByRole("link", {
      name: new RegExp(enProject.previousStop),
    });
    expect(prev.getAttribute("href")).toBe("/work/dremly");
  });

  it("renders nothing for a project on no line", () => {
    const { container } = renderNext("1likte-landing-page-old");
    expect(container.innerHTML).toBe("");
  });

  it("speaks Turkish on a Turkish page", () => {
    renderNext("dremly", "tr");
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(trProject.nextStop);
  });
});

describe("ProjectCta", () => {
  it("is one mailto line whose subject names the project, in both languages", async () => {
    for (const locale of ["en", "tr"] as const) {
      currentLocale = locale;
      const m = await meta("posme", locale);
      const ui = await resolve(await ProjectCta({ title: m.title }));
      render(ui);
      const cta = catalogues[locale].project.cta;
      expect(screen.getByText(cta.ask)).toBeTruthy();
      const a = screen.getByRole("link", { name: new RegExp(esc(cta.link)) });
      const url = new URL(a.getAttribute("href")!);
      expect(url.protocol).toBe("mailto:");
      expect(decodeURIComponent(url.pathname)).toBe(profile.email);
      expect(url.searchParams.get("subject")).toBe(cta.subject.replace("{project}", m.title));
      cleanup();
    }
  });
});

describe("neighbours and leadStation", () => {
  it("walks the network in order", () => {
    const a = locate(networks.en, "dremly")!;
    expect(neighbours(networks.en, a)!.change).toBe(false);
    expect(neighbours(networks.en, a)!.prev.station.slug).toBe("react-floating-windows");
  });

  it("does not play the same clip twice: a body that embeds the clip makes the lead use the stills", () => {
    const lonesome = locate(networks.en, "lonesome")!.station;
    expect(lonesome.clip).not.toBeNull();
    expect(leadStation(lonesome, 'text <Clip src="' + lonesome.clip!.src + '" />').clip).toBeNull();
    expect(leadStation(lonesome, "no clip in the body").clip).toBe(lonesome.clip);
  });

  it("only the movement-analysis and hospital-system stations have a live scene; each keeps its clip, and the clip's frame stays what the home page uses", () => {
    const all = networks.en.lines.flatMap((l) => l.stations);
    expect(all.filter((s) => s.scene).map((s) => s.slug)).toEqual(["rommer-movement-analysis", "rommer-hospital-system"]);
    const hs = locate(networks.en, "rommer-hospital-system")!.station;
    expect(hs.scene).toBe("hospital-system");
    expect(hs.clip).not.toBeNull();
    expect(kindOf(hs)).toBe("phoneclip");
    expect(locate(networks.tr, "rommer-hospital-system")!.station.scene).toBe("hospital-system");
    const st = locate(networks.en, "rommer-movement-analysis")!.station;
    expect(st.scene).toBe("movement-analysis");
    expect(st.clip).not.toBeNull();
    expect(st.noScreens).toBe(true);
    // the ride and the list call kindOf: still the clip in a plain card, never a scene
    expect(kindOf(st)).toBe("gameclip");
    expect(locate(networks.tr, "rommer-movement-analysis")!.station.scene).toBe("movement-analysis");
  });
});
