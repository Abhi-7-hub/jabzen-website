// Android fetches this path over HTTPS without authentication or redirects.
// Bind only the operator-confirmed application ID and signing certificate.
export const dynamic = "force-dynamic";

// Known Studio debug signer is permitted for preview verification only.
// Other certificates still require explicit operator verification.
const STUDIO_DEBUG_CERT = "45:B2:66:9D:80:A3:65:E0:88:1F:AC:20:D2:21:3D:75:CE:D6:D5:68:1C:C0:E9:AE:5E:8E:07:D8:15:D5:15:A2";

export function GET() {
  const application = process.env.JABZEN_ANDROID_APPLICATION_ID?.trim();
  const fingerprint = process.env.JABZEN_ANDROID_CERT_SHA256?.trim().toUpperCase();
  if (
    !application ||
    !/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(application) ||
    !fingerprint ||
    !/^([A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(fingerprint) ||
    (process.env.VERCEL_ENV === "production" && fingerprint === STUDIO_DEBUG_CERT)
  ) {
    return Response.json([], {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return Response.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: application,
        sha256_cert_fingerprints: [fingerprint],
      },
    },
  ], { headers: { "Cache-Control": "public, max-age=300" } });
}
