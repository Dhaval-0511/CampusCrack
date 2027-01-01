import { rewrite } from "@vercel/functions";

export const config = { matcher: "/api/:path*", runtime: "nodejs" };

export default function middleware(request) {
  const origin = process.env.RENDER_API_ORIGIN?.trim().replace(/\/$/, "");
  if (!origin || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin)) {
    return Response.json(
      { error: { code: "UNAVAILABLE", message: "API unavailable." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { pathname, search } = new URL(request.url);
  const target = new URL(origin);
  target.pathname = pathname;
  target.search = search;
  return rewrite(target);
}
