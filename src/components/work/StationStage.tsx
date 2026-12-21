import { ViewTransition, type CSSProperties } from "react";
import Image from "next/image";
import type { Line, Station } from "@/lib/network";
import type { ProjectMeta } from "@/lib/content";
import { StageFrame } from "./StageFrame";

/**
 * Does the page body already show this station's clip? Then the lead media must not play the same file twice:
 * it uses the still images instead. (Only when there are stills; a clip-only station keeps its clip up front.)
 */
export function leadStation(station: Station, body: string): Station {
  if (station.clip && station.images.length > 0 && body.includes(station.clip.src)) return { ...station, clip: null };
  return station;
}

/** The lead media in the frame of its surface, large, on a backing tinted with the line colour. */
export function StationStage({ station, line, body }: { station: Station; line: Line; body: string }) {
  return <StageFrame station={leadStation(station, body)} line={line} />;
}

/** A project on no line has no station model: its cover image sits in a plain frame. Nothing when it has no cover. */
export function CoverStage({ meta }: { meta: ProjectMeta }) {
  if (!meta.cover) return null;
  const portrait = meta.portraitImages;
  const style = { "--sr": portrait ? 1 : 1.6 } as CSSProperties;
  return (
    <div className="st-stage" data-kind="cover" style={style}>
      <ViewTransition name={`project-${meta.slug}`}>
        <div className="st-stage-in st-cover">
          <div className="st-cover-fr" data-portrait={portrait ? "1" : undefined}>
            <Image
              src={meta.cover}
              alt=""
              fill
              sizes="(min-width:1100px) 56vw, 92vw"
              priority
              className="st-cover-img"
            />
          </div>
        </div>
      </ViewTransition>
    </div>
  );
}
