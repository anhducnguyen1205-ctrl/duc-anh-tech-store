import os, sys, threading, uuid, tempfile, time, json, requests, uvicorn, subprocess, base64, traceback
from pathlib import Path
from websockets.sync.client import connect
from contextlib import closing
from itertools import count

sys.path.insert(0, str(Path.cwd()))
from backend import database as db
from psycopg2 import sql
from tests.browser_smoke import BROWSER

D = Path(__file__).parent
schema = 'tltn_extra_' + uuid.uuid4().hex

with closing(db.get_db()) as root:
    root.autocommit = True
    root.cursor().execute(sql.SQL('CREATE SCHEMA {}').format(sql.Identifier(schema)))
    db.DB_CONFIG['options'] = '-c search_path=' + schema
    try:
        from backend import main as m, seed
        def runsql(s, args=()):
            with closing(db.get_db()) as c, c, c.cursor() as cur:
                cur.execute('select current_schema() s')
                assert cur.fetchone()['s'] == schema
                cur.execute(s, args)
                if cur.description:
                    return cur.fetchall()

        def offline(*a, **kw):
            raise RuntimeError("offline")

        m.get_gemini_client = offline
        m.call_gemini_json = offline
        m.send_email_smtp = lambda *a, **kw: None
        m.JWT_SECRET = uuid.uuid4().hex + uuid.uuid4().hex
        seed.seed_database()
        runsql("update users set full_name='Khách thử nghiệm',email='demo@example.test',phone='0900000000',address='' where role='customer'")
        runsql("insert into users(full_name,email,password_hash) select 'Người mua thứ hai','demo2@example.test',password_hash from users where role='customer'")

        config = uvicorn.Config(m.app, host='127.0.0.1', port=0, log_level='error', lifespan='off')
        sv = uvicorn.Server(config)
        thread = threading.Thread(target=sv.run, daemon=True)
        thread.start()
        for _ in range(100):
            if sv.started:
                break
            time.sleep(0.05)
        url = "http://127.0.0.1:%s" % sv.servers[0].sockets[0].getsockname()[1]

        def login(email, pwd):
            a = requests.post(url + '/api/auth/login', json=dict(identifier=email, password=pwd), timeout=6)
            a.raise_for_status()
            return {'Authorization': 'Bearer ' + a.json()['token']}

        cust_hdr = login('demo@example.test', '123456')

        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            proc = subprocess.Popen(
                [
                    BROWSER,
                    "--headless",
                    "--disable-gpu",
                    "--disable-background-networking",
                    "--no-first-run",
                    "--remote-debugging-port=0",
                    "--user-data-dir=" + tmp,
                    "about:blank",
                ],
                stderr=subprocess.DEVNULL,
            )
            try:
                port = Path(tmp) / 'DevToolsActivePort'
                for _ in range(100):
                    if port.exists():
                        break
                    time.sleep(0.08)
                tab = next(
                    t for t in requests.get('http://127.0.0.1:' + port.read_text().splitlines()[0] + '/json').json()
                    if t['type'] == 'page'
                )
                ws = connect(tab['webSocketDebuggerUrl'], max_size=25000000)
                ids = count(1)

                def call(method, **params):
                    i = next(ids)
                    ws.send(json.dumps(dict(id=i, method=method, params=params)))
                    while True:
                        msg = json.loads(ws.recv(timeout=15))
                        if msg.get('id') == i:
                            return msg['result']

                def js(expr):
                    r = call('Runtime.evaluate', expression=expr, returnByValue=True, awaitPromise=True)
                    if 'exceptionDetails' in r:
                        raise RuntimeError(r['result'].get('description', '')[:200])
                    return r['result'].get('value')

                def wait(expr):
                    for _ in range(80):
                        if js(expr):
                            return
                        time.sleep(0.08)
                    raise RuntimeError('Timeout: ' + expr)

                def size(w, h):
                    call('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1.6, mobile=False)

                def shot(name, selector=None):
                    time.sleep(0.6)
                    args = {}
                    if selector:
                        box = js('document.querySelector(' + json.dumps(selector) + ')?.getBoundingClientRect().toJSON()')
                        if box and box.get('width', 0) > 10:
                            pad = 14
                            x = max(0, box['x'] - pad)
                            y = max(0, box['y'] - pad)
                            args['clip'] = dict(x=x, y=y, width=box['width'] + 2 * pad, height=box['height'] + 2 * pad, scale=1)
                    (D / (name + '.png')).write_bytes(base64.b64decode(call('Page.captureScreenshot', format='png', **args)['data']))
                    print('Saved screenshot:', name)

                call('Network.enable')
                call('Network.setBlockedURLs', urls=['https://*'])
                lib = D.parent / 'tech_store_lucide_admin.js'
                if lib.exists():
                    call('Page.addScriptToEvaluateOnNewDocument', source=lib.read_text('utf-8'))

                # 1. Storefront: AI Setup Builder (1.500.000đ, gaming-pc) & AI Compare (DAT-11 vs DAT-12)
                size(1340, 840)
                call('Page.navigate', url=url + '/store/')
                wait("document.querySelectorAll('#productGrid article').length > 0")
                time.sleep(0.8)

                # Capture AI Setup Builder modal
                js("window.openAiSetupModal(1500000, 'gaming-pc', true)")
                wait("!!document.querySelector('#addAllComboBtn')")
                time.sleep(0.8)
                shot('setup_builder', '.ai-setup-modal-dialog')
                js("document.querySelector('[data-close-modal=aiComboModal]')?.click()")
                time.sleep(0.4)

                # Capture AI Compare page (DAT-11 vs DAT-12 -> IDs 11 and 12) before order reduces stock
                size(1340, 1085)
                js("history.pushState({ ...(history.state||{}), compareView: { ids: [11, 12] } }, '', location.href); window.dispatchEvent(new PopStateEvent('popstate'));")
                wait("!document.getElementById('aiCompareModal').hidden && document.getElementById('aiCompareBody').innerText.includes('Logitech G102') && document.getElementById('aiCompareBody').innerText.includes('Logitech G304')")
                time.sleep(1.0)
                shot('compare_ai')

                # Create order DA1001 identically to trial2.py (1x DAT-11 pickup COD) and match session timestamp
                r_ord = requests.post(
                    url + '/api/orders',
                    json=dict(
                        customer_name='Khách thử nghiệm',
                        customer_phone='0900000000',
                        customer_email='demo@example.test',
                        delivery_method='pickup',
                        payment_method='cod',
                        items=[dict(product_id=11, quantity=1)],
                    ),
                    headers=cust_hdr,
                    timeout=10,
                )
                r_ord.raise_for_status()
                runsql("update orders set created_at='2026-12-26 23:29:00+07' where order_code='DA1001'")
                print('Created order:', r_ord.json().get('order_code'))

                # 2. Admin O2O Orders management at 1480px width (no horizontal scrollbar clipping!)
                admin_hdr = login('admin@ducanhtech.vn', 'admin123')
                profile = requests.get(url + '/api/auth/me', headers=admin_hdr, timeout=6).json()
                size(1480, 780)
                js("localStorage.clear(); localStorage.setItem('dat_user'," + json.dumps(json.dumps(profile)) + "); localStorage.setItem('dat_token'," + json.dumps(admin_hdr['Authorization'][7:]) + ");")
                call('Page.navigate', url=url + '/store/admin.html#tab-orders')
                wait("!!document.querySelector('[data-tab=orders]')")
                time.sleep(1.5)
                js("document.querySelector('[data-tab=orders]').click()")
                wait("document.body.innerText.includes('DA1001')")
                time.sleep(0.8)
                shot('orders_o2o')

                call('Browser.close')
            finally:
                try:
                    proc.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    proc.terminate()
    finally:
        if 'sv' in globals():
            sv.should_exit = True
            thread.join(6)
        root.cursor().execute(sql.SQL('DROP SCHEMA {} CASCADE').format(sql.Identifier(schema)))
