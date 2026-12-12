import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link as RouterLink } from "react-router";

type Href = string | { pathname?: string; search?: string; hash?: string };
type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: Href;
  replace?: boolean;
  prefetch?: boolean | null | "auto";
  scroll?: boolean;
};

const toPath = (h: Href) => (typeof h === "string" ? h : `${h.pathname ?? ""}${h.search ?? ""}${h.hash ?? ""}`);

/** next/link for the app: in-app paths go through the client-side router, others stay plain links. */
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, replace, prefetch: _p, scroll: _s, ...rest }, ref) {
  void _p;
  void _s;
  const to = toPath(href);
  if (/^[a-z][a-z0-9+.-]*:/i.test(to)) return <a ref={ref} href={to} target="_blank" rel="noreferrer" {...rest} />;
  return <RouterLink ref={ref} to={to} replace={replace} {...rest} />;
});

export default Link;
