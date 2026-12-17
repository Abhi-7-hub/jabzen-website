export function GET() {
  return new Response(
    "JABZEN could not open the Android app. On the device where you started sign-in, enable Open supported links for JABZEN in Android Settings. Return to the app and start sign-in again. Do not share the sign-in link.",
    { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
