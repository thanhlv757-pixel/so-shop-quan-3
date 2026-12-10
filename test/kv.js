// Deposit form: product suggestions from ../kiotviet-products.json and variant suggestions for the picked product.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), errors = [];
  try {
  for (const [w, h, mob] of [[1280, 860, false], [375, 812, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, timezoneId: 'Asia/Ho_Chi_Minh' });
    await ctx.addInitScript(() => localStorage.setItem('sb-jlwayvnokaxiapfaozew-auth-token', JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSJ9.y', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, refresh_token: 'r', user: { id: 'u1', email: 'test@shop.vn', aud: 'authenticated', role: 'authenticated' } })));
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js') }));
    await ctx.route('http://app.test/**', r => r.request().url().endsWith('.json')
      ? r.fulfill({ contentType: 'application/json', body: fs.readFileSync('../kiotviet-products.json') })
      : r.fulfill({ contentType: 'text/html', body: fs.readFileSync('../index.html') }));
    await ctx.route('https://jlwayvnokaxiapfaozew.supabase.co/**', r => {
      const req = r.request(), p = new URL(req.url()).pathname, single = (req.headers()['accept'] || '').includes('pgrst.object');
      const json = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify(d), headers: { 'access-control-allow-origin': '*' } });
      if (req.method() === 'OPTIONS') return r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      if (p.endsWith('/rpc/is_member')) return json(true);
      const d = { settings: [{ employees: ['Thành'], kpi_target: 450, rate_low: 5000, rate_high: 10000 }], budgets: [{ amount: 0 }], members: [{ email: 'test@shop.vn' }] }[p.split('/').pop()] || [];
      return json(single ? d[0] ?? null : d);
    });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errors.push(w + ' ' + e.message));
    await pg.goto('http://app.test/#deposits');
    await pg.waitForSelector('[data-act=deposit-new]', { timeout: 15000 });
    await pg.click('.head [data-act=deposit-new]');
    await pg.waitForFunction(() => document.querySelectorAll('#kv-products option').length > 1000, null, { timeout: 10000 }).catch(() => {});
    const n = await pg.$$eval('#kv-products option', o => o.length);
    await pg.fill('#sheet [name=product]', 'GIÀY CẦU LÔNG YONEX SUBAXIA GT WOMEN (SHBSG1CEX) CHÍNH HÃNG');
    await pg.waitForTimeout(200);
    const vars = await pg.$$eval('#kv-variants option', o => o.map(x => x.value));
    console.log(w, 'products', n, 'variants', vars.length, vars.slice(0, 3));
    if (n < 1000 || vars.length < 1) errors.push(w + ' suggestions missing');
    await pg.fill('#sheet [name=product]', 'SP011302');
    await pg.waitForTimeout(200);
    const byCode = await pg.$$eval('#kv-variants option', o => o.length);
    if (byCode !== vars.length) errors.push(`${w} code lookup gave ${byCode} variants`);
    const over = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) errors.push(`${w} overflow ${over}px`);
    fs.mkdirSync('shots', { recursive: true });
    await pg.screenshot({ path: `shots/${w}-deposit-kv.png` });
  }
  } catch (e) { errors.push(e.message); } finally { await b.close(); }
  console.log(errors.length ? 'ERRORS ' + errors.join('; ') : 'OK');
  process.exit(errors.length ? 1 : 0);
})();
