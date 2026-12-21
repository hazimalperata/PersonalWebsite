import { Color, Vector2, type IUniform, type MeshPhysicalMaterial } from "three";

/**
 * The light of an intro, as a patch on a physical material. One white. Everything is injected right before
 * `opaque_fragment` in meshphysical (chunk order checked in three 0.187: `outgoingLight` is complete there, the
 * clearcoat has been applied, and `normal`, `vViewPosition`, `diffuseColor` are still in scope), so the PBR lighting
 * underneath is untouched:
 *   1. gain: the lit material is brightened where a band of light passes (the reflections get brighter, not flatter);
 *   2. reveal: the material is alive only behind a moving line (dark mode: multiplied to black ahead of it; alpha mode:
 *      transparent ahead of it);
 *   3. emissive white: the band itself, light on the chamfers, a rim light on the silhouette (backlight).
 * The coordinates are those of the mark (x -50..50, y -57..57), which every piece geometry shares.
 */
export interface IntroLight {
  /** Direction of the band and of the reveal edge (unit, mark units). */
  bandDir: Vector2;
  revDir: Vector2;
  bandPos: IUniform<number>;
  bandW: IUniform<number>;
  bandAmt: IUniform<number>;
  bandGain: IUniform<number>;
  revPos: IUniform<number>;
  revSoft: IUniform<number>;
  revFloor: IUniform<number>;
  /** 1 darkens what is ahead of the edge, 0 leaves it. */
  revDark: IUniform<number>;
  /** 1 makes what is ahead of the edge transparent (the material must be `transparent`). */
  revAlpha: IUniform<number>;
  edge: IUniform<number>;
  rim: IUniform<number>;
  color: IUniform<Color>;
}

export function addIntroLight(mat: MeshPhysicalMaterial): IntroLight {
  const L: IntroLight = {
    bandDir: new Vector2(0.86, -0.5),
    revDir: new Vector2(0.86, -0.5),
    bandPos: { value: -300 },
    bandW: { value: 14 },
    bandAmt: { value: 0 },
    bandGain: { value: 0 },
    revPos: { value: 300 },
    revSoft: { value: 8 },
    revFloor: { value: 0 },
    revDark: { value: 0 },
    revAlpha: { value: 0 },
    edge: { value: 0 },
    rim: { value: 0 },
    color: { value: new Color("#ffffff") },
  };
  const bd: IUniform<Vector2> = { value: L.bandDir };
  const rd: IUniform<Vector2> = { value: L.revDir };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uBdDir: bd,
      uRvDir: rd,
      uBdPos: L.bandPos,
      uBdW: L.bandW,
      uBdAmt: L.bandAmt,
      uBdGain: L.bandGain,
      uRvPos: L.revPos,
      uRvSoft: L.revSoft,
      uRvFloor: L.revFloor,
      uRvDark: L.revDark,
      uRvAlpha: L.revAlpha,
      uEdAmt: L.edge,
      uRimAmt: L.rim,
      uLc: L.color,
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMP; varying vec3 vMN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP = position; vMN = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vMP; varying vec3 vMN;
        uniform vec2 uBdDir; uniform vec2 uRvDir; uniform float uBdPos; uniform float uBdW; uniform float uBdAmt; uniform float uBdGain;
        uniform float uRvPos; uniform float uRvSoft; uniform float uRvFloor; uniform float uRvDark; uniform float uRvAlpha;
        uniform float uEdAmt; uniform float uRimAmt; uniform vec3 uLc;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          float bu = (dot(vMP.xy, uBdDir) - uBdPos) / uBdW;
          float bg = exp(-bu * bu);
          outgoingLight *= 1.0 + uBdGain * bg;
          float rv = smoothstep(-uRvSoft, uRvSoft, uRvPos - dot(vMP.xy, uRvDir));
          float rm = mix(uRvFloor, 1.0, rv);
          outgoingLight *= mix(1.0, rm, uRvDark);
          diffuseColor.a *= mix(1.0, rm, uRvAlpha);
          float ed = 1.0 - smoothstep(0.30, 0.84, abs(normalize(vMN).z));
          float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
          vec3 em = uLc * (uBdAmt * (bg * (0.35 + 0.95 * ed) + 0.04 * exp(-abs(bu) * 0.35))
                         + uEdAmt * (ed * ed * 1.25 + ed * 0.4)
                         + uRimAmt * (fr * 1.5 + ed * 1.0));
          outgoingLight += em;
        }
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => "logo3d-intro-v1";
  return L;
}
