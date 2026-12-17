// Android fetches this path over HTTPS without authentication or redirects.
// Bind only the operator-confirmed application ID and signing certificate.
export const dynamic = "force-dynamic";

export function GET() {
  const application = process.env.JABZEN_ANDROID_APPLICATION_ID?.trim();
  const fingerprint = process.env.JABZEN_ANDROID_CERT_SHA256?.trim().toUpperCase();
  if (
    !application ||
    !/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(application) ||
    !fingerprint ||
    !/^([A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(fingerprint)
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
