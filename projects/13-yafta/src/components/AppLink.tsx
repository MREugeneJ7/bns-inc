"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ComponentProps } from "react";

const STORAGE_KEY = "yafta.oauth.v1";

/**
 * Drop-in replacement for next/link that always carries the OAuth2 access
 * token in the URL (`?at=…`) and never prefetches.
 *
 * Why: client-side navigations (and prefetches) request URLs without our
 * token, so any proxy that doesn't forward the `x-yafta-token` header renders
 * the demo for a frame — the "Victorian ghost" flash. Putting the token in
 * the URL makes every RSC request self-authenticating.
 */
export function AppLink({ href, prefetch, ...rest }: ComponentProps<typeof NextLink>) {
  const pathname = usePathname();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("at");
    if (fromUrl) {
      setToken(fromUrl);
      return;
    }
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ?? window.sessionStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as { accessToken?: string }) : null;
      setToken(parsed?.accessToken ?? null);
    } catch {
      setToken(null);
    }
  });

  const finalHref = useMemo(() => withToken(href, token), [href, token, pathname]);

  return <NextLink {...rest} href={finalHref} prefetch={false} />;
}

function withToken(href: ComponentProps<typeof NextLink>["href"], token: string | null) {
  if (!token || typeof href !== "string") return href;
  if (/^(https?:|mailto:|tel:|#)/i.test(href)) return href;
  try {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) return href;
    url.searchParams.set("at", token);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return href;
  }
}
