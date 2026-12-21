import { MARK_PATH, MARK_VIEWBOX } from "@/data/mark";

/** The owner's monogram as an inline SVG. It takes the text colour and is decorative: the name next to it is the label. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={MARK_VIEWBOX} fill="currentColor" aria-hidden="true" focusable="false">
      <path d={MARK_PATH} />
    </svg>
  );
}
