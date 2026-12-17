// A browser reaching this URL cannot prove possession of the device verifier.
// Strip the single-use code without attempting a cookie login or custom scheme.
export function GET() {
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/android/auth/unavailable",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
