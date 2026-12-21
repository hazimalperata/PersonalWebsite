import type { SceneId } from "@/data/network";
import { hospitalPrims } from "./hospital-prims";
import { buildHospitalWorld, hospitalStory, hospitalTrainArc, HOLD_H, MGR, MGR_Z, mgrFrames } from "./hospital";
import { prims } from "./prims";
import type { Prim, PrimOptions } from "./primkit";
import {
  buildWorld,
  HOLD,
  PANEL,
  PANEL_Z,
  panelFrame,
  PHONE,
  phoneFrame,
  SCREEN_Z,
  story,
  type Cam,
  type Frame,
  type Part,
} from "./world";

/**
 * A story the scene can play. The engine, the stage, the camera, the train, the caption and the pips are shared; what
 * differs per story is its world (the props), its timeline and what moves in it, which is what a story definition holds.
 */
export interface BaseStory {
  t: number;
  beat: number;
  /** Arc position of the open car on the line. */
  trainS: number;
  cam: Cam;
  /** Fade of the three place tags (the first, second and third place). */
  places: [number, number, number];
}

/** A screen in the world where a real screenshot can be dropped in: its frame, centre, size and the depth of its face. */
export interface SlotDef {
  frame: Frame;
  cx: number;
  cy: number;
  w: number;
  h: number;
  z: number;
  /** The id of the static part the screen belongs to (the flat SVG paints the image right after it). */
  part: string;
}

/** The screens a story can show real pictures on. */
export type SlotKey = "phone" | "panel" | "panel2";
/** Real screenshots per screen: one URL, or several the story switches between (see `StoryDef.shown`). */
export type ScreenSet = Partial<Record<SlotKey, string | readonly string[]>>;
/** The list of pictures of a screen, whichever way it was given. */
export const screenList = (v: string | readonly string[] | undefined): readonly string[] => (v == null ? [] : typeof v === "string" ? [v] : v);

export interface StoryDef {
  id: SceneId;
  /** Loop time at which each beat is complete (what a held beat freezes on). */
  hold: readonly number[];
  build: () => { parts: Part[] };
  story: (t: number, compact: boolean) => BaseStory;
  prims: (s: BaseStory, opt: PrimOptions) => Prim[];
  /** The story caught at its fullest, for the static picture. */
  poster: () => BaseStory;
  /** The wide shot the static picture uses: all three places in one frame. */
  wide: Cam;
  slots: Partial<Record<SlotKey, SlotDef>>;
  /** The real screenshots the story's page shows by default. */
  screens?: ScreenSet;
  /** Which of a screen's pictures is up at this moment (index into its list); missing screens show the first. */
  shown?: (s: BaseStory) => Partial<Record<SlotKey, number>>;
}

function define<S extends BaseStory>(
  d: Omit<StoryDef, "story" | "prims" | "poster" | "shown"> & {
    story: (t: number, compact: boolean) => S;
    prims: (s: S, opt: PrimOptions) => Prim[];
    poster: () => S;
    shown?: (s: S) => Partial<Record<SlotKey, number>>;
  },
): StoryDef {
  return d as unknown as StoryDef;
}

const WIDE: Cam = { tx: -0.1, ty: 0.9, tz: -0.2, halfH: 6.2, yaw: 43 };

/** The first story: the story caught at its fullest, the counter full, tokens aboard, the check done, the tick on the staff screen. */
function posterMovement() {
  const a = story(7.9);
  const b = story(10.3);
  return { ...a, tokens: b.tokens, drawer: 0, bars: [1, 1, 1, 1], flag: 1, row: 1, chart: [1, 1, 1, 1, 1], staffFlag: 1, tick: 1, nod: 0, report: null, program: null, arcs: [0, 0, 0], trainS: b.trainS };
}

/** The second story, at its end: the phone approved, both rows in the ledger, the second manager's item fully ticked. */
function posterHospital() {
  const a = hospitalStory(23.5);
  return {
    ...a,
    card: null,
    stamp: null,
    scan: null,
    check: 0,
    rows: [1, 1] as [number, number],
    item: [1, 1] as [number, number],
    glow: [0, 0] as [number, number],
    itemFill: [[1, 0], [1, 1]] as Array<[number, number]>,
    arm: [0.05, 0.05] as [number, number],
    nod: [0, 0] as [number, number],
    trainS: hospitalTrainArc(23.5),
  };
}

export const STORIES: Record<SceneId, StoryDef> = {
  "movement-analysis": define({
    id: "movement-analysis",
    hold: HOLD,
    build: buildWorld,
    story,
    prims,
    poster: posterMovement,
    wide: WIDE,
    slots: {
      phone: { frame: phoneFrame, cx: 0, cy: PHONE.cy, w: PHONE.sw, h: PHONE.sh, z: SCREEN_Z, part: "phone" },
      panel: { frame: panelFrame, cx: 0, cy: PANEL.h / 2, w: PANEL.w - 2 * PANEL.inset, h: PANEL.h - 2 * PANEL.inset, z: PANEL_Z, part: "panel" },
    },
  }),
  "hospital-system": define({
    id: "hospital-system",
    hold: HOLD_H,
    build: buildHospitalWorld,
    story: hospitalStory,
    prims: hospitalPrims,
    poster: posterHospital,
    wide: WIDE,
    slots: {
      phone: { frame: phoneFrame, cx: 0, cy: PHONE.cy, w: PHONE.sw, h: PHONE.sh, z: SCREEN_Z, part: "phone" },
      // both managers' screens are the same app screen: the approvals list, empty until a request is theirs to approve
      panel: { frame: mgrFrames[0], cx: 0, cy: MGR.h / 2, w: MGR.w - 2 * MGR.inset, h: MGR.h - 2 * MGR.inset, z: MGR_Z, part: "panel" },
      panel2: { frame: mgrFrames[1], cx: 0, cy: MGR.h / 2, w: MGR.w - 2 * MGR.inset, h: MGR.h - 2 * MGR.inset, z: MGR_Z, part: "panel-1" },
    },
    screens: {
      // the staff member's leave request form, then the same app's list with the request waiting
      phone: ["/images/projects/rommer/hbys-leave-request.webp", "/images/projects/rommer/hbys-leave-waiting.webp"],
      // the approvals screen of a manager: empty, then with the leave request in it
      panel: ["/images/projects/rommer/hbys-leave-approvals-empty.webp", "/images/projects/rommer/hbys-leave-approvals.webp"],
      panel2: ["/images/projects/rommer/hbys-leave-approvals-empty.webp", "/images/projects/rommer/hbys-leave-approvals.webp"],
    },
    shown: (s) => ({ phone: s.sent > 0.5 ? 1 : 0, panel: s.item[0] > 0.12 ? 1 : 0, panel2: s.item[1] > 0.12 ? 1 : 0 }),
  }),
};
