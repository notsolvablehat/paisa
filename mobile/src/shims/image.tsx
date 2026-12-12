import type { ImgHTMLAttributes } from "react";

type Src = string | { src: string };
type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: Src;
  fill?: boolean;
  priority?: boolean;
  quality?: number;
  placeholder?: string;
  blurDataURL?: string;
  unoptimized?: boolean;
  loader?: unknown;
};

/** next/image for the app: a plain <img> (everything is bundled locally, nothing to optimise). */
export default function Image({ src, fill, priority, quality: _q, placeholder: _ph, blurDataURL: _b, unoptimized: _u, loader: _l, style, ...rest }: Props) {
  void _q; void _ph; void _b; void _u; void _l;
  // next/image requires alt too, so callers always pass one through `rest`.
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      src={typeof src === "string" ? src : src.src}
      loading={priority ? "eager" : "lazy"}
      style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...style } : style}
      {...rest}
    />
  );
}
