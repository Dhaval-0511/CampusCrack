// The API stays on the browser's origin so session cookies work across routes.
const origin = process.env.RENDER_API_ORIGIN?.trim().replace(/\/$/, "");
if (!origin || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin)) {
  throw new Error("Set RENDER_API_ORIGIN to your Render service HTTPS origin.");
}

export const config = {
  rewrites: [
    { source: "/api/:path*", destination: `${origin}/api/:path*` },
    { source: "/(.*)", destination: "/index.html" },
  ],
};
