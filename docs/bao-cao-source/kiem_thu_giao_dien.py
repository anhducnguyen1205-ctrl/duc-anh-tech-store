"""Chạy từ thư mục dự án với một đường dẫn kết quả mới làm đối số.
Ví dụ: py -3 -B docs/bao-cao-source/kiem_thu_giao_dien.py thu-moi
Chỉ dùng PostgreSQL cục bộ. Chặn Gemini, SMTP và tài nguyên HTTPS trên trình duyệt.
"""
import os, sys, threading, uuid, tempfile, time, json, requests, uvicorn, subprocess, base64, traceback
from pathlib import Path
from websockets.sync.client import connect
from contextlib import closing
from itertools import count

sys.path.insert(0, str(Path.cwd()))
from backend import database as db
from psycopg2 import sql
from tests.browser_smoke import BROWSER

from datetime import datetime
D = Path(sys.argv[1]).resolve()
D.mkdir(parents=True,exist_ok=False)
assert db.DB_CONFIG['host'] in ('127.0.0.1','localhost','::1')
os.environ.pop('GEMINI_API_KEY',None)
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
        runsql("update products set stock=32 where id=11")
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
                        try: ok=js(expr)
                        except Exception: ok=False
                        if ok:
                            return
                        time.sleep(0.08)
                    raise RuntimeError('Timeout: ' + expr)

                def size(w, h):
                    call('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1.2, mobile=False)

                def shot(name, selector=None):
                    time.sleep(0.48)
                    args = {}
                    if selector:
                        box = js('document.querySelector(' + json.dumps(selector) + ')?.getBoundingClientRect().toJSON()')
                        if box and box.get('width', 0) > 10:
                            pad = 14
                            x = max(0, box['x'] - pad)
                            y = max(0, box['y'] - pad)
                            args['clip'] = dict(x=x, y=y, width=box['width'] + 2 * pad, height=box['height'] + 2 * pad, scale=1)
                    (D / (name + '.jpg')).write_bytes(base64.b64decode(call('Page.captureScreenshot', format='jpeg', quality=90, **args)['data']))
                    print('Saved screenshot:', name)

                call('Network.enable')
                call('Network.setBlockedURLs', urls=['https://*'])
                lib = Path(os.environ['TEMP']) / 'tech_store_lucide_admin.js'
                if lib.exists():
                    call('Page.addScriptToEvaluateOnNewDocument', source=lib.read_text('utf-8'))


                # Local-only functional evidence. UI actions use actual store controls.
                q=json.dumps
                rows=[]
                def go(page='/store/', ready="document.querySelector('#productGrid article')!=null"):
                    call('Page.navigate',url=url+page)
                    time.sleep(.25)
                    wait("document.readyState==='complete' && ("+ready+")")
                    time.sleep(.23)
                def el(s):
                    return 'document.querySelector('+q(s)+')'
                def click(s):
                    wait('!!'+el(s)+' && !'+el(s)+'.disabled')
                    js(el(s)+'.click()')
                def val(s,v):
                    js(el(s)+'.value='+q(v))
                def change(s,v):
                    val(s,v)
                    assert js(el(s)+'.value')==v, (s,v,js(el(s)+'.innerText'))
                    js(el(s)+".dispatchEvent(new Event('change',{bubbles:true}))")
                def first(s,args=()):return dict(runsql(s,args)[0])
                def stock():
                    return first("select stock from products where id=11")['stock']
                def order(id):
                    return first("""select order_code,status,payment_status,total_amount,shipping_type,delivery_method,refunded,
                     (select sum(quantity) from order_items where order_id=o.id) as quantity,
                     (select count(*) from order_items where order_id=o.id) as lines,
                     (select stock from products where id=11) as stock from orders o where o.id=%s""",(id,))
                def total():
                    return first("""select count(*) as orders,
                      coalesce(sum(total_amount) filter(where payment_status='paid' and not refunded and status!='cancelled'),0) as paid,
                      coalesce(sum(total_amount) filter(where payment_status!='paid' and status!='cancelled' and not refunded),0) as pending from orders""")
                def count_orders():return total()['orders']
                def userinfo():
                    return first("select count(*) as accounts,min(role) as role from users where email='review@example.test'")
                def capture(n,action,expected,ui,data,condition):
                    name='CN%02d'%n
                    shot(name)
                    result={'case':name,'time':datetime.now().astimezone().isoformat(timespec='seconds'),'action':action,'expected':expected,'ui':ui,'db':data,'pass':bool(condition)}
                    print(name, ui,data,condition,flush=True)
                    rows.append(result)
                    (D/'ket-qua.json').write_text(json.dumps(rows,ensure_ascii=False,default=str,indent=2),'utf8')
                    assert condition,name
                def session(hdr):
                    profile=requests.get(url+'/api/auth/me',headers=hdr,timeout=8).json()
                    profile=profile.get('user',profile)
                    js("localStorage.clear();localStorage.setItem('dat_user',"+q(q(profile))+");localStorage.setItem('dat_token',"+q(hdr['Authorization'][7:])+")")
                def customer(hdr=cust_hdr):
                    session(hdr)
                    go()
                    wait("!!document.querySelector('#userMenuBtn')")
                def admin(tab='orders'):
                    session(admin_hdr)
                    go('/store/admin.html',"!document.body.classList.contains('admin-auth-pending') && !!document.querySelector('#opsDialog')")
                    time.sleep(.55)
                    if tab:click('[data-tab='+tab+']')
                    time.sleep(.32)
                def see_detail():
                    if not js("!!document.querySelector('[data-open-detail=\"11\"]')"):click('#loadMoreBtn')
                    click('[data-open-detail="11"]')
                    wait("!!document.querySelector('#detailAddCartBtn')")
                def open_cart(qty=1):
                    for i in range(qty):click('#detailAddCartBtn')
                    js("window.openCartDrawer()")
                    wait("!!document.querySelector('[data-cart-action=increase]')")
                    time.sleep(.5)
                def checkout():
                    click('#proceedCheckoutBtn')
                    wait("!!document.querySelector('#checkoutModal.open')")
                    click('[name=coDeliveryMethod][value=pickup]')
                def reg():
                    click('#loginHeaderBtn')
                    click('#authTabRegister')
                    for k,v in zip(['FullName','Phone','Email','Password'],['Khách Kiểm Thử','0900000011','review@example.test','TestPass123!']): val('#reg'+k,v)
                    click('#registerSubmitBtn')
                def check_state(s,v):
                    wait(el(s)+'.value==='+q(v))
                def osel(n):return '.js-order-status[data-id="'+str(n)+'"]'
                def status(n,v):
                    s=osel(n)
                    wait(el(s)+' && !'+el(s)+'.disabled')
                    change(s,v)
                    if v=='cancelled':click('#confirmOkBtn')
                    time.sleep(.4)
                    check_state(s,v)
                    assert order(n)['status']==v
                def place(pay='cod',delivery='pickup'):
                    payload=dict(customer_name='Khách thử nghiệm',customer_phone='0900000000',delivery_method=delivery,payment_method=pay,items=[dict(product_id=11,quantity=1)])
                    if delivery=='delivery':payload['shipping_address']='Địa chỉ thử nghiệm, Hà Nội'
                    res=requests.post(url+'/api/orders',headers=cust_hdr,json=payload,timeout=8)
                    res.raise_for_status()
                    return first('select max(id) as id from orders')['id']
                def hold():
                    customer()
                    click('#footerOpenShowroomHoldBtn' if js("!!document.querySelector('#footerOpenShowroomHoldBtn')") else '#footerOpenShowroomBtn')
                    click('[data-showroom-tab=booking]')
                    wait("!!document.querySelector('#holdProduct option[value=\"11\"]')")
                    val('#holdFullName','Khách thử nghiệm')
                    val('#holdPhone','0900000000')
                    change('#holdProduct','11')
                    # Use the first available time slot in the next 24 hours.
                    js("document.querySelector('#showroomHoldForm').requestSubmit()")
                    wait("document.querySelector('#showroomHoldFeedback').classList.contains('is-success')")
                    return first('select max(id) as id from showroom_reservations')['id']
                def advice():
                    return first("""select count(distinct r.event_id) as suggested,count(distinct r.event_id) filter(where r.viewed_at is not null) as viewed,
                      count(distinct r.event_id) filter(where r.added_at is not null) as added,
                      count(distinct o.id) filter(where o.status!='cancelled' and not o.refunded) as active,
                      count(distinct o.id) filter(where o.status='completed') as completed from chat_recommendations r
                      left join chat_conversions c on c.event_id=r.event_id and c.product_id=r.product_id left join orders o on c.order_id=o.id""")
                size(1440,900)
                admin_hdr=login('admin@ducanhtech.vn','admin123')
                go()
                customer()
                js("document.querySelector('#datChatToggleBtn').click();document.querySelector('#datChatInput').value='Chuột dưới 500 ngàn';document.querySelector('#datChatForm').requestSubmit()")
                wait("!!document.querySelector('.dat-rec-btn.primary')")
                time.sleep(1)
                shot('chat')
                click('.dat-rec-btn:not(.primary)')
                wait("!!document.querySelector('#detailAddCartBtn')")
                js("if(document.body.classList.contains('dat-chat-open'))document.querySelector('#datChatMinimizeBtn').click()")
                time.sleep(.55)
                shot('detail')
                open_cart()
                checkout()
                time.sleep(.6)
                shot('checkout')
                click('#confirmOrderBtn')
                wait("document.querySelector('#checkoutSuccessView').innerText.includes('DA1001')")
                assert stock()==31 and order(1)['total_amount']==390000
                admin()
                wait("!!document.querySelector('.js-order-status')")
                shot('orders')
                click('[data-tab=advice]')
                time.sleep(.7)
                shot('before')
                before={'order':order(1),'advice':advice()}
                r=requests.post(url+'/api/orders/1/cancel',headers=cust_hdr,timeout=8)
                r.raise_for_status()
                admin('advice')
                time.sleep(.7)
                shot('after')
                after={'order':order(1),'advice':advice()}
                assert list(before['advice'].values())==[1,1,1,1,0] and list(after['advice'].values())==[1,1,1,0,0] and stock()==32
                (D/'DA1001.json').write_text(q(dict(before=before,after=after,http=r.status_code),indent=2),'utf8')
                print('DA1001',before,after)
                js('localStorage.clear()')
                go()
                reg()
                wait("!!document.querySelector('#userMenuBtn')")
                click('#userMenuBtn')
                u=userinfo()
                name=js("document.querySelector('#userDropdown').innerText")
                capture(1,'Đăng ký tài khoản mới','Hiện tên khách và tạo đúng một tài khoản khách.',name,u,'Khách Kiểm Thử' in name and u==dict(accounts=1,role='customer'))
                js('localStorage.clear()')
                go()
                reg()
                wait("!!document.querySelector('#registerErrorBox').innerText")
                msg=js("document.querySelector('#registerErrorBox').innerText")
                capture(2,'Đăng ký lại cùng email','Báo trùng và không tạo thêm tài khoản.',msg,userinfo(),('đã' in msg.lower() or 'tồn tại' in msg.lower()) and userinfo()==u)
                go()
                click('#loginHeaderBtn')
                val('#loginIdentifier','review@example.test')
                val('#loginPassword','TestPass123!')
                click('#loginSubmitBtn')
                wait("!!document.querySelector('#userMenuBtn')")
                click('#userMenuBtn')
                profile=js("JSON.parse(localStorage.getItem('dat_user'))")
                newhdr={'Authorization':'Bearer '+js("localStorage.getItem('dat_token')")}
                capture(3,'Đăng nhập tài khoản mới','Email trong phiên trùng bản ghi đăng ký.',js("document.querySelector('#userDropdown').innerText"),userinfo(),profile['email']=='review@example.test' and profile['role']=='customer' and userinfo()==u)
                js('localStorage.clear()')
                go()
                a=count_orders()
                see_detail()
                open_cart()
                click('#proceedCheckoutBtn')
                wait("!!document.querySelector('#authModal.open')")
                capture(4,'Khách chưa đăng nhập chọn thanh toán','Mở hộp thoại đăng nhập, chưa tạo đơn.',js("document.querySelector('#authModal').innerText.slice(0,145)"),dict(before=a,after=count_orders()),count_orders()==a and js("!!document.querySelector('#loginForm.active')"))
                customer(newhdr)
                go('/store/admin.html',"location.pathname.endsWith('/index.html') && !!document.querySelector('#userMenuBtn')")
                click('#userMenuBtn')
                capture(5,'Mở trang quản trị bằng quyền khách','Trở về cửa hàng, vai trò khách giữ nguyên.',js("location.pathname+' '+document.querySelector('#userDropdown').innerText"),userinfo(),userinfo()==u and not js("!!document.querySelector('#ordersTableBody')"))
                click('#userMenuBtn')
                click('#priceRangeDropdown .cd-trigger')
                click('#priceRangeDropdown [data-value="0-500000"]')
                time.sleep(.9)
                if js("!!document.querySelector('#loadMoreBtn').offsetParent"):click('#loadMoreBtn')
                js("document.querySelector('#catalogHeading').scrollIntoView({block:'center'})")
                actual=js("[...document.querySelectorAll('#productGrid [data-add-cart]')].map(b=>+b.dataset.addCart).sort((a,b)=>a-b)")
                wanted=[dict(x) for x in runsql('select id,price from products where price<=500000 order by id')]
                capture(6,'Chọn bộ lọc Dưới 500k, mở toàn bộ danh sách','Các mã trên giao diện trùng truy vấn giá trên danh mục mẫu.',actual,wanted,actual==[x['id'] for x in wanted] and max(x['price'] for x in wanted)<500000)
                see_detail()
                pr=first("select sku, name,price,stock from products where id=11")
                t=js("document.querySelector('.detail-name').innerText")
                capture(7,'Mở chi tiết DAT-11','Tên, mã và giá khớp danh mục.',t,pr,t==pr['name'] and js("document.body.innerText.includes('DAT-11') && document.body.innerText.includes('390.000')"))
                customer()
                click('#openCartBtn')
                a=count_orders()
                capture(8,'Mở giỏ rỗng','Nút thanh toán bị khóa, không sinh đơn.',js("document.querySelector('#cartDrawer').innerText.slice(0,100)"),dict(before=a,after=count_orders()),js("document.querySelector('#proceedCheckoutBtn').disabled") and count_orders()==a)
                click('#closeCartBtn')
                see_detail()
                open_cart(2)
                shot('CN09-gio')
                cart=js("JSON.parse(localStorage.getItem('dat_cart')).map(p=>[p.id,p.quantity])")
                a=stock()
                checkout()
                click('#confirmOrderBtn')
                wait("document.querySelector('#checkoutSuccessView').innerText.includes('DA1002')")
                o=order(2)
                capture(9,'Thêm DAT-11 hai lần rồi đặt tại quầy','Một dòng số lượng 2, trừ đúng hai chiếc.',cart,dict(initial_stock=a,order=o),cart==[[11,2]] and o['lines']==1 and o['quantity']==2 and stock()==a-2)

                customer()
                see_detail()
                open_cart(2)
                click('#closeCartBtn')
                a=stock()
                runsql('update products set stock=1 where id=11')
                m.invalidate_ai_caches()
                n=count_orders()
                click('#openCartBtn')
                wait("!!document.querySelector('.cart-stock-warning')")
                warn=js("document.querySelector('.cart-stock-warning').innerText")
                capture(10,'Giỏ chứa hai chiếc, giảm tồn còn một rồi mở lại giỏ','Cảnh báo thiếu hàng, khóa thanh toán và không sinh đơn.',warn,dict(stock=stock(),before=n,after=count_orders()),'1' in warn and stock()==1 and count_orders()==n and js("document.querySelector('#proceedCheckoutBtn').disabled"))
                runsql("update products set stock=%s where id=11",(a,))
                m.invalidate_ai_caches()
                runsql("update users set address='Địa chỉ thử nghiệm, Hà Nội' where email='demo@example.test'")
                customer()
                see_detail()
                open_cart()
                click('#proceedCheckoutBtn')
                wait("document.querySelector('#coShipStandardItem input').checked && document.querySelector('#coShipExpressItem input').disabled")
                shot('CN11-giao')
                hide=js("getComputedStyle(document.querySelector('#coShipExpressItem')).display==='none'")
                click('[name=coDeliveryMethod][value=pickup]')
                pickup=js("getComputedStyle(document.querySelector('#coDeliveryFields')).display==='none' && !!document.querySelector('#coPickupNotice').offsetParent")
                shot('CN11-quay')
                original=total()
                click('#confirmOrderBtn')
                wait("document.querySelector('#checkoutSuccessView').innerText.includes('DA1003')")
                o=order(3)
                capture(11,'Chọn giao tiêu chuẩn tới Hà Nội rồi đổi sang nhận tại quầy','Ẩn giao 2 giờ, ghi đúng phương thức nhận tại quầy và không thu phí giao.',dict(express_hidden=hide,pickup=pickup),o,hide and pickup and o['shipping_type']=='showroom_thuduc' and o['total_amount']==390000)
                admin(None)
                wait("!!document.querySelector('#pendingRevenue').innerText")
                t=js("document.querySelector('#kpiRevenueCard').innerText")
                result=total()
                capture(12,'Kiểm tra báo cáo sau khi tạo DA1003 trả tiền tại quầy','Chờ thu tăng 390.000 đồng, thực thu giữ nguyên.',t,dict(before=original,after=result),original['paid']==result['paid'] and result['pending']-original['pending']==390000 and '1.170.000' in t)
                v=place('vietqr','delivery')
                admin()
                status(v,'confirmed')
                opt=js("[..."+el(osel(v))+".options].map(o=>o.value)")
                unpaid=order(v)
                capture(13,'Xác nhận đơn VietQR trước khi nhận tiền','Không có lựa chọn giao hoặc hoàn tất, tiền chưa được xác nhận.',opt,unpaid,'shipping' not in opt and 'completed' not in opt and unpaid['payment_status']!='paid' and js("!!document.querySelector('.js-confirm-payment')"))
                a=total()
                click('.js-confirm-payment[data-id="'+str(v)+'"]')
                click('#confirmOkBtn')
                time.sleep(.8)
                paid=total()
                status(v,'shipping')
                status(v,'completed')
                end=order(v)
                capture(14,'Xác nhận tiền VietQR, giao rồi hoàn tất','Đơn hoàn tất và khoản tiền chỉ ghi nhận một lần.',js(el(osel(v))+".selectedOptions[0].textContent"),dict(before=a,paid=paid,final=total(),order=end),end['payment_status']=='paid' and end['status']=='completed' and paid['paid']==total()['paid']==a['paid']+end['total_amount'] and js(el(osel(v))+".disabled"))
                a=stock()
                customer()
                js("window.openTrackOrderModal('my-orders')")
                click('[data-ask-cancel="3"]')
                click('[data-confirm-cancel="3"]')
                time.sleep(.8)
                ord3=order(3)
                capture(15,'Khách hủy DA1003 đang chờ xác nhận','Đơn bị hủy, không còn nút hủy, trả lại một chiếc.',js("document.querySelector('#trackOrderModal').innerText.slice(0,350)"),dict(initial_stock=a,order=ord3),ord3['status']=='cancelled' and stock()==a+1 and not js("!!document.querySelector('[data-ask-cancel=\"3\"]')") and js("document.querySelector('#trackOrderModal').innerText.includes('Đã hủy')"))
                p=place()
                admin()
                status(p,'confirmed')
                options=js("[..."+el(osel(p))+".options].map(o=>o.value)")
                status(p,'completed')
                capture(16,'Hoàn tất đơn tại quầy','Không có bước đang giao và khóa trạng thái sau hoàn tất.',options,order(p),'shipping' not in options and order(p)['status']=='completed' and js(el(osel(p))+".disabled"))
                a=stock()
                i=hold()
                b=stock()
                shot('CN17-tao')
                runsql("update showroom_reservations set expires_at=now()-interval '1 minute' where id=%s",(i,))
                m.commerce.expire(m.get_db,m.invalidate_ai_caches)
                c=stock()
                m.commerce.expire(m.get_db,m.invalidate_ai_caches)
                admin('reservations')
                def rsel(i):return '.js-reservation-status[data-id="'+str(i)+'"]'
                def holdstat(i):return first("select id,status,product_id from showroom_reservations where id=%s",(i,))
                check_state(rsel(i),'Hết hạn')
                capture(17,'Giữ một chiếc, đặt hạn về quá khứ và quét hai lần','Phiếu hết hạn, tồn phục hồi đúng một lần.',js(el(rsel(i))+".value"),dict(stock=[a,b,c,stock()],hold=holdstat(i)),a==c==stock() and b==a-1 and holdstat(i)['status']=='Hết hạn' and js(el(rsel(i))+".disabled"))
                i=hold()
                b=stock()
                admin('reservations')
                change(rsel(i),'Đã đến Cửa hàng')
                time.sleep(.7)
                capture(18,'Đánh dấu khách đã đến thử hàng','Khóa phiếu và trả lại một chiếc vào tồn.',js(el(rsel(i))+".value"),dict(stock=[a,b,stock()],hold=holdstat(i)),stock()==a and b==a-1 and holdstat(i)['status']=='Đã đến Showroom' and js(el(rsel(i))+".disabled"))
                customer()
                js("window.openTrackOrderModal('my-orders')")
                sf='[data-service="'+str(p)+'"]'
                wait('!!'+el(sf))
                js(el(sf)+".closest('details').querySelector('summary').click()")
                change(sf+' select','refund')
                val(sf+' input','Hoàn toàn bộ đơn thử nghiệm')
                click(sf+' button')
                time.sleep(.8)
                admin(None)
                click('#operationsBtn')
                wait("!!document.querySelector('#serviceQueue button')")
                shot('CN19-cho')
                a=stock()
                before=total()
                # Accept both standard browser prompts for the simulated refund and restocking.
                js("window.confirm=()=>true")
                click('#serviceQueue button')
                wait("!document.querySelector('#serviceQueue button') && document.querySelector('#serviceQueue').innerText.includes('Đã xử lý')")
                after=total()
                req=first("select order_id,kind,status from service_requests where order_id=%s",(p,))
                capture(19,'Yêu cầu hoàn tiền, duyệt và nhập lại hàng thử','Đóng yêu cầu, loại khoản đã hoàn khỏi thực thu, trả kho một chiếc.',js("document.querySelector('#serviceQueue').innerText"),dict(before=before,initial_stock=a,after=after,order=order(p),service=req),order(p)['refunded'] and req['status']=='resolved' and stock()==a+1 and before['paid']-after['paid']==order(p)['total_amount'])
                a=stock()
                admin()
                status(2,'cancelled')
                click('#operationsBtn')
                wait("document.querySelectorAll('#opsContent details').length>=4")
                js("for(const d of document.querySelectorAll('#opsContent details')) if(d.querySelector('summary').textContent.includes('Nhập xuất kho')) {d.open=true;d.scrollIntoView()}")
                time.sleep(.5)
                actor=first("select id from users where role='admin'")['id']
                log=first("select actor,record_id,before_qty,after_qty from activity_log where entity='products' and record_id=11 and actor=%s order by id desc limit 1",(actor,))
                t=js("[...document.querySelectorAll('#opsContent details')].find(e=>e.open&&e.innerText.includes('Nhập xuất kho')).querySelector('tbody tr').innerText")
                capture(20,'Quản trị viên hủy đơn hai chiếc DA1002, xem nhật ký kho','Đúng người thao tác, tồn tăng hai chiếc.',t,dict(initial_stock=a,order=order(2),log=log,admin=actor),order(2)['status']=='cancelled' and stock()==a+2 and log['before_qty']==a and log['after_qty']==stock() and 'G102' in t)
                assert len(rows)==20 and all(r['pass']for r in rows)
                print('HTTP+Chrome+PostgreSQL: all',len(rows))

                call('Browser.close')
            except Exception:
                traceback.print_exc()
                if 'js' in locals():
                    try:
                        print(js("document.body.innerText.slice(-600)"))
                        shot('error')
                    except Exception: pass
                raise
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


