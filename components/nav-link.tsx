"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, exact, ...props }: React.ComponentProps<typeof Link> & { href: string; exact?: boolean }) {
  const path = usePathname();
  const clean = href.length > 1 ? href.replace(/\/$/, "") : href;
  const active = exact ? path === clean : path === clean || path.startsWith(clean + "/");
  return <Link href={href} aria-current={active ? "page" : undefined} {...props} />;
}
