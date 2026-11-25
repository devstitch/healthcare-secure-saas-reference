import "server-only";

import {
  PutObjectCommand,
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "@/server/config/env";
import { Readable } from "node:stream";

let client: S3Client | null = null;

function s3(): S3Client {
  if (client) return client;
  const env = getEnv();
  client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
  return client;
}

export async function putObject(
  key: string,
  buffer: Buffer,
  contentType: string,
): Promise<void> {
  const env = getEnv();
  await s3().send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    }),
  );
}

export async function presignGet(
  key: string,
  expiresInSeconds: number,
  attachmentFilename: string,
): Promise<string> {
  const env = getEnv();
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${attachmentFilename.replace(/"/g, "")}"`,
  });
  return getSignedUrl(s3(), command, { expiresIn: expiresInSeconds });
}

export async function presignGetInline(
  key: string,
  expiresInSeconds: number,
  contentType: string,
): Promise<string> {
  const env = getEnv();
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    ResponseContentDisposition: "inline",
    ResponseContentType: contentType,
  });
  return getSignedUrl(s3(), command, { expiresIn: expiresInSeconds });
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  const env = getEnv();
  const res = await s3().send(
    new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }),
  );
  const body = res.Body;
  if (!body) return Buffer.alloc(0);
  if (body instanceof Readable || typeof (body as { transformToByteArray?: unknown }).transformToByteArray !== "function") {
    const chunks: Buffer[] = [];
    for await (const chunk of body as AsyncIterable<Uint8Array>) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  const bytes = await (body as { transformToByteArray: () => Promise<Uint8Array> }).transformToByteArray();
  return Buffer.from(bytes);
}

export async function deleteObject(key: string): Promise<void> {
  const env = getEnv();
  await s3().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}

/** Test hook */
export function resetS3Client(): void {
  client = null;
}
