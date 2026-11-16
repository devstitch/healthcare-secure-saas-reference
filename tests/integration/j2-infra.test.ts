import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Client } from "pg";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const root = path.resolve(__dirname, "../..");

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://sf_app:test-app@127.0.0.1:5433/secureflow_test";

const s3Endpoint = process.env.TEST_S3_ENDPOINT ?? "http://127.0.0.1:9002";
const s3Bucket = process.env.TEST_S3_BUCKET ?? "secureflow-documents-test";
const s3AccessKey = process.env.TEST_S3_ACCESS_KEY_ID ?? "test-access-key";
const s3SecretKey = process.env.TEST_S3_SECRET_ACCESS_KEY ?? "test-secret-key-min16";

describe("J2 local infrastructure", () => {
  it(
    "J2-T1 integration test connects to the test Postgres and runs SELECT 1",
    async () => {
      const client = new Client({ connectionString: testDatabaseUrl });
      await client.connect();
      try {
        const result = await client.query<{ "?column?": number }>("SELECT 1");
        expect(result.rows[0]?.["?column?"]).toBe(1);
      } finally {
        await client.end();
      }
    },
    30_000,
  );

  it(
    "J2-T2 anonymous GET to an object URL in the bucket is denied (bucket private)",
    async () => {
      const key = `j2-probe/${Date.now()}.txt`;
      const s3 = new S3Client({
        region: "us-east-1",
        endpoint: s3Endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: s3AccessKey,
          secretAccessKey: s3SecretKey,
        },
      });

      await s3.send(
        new PutObjectCommand({
          Bucket: s3Bucket,
          Key: key,
          Body: Buffer.from("probe"),
          ContentType: "text/plain",
        }),
      );

      const anonymousUrl = `${s3Endpoint}/${s3Bucket}/${key}`;
      const response = await fetch(anonymousUrl);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect([401, 403]).toContain(response.status);
    },
    30_000,
  );

  it("J2-T3 .dockerignore excludes .env*, node_modules, .git, .next", () => {
    const dockerignore = fs.readFileSync(path.join(root, ".dockerignore"), "utf8");
    expect(dockerignore).toMatch(/^\.env\*$/m);
    expect(dockerignore).toMatch(/^node_modules$/m);
    expect(dockerignore).toMatch(/^\.git$/m);
    expect(dockerignore).toMatch(/^\.next$/m);
  });

  // The image is built in the CI `container` job, which runs this test with
  // SECUREFLOW_IMAGE=secureflow:ci. Without the env var the test is reported as *skipped*
  // (never a silent pass); with it, a missing image or failed inspect fails the test (F-20).
  const image = process.env.SECUREFLOW_IMAGE;
  it.skipIf(!image)(
    "J2-T4 built image runs as non-root (record the docker inspect result)",
    () => {
      const user = execFileSync(
        "docker",
        ["image", "inspect", image!, "--format", "{{.Config.User}}"],
        { encoding: "utf8" },
      ).trim();

      // Recorded for the phase report / PR evidence.
      console.info(`J2-T4 docker inspect Config.User=${user}`);

      expect(user.length).toBeGreaterThan(0);
      expect(user).not.toBe("root");
      expect(user).not.toBe("0");
      expect(user).not.toMatch(/^0:/);
    },
    30_000,
  );
});
