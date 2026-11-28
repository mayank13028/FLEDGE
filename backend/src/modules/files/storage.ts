import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env.js";
export interface Storage {
  put(key: string, body: Buffer, mime: string): Promise<void>;
  getSignedUrl(key: string): Promise<string>;
  delete(key: string): Promise<void>;
}
export const localPath = (key: string) =>
  path.resolve(env.LOCAL_UPLOAD_DIR, key);
const local: Storage = {
  async put(key, body) {
    await mkdir(env.LOCAL_UPLOAD_DIR, { recursive: true });
    await writeFile(localPath(key), body, { flag: "wx" });
  },
  async getSignedUrl(key) {
    return localPath(key);
  },
  async delete(key) {
    try {
      await unlink(localPath(key));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  },
};
const client =
  env.STORAGE_PROVIDER === "s3"
    ? new S3Client({
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT || undefined,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID!,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
        },
      })
    : null;
const args = (Key: string) => ({ Bucket: env.S3_BUCKET!, Key });
export const storage: Storage = client
  ? {
      async put(key, body, mime) {
        await client.send(
          new PutObjectCommand({ ...args(key), Body: body, ContentType: mime }),
        );
      },
      async getSignedUrl(key) {
        return getSignedUrl(client, new GetObjectCommand(args(key)), {
          expiresIn: 60,
        });
      },
      async delete(key) {
        await client.send(new DeleteObjectCommand(args(key)));
      },
    }
  : local;
