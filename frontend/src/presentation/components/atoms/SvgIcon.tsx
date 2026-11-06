import "./SvgIcon.css";

interface SvgIconProps {
  readonly iconUrl: string;
  readonly size: number | string;
  readonly className?: string;
}

/** Uses an SVG mask so decorative symbols inherit the surrounding text color. */
export function SvgIcon({ iconUrl, size, className = "" }: SvgIconProps) {
  return (
    <span
      className={`ui-svg-icon ${className}`.trim()}
      style={{
        width: size,
        height: size,
        maskImage: `url("${iconUrl}")`,
        WebkitMaskImage: `url("${iconUrl}")`,
      }}
      aria-hidden="true"
    />
  );
}
