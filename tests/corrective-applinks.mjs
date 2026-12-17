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
