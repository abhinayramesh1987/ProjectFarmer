const api = (process.env.API_URL ?? "http://127.0.0.1:4010").replace(/\/$/, "");
const farmerUrl = process.env.FARMER_URL?.replace(/\/$/, "");
const buyerUrl = process.env.BUYER_URL?.replace(/\/$/, "");

const checks = [];

function record(name, ok, detail) {
  checks.push({ name, ok, detail });
  const mark = ok ? "ok" : "FAIL";
  console.log(`${mark}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(path, options = {}) {
  const hasBody = options.body != null;
  const response = await fetch(`${api}${path}`, {
    method: options.method ?? (hasBody ? "POST" : "GET"),
    headers: {
      ...(hasBody ? { "content-type": "application/json" } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 180) };
  }
  return { status: response.status, data };
}

async function signIn(phone, portal) {
  const asked = await request("/auth/request-otp", { body: { phone, portal } });
  if (asked.status !== 200 || !asked.data.devCode) {
    return { error: `OTP request ${asked.status} ${asked.data.error ?? "no demo code"}` };
  }
  const verified = await request("/auth/verify-otp", {
    body: { phone, code: asked.data.devCode, portal },
  });
  if (verified.status !== 200 || !verified.data.token) {
    return { error: `OTP verify ${verified.status} ${verified.data.error ?? ""}` };
  }
  return { token: verified.data.token, user: verified.data.user };
}

async function pageOk(url, needle) {
  const response = await fetch(url);
  const text = await response.text();
  return response.status === 200 && text.includes(needle);
}

async function main() {
  const health = await request("/health").catch((error) => ({ status: 0, data: { error: String(error) } }));
  record("API health", health.status === 200 && health.data.ok === true, health.status === 200 ? "" : JSON.stringify(health.data));

  if (farmerUrl) {
    const ok = await pageOk(farmerUrl, "Farmer market").catch(() => false);
    record("Farmer app is serving", ok, farmerUrl);
  }
  if (buyerUrl) {
    const ok = await pageOk(buyerUrl, "Buyer desk").catch(() => false);
    record("Buyer app is serving", ok, buyerUrl);
  }

  const farmer = await signIn("9000000001", "farmer");
  record("Farmer sign-in", !farmer.error, farmer.error ?? farmer.user?.name);
  if (farmer.error) return finish();

  const wrongPortal = await request("/auth/request-otp", { body: { phone: "9000000001", portal: "buyer" } });
  record("Farmer cannot use the buyer portal", wrongPortal.status === 403, String(wrongPortal.status));

  const search = await request("/products/search?q=pyaaz&state=Maharashtra", { token: farmer.token });
  const onion = (search.data.results ?? []).find((item) => item.slug === "onion");
  record("Search finds onion from pyaaz", Boolean(onion), onion ? `₹${onion.price?.price}/${onion.price?.unit}` : search.data.error);

  const eggs = await request("/products/search?category=egg&state=Maharashtra", { token: farmer.token });
  const eggSlugs = (eggs.data.results ?? []).map((item) => item.slug);
  record(
    "Egg catalog and wholesale prices",
    ["white-egg", "brown-egg", "country-egg", "duck-egg", "quail-egg"].every((slug) => eggSlugs.includes(slug)),
    eggSlugs.join(", "),
  );

  const fish = await request("/products/search?category=fish&state=Maharashtra", { token: farmer.token });
  const fishSlugs = (fish.data.results ?? []).map((item) => item.slug);
  record("Fish, prawn, and crab are listed", ["rohu", "prawn", "crab"].every((slug) => fishSlugs.includes(slug)), fishSlugs.join(", "));

  const meat = await request("/products/search?category=meat&state=Maharashtra", { token: farmer.token });
  record("Pork is listed", (meat.data.results ?? []).some((item) => item.slug === "pork"));

  if (onion) {
    const demands = await request(`/demands?productId=${onion.id}&state=Maharashtra`, { token: farmer.token });
    record("Open onion demand is visible", (demands.data.demands ?? []).some((item) => item.offeredPrice != null));

    const mandi = await request(
      `/mandi-prices?productId=${onion.id}&district=Nashik&state=Maharashtra&radiusKm=50&freightPerKm=2`,
      { token: farmer.token },
    );
    const best = (mandi.data.quotes ?? []).find((quote) => quote.mandiName === "Lasalgaon");
    record(
      "Nashik mandi net after freight",
      Boolean(best && best.netPerQuintal > 0),
      best ? `${best.mandiName} net ₹${best.netPerQuintal}/quintal` : mandi.data.error,
    );
  }

  const crops = await request("/me/crops", { token: farmer.token });
  record("Farmer crop record", (crops.data.crops ?? []).some((crop) => crop.slug === "onion"), crops.data.scale ?? "");

  const sales = await request("/me/sales", { token: farmer.token });
  const onionSale = (sales.data.sales ?? []).find((row) => row.suggestion);
  record(
    "Best sale for the farm",
    Boolean(onionSale?.suggestion?.net > 0),
    onionSale?.suggestion ? `${onionSale.suggestion.buyerName} keeps ₹${onionSale.suggestion.net}` : "none",
  );

  const advice = await request("/advice", { token: farmer.token });
  record("Farm advice", (advice.data.advice ?? []).length > 0, `${(advice.data.advice ?? []).length} cards`);

  const hidden = await request("/farmers?state=Maharashtra", { token: farmer.token });
  record("Farmer directory stays off the farmer portal", hidden.status === 403, String(hidden.status));

  const retailer = await signIn("9000000002", "buyer");
  record("Retailer sign-in", !retailer.error, retailer.error ?? retailer.user?.orgName);
  if (!retailer.error) {
    const people = await request("/farmers?state=Maharashtra&scale=small", { token: retailer.token });
    const ramesh = (people.data.farmers ?? []).find((person) => person.name === "Ramesh Patil");
    record("Buyer can list small farmers in Maharashtra", Boolean(ramesh), ramesh ? `${ramesh.district} ${ramesh.scale}` : people.data.error);
    record("Directory omits phone numbers", ramesh ? ramesh.phone == null : false);

    const stats = await request("/farmers/stats?state=Maharashtra", { token: retailer.token });
    record(
      "Farmer statistics",
      (stats.data.farmers ?? 0) >= 2 && stats.data.byScale?.small >= 1 && stats.data.byScale?.large >= 1,
      stats.data.farmers != null ? `${stats.data.farmers} farmers, ${stats.data.estimatedKg} kg` : stats.data.error,
    );

    const blocked = await request("/me/crops", { token: retailer.token });
    record("Buyer cannot edit a farm", blocked.status === 403, String(blocked.status));
  }

  const standards = await signIn("9000000004", "buyer");
  record("Standards body sign-in", !standards.error, standards.error ?? standards.user?.role);

  return finish();
}

function finish() {
  const failed = checks.filter((check) => !check.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
