import { env, log, safeErr } from "./env";

/** Total number of Google reviews on the business profile, or null if it cannot be read. */
export async function fetchReviewTotal(): Promise<number | null> {
  if (!env.placesKey || !env.googlePlaceId) return null;
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(env.googlePlaceId)}`, {
      headers: { "X-Goog-Api-Key": env.placesKey, "X-Goog-FieldMask": "userRatingCount" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      log.warn("places", `Places API returned HTTP ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { userRatingCount?: number };
    // Google leaves the field out when a place has no reviews.
    return data.userRatingCount ?? 0;
  } catch (e) {
    log.warn("places", `Places request failed: ${safeErr(e)}`);
    return null;
  }
}
