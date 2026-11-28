import { mkdir, copyFile, unlink } from "node:fs/promises";
import { constants, createReadStream } from "node:fs";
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
  put(key: string, source: string, mime: string, size: number): Promise<void>;
  getSignedUrl(key: string): Promise<string>;
  delete(key: string): Promise<void>;
}
export const localPath = (key: string) =>
  path.resolve(env.LOCAL_UPLOAD_DIR, key);
const local: Storage = {
  async put(key, source) {
    await mkdir(env.LOCAL_UPLOAD_DIR, { recursive: true });
    await copyFile(source, localPath(key), constants.COPYFILE_EXCL);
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
        requestChecksumCalculation: "WHEN_REQUIRED",
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID!,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
        },
      })
    : null;
const args = (Key: string) => ({ Bucket: env.S3_BUCKET!, Key });
export const storage: Storage = client
  ? {
      async put(key, source, mime, size) {
        const body = createReadStream(source, { highWaterMark: 64 * 1024 });
        try {
          await client.send(
            new PutObjectCommand({
              ...args(key),
              Body: body,
              ContentLength: size,
              ContentType: mime,
            }),
          );
        } finally {
          body.destroy();
        }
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
