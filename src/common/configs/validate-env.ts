import { config } from 'dotenv';
import z from 'zod';
import fs from 'fs';
import path from 'path';

config({
  path: '.env',
});

if (!fs.existsSync(path.resolve('.env'))) {
  console.log('File env not exist');
  process.exit(1);
}

const configSchema = z.object({
  DATABASE_URL: z.string(),
  EXPIRES_IN_ACCESSTOKEN: z.string(),
  EXPIRES_IN_REFRESHTOKEN: z.string(),
  SERECT_KEY_ACCESSTOKEN: z.string(),
  SERECT_KEY_REFRESHTOKEN: z.string(),
  MAIL_USER: z.string(),
  MAIL_PASS: z.string(),
  OTP_EXPIRES_IN: z.string(),
  APP_NAME: z.string(),
  ENCRYPTION_KEY: z.string(),
  GOOGLE_SCOPES_API: z.string(),
  GOOGLE_CLIENT_ID: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
  GOOGLE_REDIRECT_URI: z.string(),
  GOOGLE_CLIENT_REDIRECT_URI: z.string(),
  AWS_S3_PUBLIC_BUCKET: z.string(),
  AWS_S3_REGION: z.string(),
  AWS_S3_ACCESS_KEY_ID: z.string(),
  AWS_S3_SECRET_ACCESS_KEY: z.string(),
  PAYMENT_API_KEY: z.string(),
  REDIS_URL: z.string(),
  AMQP_URL: z.string(),
  ELASTICSEARCH_NODE: z.string(),
  ELASTICSEARCH_APIKEY: z.string(),
  CLOUDINARY_URL: z.string().optional(),
  AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
  CRON_ENABLED: z
    .preprocess((val) => {
      if (val === undefined || val === null) return true;
      return val === 'true' || val === true;
    }, z.boolean())
    .optional()
    .default(true),
});

const configServer = configSchema.safeParse(process.env);

if (!configServer.success) {
  console.log('The declared values in the .evn file are invalid.');
  console.log(configServer.error);
  process.exit(1);
}

const envConfig = configServer.data;

export default envConfig;
