import { drizzle } from "drizzle-orm/d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import * as schema from "./schema";

export async function getDb() {
  const { env } = await getCloudflareContext({ async: true });
  return drizzle(env.DB, { schema });
}

export async function getR2Bucket() {
  const { env } = await getCloudflareContext({ async: true });
  return env.R2_BUCKET ?? null;
}
