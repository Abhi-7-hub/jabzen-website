import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/.well-known/assetlinks.json/route.ts";

test("Android domain association requires explicit package and certificate", async () => {
  delete process.env.JABZEN_ANDROID_APPLICATION_ID;
  delete process.env.JABZEN_ANDROID_CERT_SHA256;
  assert.equal(GET().status, 404);
  process.env.JABZEN_ANDROID_APPLICATION_ID = "com.example.fixture";
  process.env.JABZEN_ANDROID_CERT_SHA256 = "ab".repeat(32);
  assert.equal(GET().status, 404);
  const cert = Array(32).fill("ab").join(":");
  process.env.JABZEN_ANDROID_CERT_SHA256 = cert;
  const res = GET();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await res.json(), [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: "com.example.fixture",
      sha256_cert_fingerprints: [cert.toUpperCase()],
    },
  }]);
  process.env.JABZEN_ANDROID_APPLICATION_ID = "invalid/path";
  assert.equal(GET().status, 404);
});

test("known Studio debug signing certificate cannot be trusted in production", async t => {
  const saved = { ...process.env };
  t.after(() => {
    for (const key of ["VERCEL_ENV", "JABZEN_ANDROID_APPLICATION_ID", "JABZEN_ANDROID_CERT_SHA256"]) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  process.env.JABZEN_ANDROID_APPLICATION_ID = "com.aistudio.jabzenai.kvxqrm";
  process.env.JABZEN_ANDROID_CERT_SHA256 = "45:B2:66:9D:80:A3:65:E0:88:1F:AC:20:D2:21:3D:75:CE:D6:D5:68:1C:C0:E9:AE:5E:8E:07:D8:15:D5:15:A2";
  process.env.VERCEL_ENV = "production";
  assert.equal(GET().status, 404);
  process.env.VERCEL_ENV = "preview";
  assert.equal(GET().status, 200);
});
