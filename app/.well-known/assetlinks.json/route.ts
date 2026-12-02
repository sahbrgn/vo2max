import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Digital Asset Links: dimostra ad Android che il sito e l'app del Play Store sono dello stesso autore,
 * così l'app si apre a schermo intero senza la barra del browser.
 *
 * ANDROID_PACKAGE_NAME          es. run.nafas.app
 * ANDROID_SHA256_FINGERPRINTS   impronte SHA-256 dei certificati, separate da virgola
 *                               (Play Console → Integrità app → Firma dell'app)
 */
export function GET() {
  const pkg = process.env.ANDROID_PACKAGE_NAME?.trim();
  const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((f) => f.trim().toUpperCase())
    .filter(Boolean);
  const body =
    pkg && fingerprints.length
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: fingerprints },
          },
        ]
      : [];
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
