interface CloudflareEnv {
  DB: D1Database;
  R2_BUCKET?: R2Bucket;
  ADMIN_BOOTSTRAP_EMAIL?: string;
  RESEND_API_KEY?: string;
  RESEND_WEBHOOK_SECRET?: string;
  CLERK_WEBHOOK_SECRET?: string;
}
