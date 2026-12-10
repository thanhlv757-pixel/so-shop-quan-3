// Returns the shop's KiotViet product list (code + full name only) for the deposit form's suggestions.
// Secrets in Supabase -> Edge Functions -> Secrets: KIOTVIET_RETAILER (store name in xxx.kiotviet.vn),
// KIOTVIET_CLIENT_ID, KIOTVIET_CLIENT_SECRET (KiotViet -> Thiết lập cửa hàng -> Thiết lập kết nối API, admin account).
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const mem = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/is_member`, {
    method: "POST",
    headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY")!, Authorization: req.headers.get("Authorization") ?? "", "Content-Type": "application/json" },
    body: "{}",
  });
  if (!mem.ok || (await mem.json()) !== true) return json({ error: "forbidden" }, 403);

  const retailer = Deno.env.get("KIOTVIET_RETAILER"), id = Deno.env.get("KIOTVIET_CLIENT_ID"), secret = Deno.env.get("KIOTVIET_CLIENT_SECRET");
  if (!retailer || !id || !secret) return json({ error: "no_key" }, 500);

  // The guide names the field "scopes"; standard OAuth uses "scope". Send both.
  const tok = await fetch("https://id.kiotviet.vn/connect/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ scope: "PublicApi.Access", scopes: "PublicApi.Access", grant_type: "client_credentials", client_id: id, client_secret: secret }),
  });
  if (!tok.ok) { console.error("kiotviet token", tok.status, await tok.text()); return json({ error: "token" }, 502); }
  const { access_token } = await tok.json();

  const items: { code: string; name: string }[] = [];
  // GET is limited to 5000 requests/hour; 100 items per page is the documented max.
  for (let cur = 0; cur < 20000; cur += 100) {
    const r = await fetch(`https://public.kiotapi.com/products?pageSize=100&currentItem=${cur}&isActive=true&orderBy=name`, {
      headers: { Retailer: retailer, Authorization: `Bearer ${access_token}` },
    });
    if (!r.ok) { console.error("kiotviet products", r.status, await r.text()); return json({ error: "products" }, 502); }
    const page = await r.json();
    const data = Array.isArray(page?.data) ? page.data : [];
    for (const p of data) if (p?.code || p?.name) items.push({ code: String(p.code ?? ""), name: String(p.fullName || p.name || "") });
    if (data.length < 100 || items.length >= (page.total ?? 0)) break;
  }
  // shortcut: stops at 20,000 products to bound the loop; raise the limit if the shop ever has more.
  if (items.length >= 20000) console.warn("kiotviet products truncated at", items.length);
  return json({ items }, 200);
});
