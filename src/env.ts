import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const missing = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
  throw new Error(`Missing or invalid environment variables: ${missing}. Copy .env.example to .env.`);
}

export const env = parsed.data;
