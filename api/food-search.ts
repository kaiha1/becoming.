import type { IncomingMessage, ServerResponse } from "node:http";
type Raw = Record<string, unknown>;
export type Food = {
  name: string;
  brand: string;
  source: string;
  serving: string;
  unit: string;
  quantity: number;
  nutrition: Record<string, string | number>;
};
export function off(p: Raw): Food {
  const n = (p.nutriments || {}) as Raw;
  const nutrition: Food["nutrition"] = {
    basis: "per 100 g (or 100 ml as labelled)",
  };
  for (const [k, field] of Object.entries({
    kcal: "energy-kcal_100g",
    protein_g: "proteins_100g",
    carbs_g: "carbohydrates_100g",
    fat_g: "fat_100g",
  })) {
    if (typeof n[field] === "number") nutrition[k] = n[field];
  }
  return {
    name: String(p.product_name || ""),
    brand: String(p.brands || ""),
    source: "Open Food Facts",
    serving: String(p.serving_size || ""),
    unit: "g",
    quantity: 100,
    nutrition,
  };
}
export function usda(p: Raw): Food {
  const nutrition: Food["nutrition"] = { basis: "per 100 g" };
  for (const n of (p.foodNutrients || []) as Raw[]) {
    const field = (
      {
        1008: "kcal",
        1003: "protein_g",
        1004: "fat_g",
        1005: "carbs_g",
      } as Record<number, string>
    )[Number(n.nutrientId)];
    if (field && typeof n.value === "number") nutrition[field] = n.value;
  }
  return {
    name: String(p.description || ""),
    brand: String(p.brandOwner || ""),
    source: "USDA",
    serving: p.servingSize
      ? String(p.servingSize) + " " + String(p.servingSizeUnit || "")
      : "",
    quantity: 100,
    unit: "g",
    nutrition,
  };
}
const cache = new Map<string, { until: number; foods: Food[] }>();
let windowStart = 0,
  requests = 0;
async function json(url: URL, missingProductIsEmpty = false) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(7500),
    headers: { "User-Agent": "BecomingWellnessJournal/1.0" },
  });
  if (r.status === 404 && missingProductIsEmpty) return { status: 0 };
  if (!r.ok) throw Error("Provider unavailable");
  return r.json();
}
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const send = (status: number, value: unknown) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(value));
  };
  if (req.method !== "GET") return send(405, { error: "Use GET." });
  const q =
    new URL(req.url || "/", "http://localhost").searchParams.get("q")?.trim() ||
    "";
  if (q.length < 2 || q.length > 100)
    return send(400, { error: "Enter 2–100 characters." });
  const key = q.toLowerCase(),
    hit = cache.get(key);
  if (hit && hit.until > Date.now()) return send(200, { foods: hit.foods });
  if (Date.now() - windowStart > 60000) {
    requests = 0;
    windowStart = Date.now();
  }
  if (++requests > 30)
    return send(429, { error: "Search is busy. Try again in a minute." });
  const barcode = /^\d{8,14}$/.test(q);
  const offUrl = barcode
    ? new URL("https://world.openfoodfacts.org/api/v2/product/" + q + ".json")
    : new URL("https://search.openfoodfacts.org/search");
  if (barcode)
    offUrl.searchParams.set(
      "fields",
      "product_name,brands,serving_size,nutriments",
    );
  else
    offUrl.search = new URLSearchParams({
      q,
      page_size: "8",
      fields: "product_name,brands,serving_size,nutriments",
    }).toString();
  const providers: Promise<Food[]>[] = [
    json(offUrl, barcode).then((d) =>
      (barcode ? (d.product ? [d.product] : []) : d.hits || []).map(off),
    ),
  ];
  if (!barcode && process.env.USDA_API_KEY) {
    const u = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
    u.search = new URLSearchParams({
      query: q,
      pageSize: "8",
      api_key: process.env.USDA_API_KEY,
    }).toString();
    providers.push(json(u).then((d) => (d.foods || []).map(usda)));
  }
  const results = await Promise.allSettled(providers);
  const partial = results.some((r) => r.status === "rejected");
  if (results.every((r) => r.status === "rejected"))
    return send(503, {
      error: "Food providers are unavailable. Use manual entry or retry.",
    });
  const foods = [
    ...new Map(
      results
        .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
        .filter((r) => r.name)
        .map((r) => [(r.name + "|" + r.brand).toLowerCase(), r]),
    ).values(),
  ];
  if (!partial) {
    if (cache.size >= 250) cache.delete(cache.keys().next().value!);
    cache.set(key, { until: Date.now() + 300000, foods });
  }
  return send(200, {
    foods,
    warning: partial ? "One provider is unavailable." : "",
  });
}
