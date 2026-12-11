// Deposits list: one-tap "Đã giao" closes a pending deposit as of today; a failed save shows an error and keeps it pending.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), errors = [];
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  try {
  for (const [w, h, mob] of [[1280, 860, false], [375, 812, true]]) {
    const deps = [
      { id: 'd1', customer: 'Anh Minh', phone: '0901234567', contact_platform: 'Zalo', contact_handle: '', category: 'Giày', product: 'Subaxia 2027', variant: '43 wide', quantity: 1, date: '2026-10-20', amount: 500000, status: 'Đang chờ', closed_date: null, note: '' },
      { id: 'd2', customer: 'Chị Lan', phone: '', contact_platform: 'Zalo', contact_handle: '', category: 'Giày', product: 'Fang Pro', variant: '38', quantity: 1, date: '2026-10-21', amount: 300000, status: 'Đang chờ', closed_date: null, note: '' }];
    const patches = []; let fail = false;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, timezoneId: 'Asia/Ho_Chi_Minh' });
    await ctx.addInitScript(() => localStorage.setItem('sb-jlwayvnokaxiapfaozew-auth-token', JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSJ9.y', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, refresh_token: 'r', user: { id: 'u1', email: 'test@shop.vn', aud: 'authenticated', role: 'authenticated' } })));
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js') }));
    await ctx.route('http://app.test/**', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('../index.html') }));
    await ctx.route('https://jlwayvnokaxiapfaozew.supabase.co/**', r => {
      const req = r.request(), u = new URL(req.url()), p = u.pathname, single = (req.headers()['accept'] || '').includes('pgrst.object');
      const json = (d, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(d), headers: { 'access-control-allow-origin': '*' } });
      if (req.method() === 'OPTIONS') return r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      if (p.endsWith('/rpc/is_member')) return json(true);
      if (req.method() === 'PATCH' && p.endsWith('/deposits')) {
        if (fail) return json({ message: 'boom' }, 500);
        const id = u.searchParams.get('id').replace('eq.', ''), body = req.postDataJSON(); patches.push([id, body]);
        return json({ ...deps.find(d => d.id === id), ...body });
      }
      const d = { settings: [{ employees: ['Thành'], kpi_target: 450, rate_low: 5000, rate_high: 10000 }], budgets: [{ amount: 0 }], members: [{ email: 'test@shop.vn' }], deposits: deps }[p.split('/').pop()] || [];
      return json(single ? d[0] ?? null : d);
    });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errors.push(w + ' ' + e.message));
    await pg.goto('http://app.test/#deposits');
    await pg.waitForSelector('[data-act=deposit-deliver]', { timeout: 15000 });
    if (await pg.$$eval('[data-act=deposit-deliver]', x => x.length) !== 2) errors.push(w + ' expected 2 deliver buttons');
    const over = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) errors.push(`${w} overflow ${over}px`);
    fs.mkdirSync('shots', { recursive: true });
    await pg.screenshot({ path: `shots/${w}-deposit-deliver.png` });

    await pg.click('[data-act=deposit-deliver][data-id=d1]');
    await pg.waitForFunction(() => !document.querySelector('[data-act=deposit-deliver][data-id=d1]'), null, { timeout: 5000 });
    const [id, body] = patches[0] || [];
    if (id !== 'd1' || body?.status !== 'Đã giao' || body?.closed_date !== today) errors.push(`${w} bad patch ${JSON.stringify(patches)}`);
    const toast = await pg.textContent('#toast');
    if (!toast.includes('Đã giao hàng cho Anh Minh')) errors.push(`${w} toast "${toast}"`);
    const sub = await pg.textContent('.head');
    if (!/đang giữ 300\.000/.test(sub)) errors.push(`${w} held amount not updated: ${sub.replace(/\s+/g, ' ').slice(0, 160)}`);
    await pg.screenshot({ path: `shots/${w}-deposit-delivered.png` });

    fail = true;
    await pg.click('[data-act=deposit-deliver][data-id=d2]');
    await pg.waitForTimeout(800);
    const still = await pg.$eval('[data-act=deposit-deliver][data-id=d2]', x => !x.disabled).catch(() => false);
    if (!still) errors.push(w + ' failed save did not keep d2 pending with button enabled');
    if (await pg.textContent('#toast') === toast) errors.push(w + ' no error toast');
    console.log(w, 'patch', JSON.stringify(body), 'error toast:', await pg.textContent('#toast'));
    await ctx.close();
  }
  } catch (e) { errors.push(e.message); } finally { await b.close(); }
  console.log(errors.length ? 'ERRORS ' + errors.join('; ') : 'OK');
  process.exit(errors.length ? 1 : 0);
})();
