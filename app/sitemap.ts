import type { MetadataRoute } from "next";

const PAGES = ["", "/how-it-works", "/candidates", "/recruiters", "/demo", "/accuracy", "/security", "/about", "/verify", "/register", "/login", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return PAGES.map((path) => ({ url: `${base}${path}` }));
}
