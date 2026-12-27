import type { LineId } from "./lines";

/** The kind of screen a piece of work lives on. It picks the media frame (phone, browser, window, ...). */
export type Surface = "phone" | "browser" | "dashboard" | "system" | "game" | "desktop";

/** The live scenes that exist. */
export type SceneId = "movement-analysis" | "hospital-system";

export interface MediaImage {
  src: string;
  width: number;
  height: number;
}

/** A short silent screen recording. Its description for people who cannot see it is in messages (`transit.clips.<slug>`). */
export interface ClipFile {
  src: string;
  poster: string;
  width: number;
  height: number;
}

export interface StationDef {
  slug: string;
  surface: Surface;
  /** Public screenshots; empty when none may be shown. */
  images: MediaImage[];
  /** The images are store artwork that already shows a phone: show them as plain cards, never inside a device frame. */
  storeArt?: boolean;
  /** No screen of this work may be shown, now or later: tell it with type or a labelled illustration. */
  noScreens?: boolean;
  /**
   * A live explainer scene for this station's own page, on wide viewports only (see `StageFrame`). `clip` stays: it is
   * the fallback everywhere else (narrow screens, reduced motion, the home page's ride and list). A portrait clip (a phone
   * recording) stays in its phone frame until the scene takes the stage.
   */
  scene?: SceneId;
  clip?: ClipFile;
  /** The recording shows a test account with sample numbers: a line under it says so, so nobody reads them as real figures. */
  sampleData?: boolean;
}

/**
 * The structure of the network: which project sits on which line, in what order, and how it is shown.
 * Prose (title, summary, role, stack, links) comes from `content/projects`; line names, short map labels and clip
 * descriptions come from `messages/<locale>/transit.json`. A project file that is not listed here (and not in
 * `offNetwork`) fails `src/lib/network.test.ts`.
 */
export const networkDef: Array<{ line: LineId; stations: StationDef[] }> = [
  {
    line: "mobile",
    stations: [
      {
        slug: "dremly",
        surface: "phone",
        storeArt: true,
        images: [
          { src: "/images/projects/dremly/dremly.webp", width: 660, height: 1434 },
          { src: "/images/projects/dremly/dremly-1.webp", width: 660, height: 1434 },
          { src: "/images/projects/dremly/dremly-2.webp", width: 660, height: 1434 },
        ],
        clip: {
          src: "/images/projects/dremly/dremly-demo.mp4",
          poster: "/images/projects/dremly/dremly-demo-poster.webp",
          width: 432,
          height: 960,
        },
      },
      {
        slug: "posme",
        surface: "phone",
        images: [
          { src: "/images/projects/posme/posme.webp", width: 900, height: 1905 },
          { src: "/images/projects/posme/posme-1.webp", width: 900, height: 1903 },
        ],
        clip: {
          src: "/images/projects/posme/posme-demo.mp4",
          poster: "/images/projects/posme/posme-demo-poster.webp",
          width: 432,
          height: 960,
        },
      },
      {
        slug: "1likte-mobile-application",
        surface: "phone",
        // One wide composition of several screens, not a single portrait screen: never inside a phone frame.
        images: [{ src: "/images/projects/mobile/mobile.png", width: 1999, height: 838 }],
        // A portrait screen recording: this one does belong in a phone frame.
        clip: {
          src: "/images/projects/mobile/1likte-mobile-demo.mp4",
          poster: "/images/projects/mobile/1likte-mobile-demo-poster.webp",
          width: 432,
          height: 960,
        },
      },
      {
        slug: "engelsiz-rota",
        surface: "phone",
        images: [],
        clip: {
          src: "/images/projects/rota/engelsiz-rota-demo.mp4",
          poster: "/images/projects/rota/engelsiz-rota-demo-poster.webp",
          width: 432,
          height: 960,
        },
      },
      { slug: "wardrobe-app", surface: "phone", images: [] },
    ],
  },
  {
    line: "web",
    stations: [
      {
        slug: "1likte-landing-page",
        surface: "browser",
        images: [
          { src: "/images/projects/landing/landing.png", width: 2464, height: 1213 },
          { src: "/images/projects/landing/landing-1.png", width: 2464, height: 1210 },
          { src: "/images/projects/landing/landing-2.png", width: 2484, height: 1210 },
        ],
        clip: {
          src: "/images/projects/landing/1likte-web-demo.mp4",
          poster: "/images/projects/landing/1likte-web-demo-poster.webp",
          width: 1280,
          height: 800,
        },
      },
      {
        slug: "duha-architects-website",
        surface: "browser",
        images: [{ src: "/images/projects/duha/duha.png", width: 2495, height: 1217 }],
        clip: {
          src: "/images/projects/duha/duha-demo.mp4",
          poster: "/images/projects/duha/duha-demo-poster.webp",
          width: 1440,
          height: 900,
        },
      },
    ],
  },
  {
    line: "panels",
    stations: [
      {
        slug: "1likte-seller-panel",
        surface: "dashboard",
        images: [{ src: "/images/projects/seller/seller.png", width: 2467, height: 1214 }],
        clip: {
          src: "/images/projects/seller/seller-panel-demo.mp4",
          poster: "/images/projects/seller/seller-panel-demo-poster.webp",
          width: 1200,
          height: 750,
        },
        sampleData: true,
      },
      {
        slug: "1likte-admin-panel",
        surface: "dashboard",
        images: [{ src: "/images/projects/admin/admin.png", width: 2000, height: 983 }],
        clip: {
          src: "/images/projects/admin/admin-panel-demo.mp4",
          poster: "/images/projects/admin/admin-panel-demo-poster.webp",
          width: 1440,
          height: 900,
        },
        sampleData: true,
      },
      {
        slug: "tersane-rota",
        surface: "dashboard",
        images: [
          { src: "/images/projects/tersane-rota/team-board.webp", width: 1440, height: 640 },
          { src: "/images/projects/tersane-rota/team-board-calendar.webp", width: 1440, height: 836 },
        ],
        clip: {
          src: "/images/projects/tersane-rota/tersane-rota-demo.mp4",
          poster: "/images/projects/tersane-rota/tersane-rota-demo-poster.webp",
          width: 1440,
          height: 900,
        },
        sampleData: true,
      },
    ],
  },
  {
    line: "systems",
    stations: [
      {
        slug: "rommer-movement-analysis",
        surface: "system",
        images: [],
        noScreens: true,
        scene: "movement-analysis",
        clip: {
          src: "/images/projects/rommer/movement-analysis-scene.mp4",
          poster: "/images/projects/rommer/movement-analysis-scene-poster.webp",
          width: 1440,
          height: 900,
        },
      },
      {
        slug: "rommer-hospital-system",
        surface: "phone",
        images: [],
        scene: "hospital-system",
        clip: {
          src: "/images/projects/rommer/hbys-demo.mp4",
          poster: "/images/projects/rommer/hbys-demo-poster.webp",
          width: 432,
          height: 960,
        },
      },
    ],
  },
  {
    line: "3d",
    stations: [
      {
        slug: "the-pale-blue-dot",
        surface: "browser",
        images: [{ src: "/images/projects/earth/earth.png", width: 2495, height: 1216 }],
        clip: {
          src: "/images/projects/earth/pale-blue-dot-demo.mp4",
          poster: "/images/projects/earth/pale-blue-dot-demo-poster.webp",
          width: 1280,
          height: 800,
        },
      },
    ],
  },
  {
    line: "games",
    stations: [
      {
        slug: "adventures-of-the-knight",
        surface: "game",
        images: [
          { src: "/images/projects/knight/knight.png", width: 2236, height: 1258 },
          { src: "/images/projects/knight/knight-1.png", width: 2239, height: 1261 },
        ],
        clip: {
          src: "/images/projects/knight/knight-demo.mp4",
          poster: "/images/projects/knight/knight-demo-poster.webp",
          width: 1152,
          height: 648,
        },
      },
    ],
  },
  {
    line: "tools",
    stations: [
      {
        slug: "lonesome",
        surface: "desktop",
        images: [
          { src: "/images/projects/lonesome/lonesome.webp", width: 2400, height: 1500 },
          { src: "/images/projects/lonesome/lonesome-colors.webp", width: 1820, height: 668 },
          { src: "/images/projects/lonesome/lonesome-forms.webp", width: 1120, height: 744 },
        ],
        clip: {
          src: "/images/projects/lonesome/lonesome-demo.mp4",
          poster: "/images/projects/lonesome/lonesome-demo-poster.webp",
          width: 1040,
          height: 380,
        },
      },
      {
        slug: "react-floating-windows",
        surface: "browser",
        images: [{ src: "/images/projects/library/react-floating-windows.webp", width: 1280, height: 608 }],
        clip: {
          src: "/images/projects/library/react-floating-windows-demo.mp4",
          poster: "/images/projects/library/react-floating-windows-demo-poster.webp",
          width: 1280,
          height: 608,
        },
      },
    ],
  },
];

/** Projects that exist as case pages but sit on no line (retired versions). Their page renders without a line. */
export const offNetwork: string[] = ["1likte-landing-page-old"];
