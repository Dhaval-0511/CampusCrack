import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { createApp } from "./app.js";
const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(process.env.PORT || 4000);
const origin = new URL(process.env.APP_ORIGIN || "http://127.0.0.1:5174")
  .origin;
const db = process.env.DATABASE_URL ? new PrismaClient() : null;
const host = process.env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1";
const server = createApp(db, origin).listen(port, host, () =>
  console.log(`Campus Crack API listening on http://${host}:${port}`),
);
function stop() {
  server.close(() => {
    void db?.$disconnect();
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
