"""PostgreSQL integration tests. No committed changes, emails or external AI calls."""
import asyncio
import json
import time
import unittest
from datetime import datetime
from unittest.mock import patch
from uuid import uuid4

from backend import main as m, operations


class Transaction:
    """App commits are savepoint releases within an isolated, rolled-back schema."""
    def __init__(self, db, actor=None):
        self.cursor = db.cursor
        with self.cursor() as cur:
            cur.execute("SAVEPOINT app_request")
            cur.execute("SELECT set_config('shop.actor',%s,true)", (str(actor["id"]) if actor else "",))

    def commit(self):
        pass

    def rollback(self):
        self.cursor().execute("ROLLBACK TO SAVEPOINT app_request")

    def close(self):
        self.cursor().execute("RELEASE SAVEPOINT app_request")

    def __enter__(self):
        return self

    def __exit__(self, error, *args):
        if error:
            self.rollback()


class Shop(unittest.TestCase):
    def setUp(self):
        db = m.get_db()
        self.addCleanup(db.close)
        self.addCleanup(db.rollback)
        self.q = db.cursor()
        schema = "trial_" + uuid4().hex
        self.q.execute(f"CREATE SCHEMA {schema}; SET LOCAL search_path={schema}")
        self.enterContext(patch.object(m, "get_db", lambda actor=None: Transaction(db, actor)))
        self.enterContext(patch.object(m, "call_gemini_json", side_effect=RuntimeError("offline")))
        m.invalidate_ai_caches()
        m.init_db()
        self.q.execute("""INSERT INTO products(name,category,price,stock) VALUES
            ('Mouse','chuot-lot-chuot',200000,2), ('Keyboard','ban-phim-co',300000,1)""")
        self.user = dict(id=1,role="customer",email="test@example.test",full_name="Test")
        self.admin = dict(id=2,role="admin")
        self.q.execute("""INSERT INTO users(full_name,email,password_hash) VALUES('Test','test@example.test','demo')""")
        self.handlers = {r.name:r.endpoint for r in operations.router(m.get_db, m.get_current_user,
                         m.require_admin, m.invalidate_ai_caches).routes}

    def order(self, **kwargs):
        data = dict(customer_name="Test", customer_phone="0900000000", shipping_address="Hà Nội",
                    items=[dict(product_id=1,quantity=1)])
        return m.create_order(m.OrderCreateRequest(**(data | kwargs)), m.BackgroundTasks(), self.user)

    def change(self, state):
        return m.admin_update_order_status(1,m.OrderStatusUpdateRequest(status=state),self.admin)

    def stock(self):
        self.q.execute("SELECT stock FROM products WHERE id=1")
        return self.q.fetchone()["stock"]

    def hold(self):
        return m.create_showroom_reservation(m.ShowroomReservePayload(
            customer_name="Demo", phone="0900000000",product_name="wrong", product_id=1))

    def reject(self, code, fn, *args, **kwargs):
        with self.assertRaises(m.HTTPException) as error:
            fn(*args, **kwargs)
        self.assertEqual(error.exception.status_code, code)

    def register(self):
        return m.register_user(m.RegisterRequest(full_name="Test User",email="new@example.test",
                                               phone="0912345678",password="Example123!"))

    def guest_code(self, email="guest@example.test", phone="0912345678", order_code=""):
        with patch.object(m, "send_email_smtp", return_value=True) as send:
            response = m.request_guest_code(m.guest.RequestCode(email=email,phone=phone,order_code=order_code))
        otp = send.call_args.args[3].split(" là ")[1][:6]
        return m.guest.VerifyCode(challenge=response["challenge"],code=otp)

    def guest_token(self, **kwargs):
        return m.verify_guest_code(self.guest_code(**kwargs))["token"]

    def guest_buy(self, token, **kwargs):
        payload = m.OrderCreateRequest(**(dict(customer_name="Khách", customer_phone="+84 912345678",
                    customer_email="Guest@example.test",delivery_method="pickup",
                    items=[dict(product_id=1,quantity=1)]) | kwargs))
        return m.create_order(payload,m.BackgroundTasks(),dict(role="guest",id=None,access=token))

    def test_guest_otp_limits_and_expiry(self):
        self.reject(400,self.guest_code,phone="123")
        with patch.object(m,"send_email_smtp",return_value=False):
            self.reject(503,m.request_guest_code,m.guest.RequestCode(email="guest@example.test",phone="0912345678"))
        code = self.guest_code()
        self.reject(429,self.guest_code)
        wrong = code.model_copy(update={"code":"000000" if code.code!="000000" else "111111"})
        for _ in range(5):
            self.reject(400,m.verify_guest_code,wrong)
        self.reject(400,m.verify_guest_code,code)
        code = self.guest_code(email="guest2@example.test")
        self.q.execute("UPDATE guest_access SET expires_at=now()-interval '1 minute'")
        self.reject(400,m.verify_guest_code,code)
        self.assertEqual(self.stock(),2)

    def test_guest_checkout_binds_contact_retries_and_stock(self):
        self.make_kit()
        code = self.guest_code()
        token = m.verify_guest_code(code)["token"]
        self.reject(400,m.verify_guest_code,code)
        self.reject(401,self.guest_buy,token,customer_email="someone@example.test")
        self.reject(401,self.guest_buy,token,customer_phone="0912345677")
        self.reject(409,self.guest_buy,token,expected_total=0)
        self.assertEqual(self.stock(),2)
        order = self.guest_buy(token,items=[dict(product_id=4,quantity=1)])
        self.reject(401,self.guest_buy,token)
        self.assertEqual(self.stock(),1)
        self.assertEqual(m.get_my_orders(self.user),[])
        actor = m.guest.actor(m.get_db,token)
        self.assertEqual([o["id"] for o in m.get_my_orders(actor)],[order["order_id"]])
        self.reject(403,m.cancel_order,order["order_id"],self.user)
        m.cancel_order(order["order_id"],actor)
        self.assertEqual(self.stock(),2)
        self.assertEqual(m.get_product_detail(4)["stock"],1)

    def test_guest_lookup_one_order_only_and_vietqr(self):
        token = self.guest_token()
        first = self.guest_buy(token,payment_method="vietqr")
        other = self.order()
        self.reject(400,self.guest_token,email="another@example.test",order_code=first["order_code"])
        self.reject(400,self.guest_token,email=self.user["email"],order_code=other["order_code"])
        lookup = self.guest_token(order_code=first["order_code"])
        self.reject(401,self.guest_buy,lookup)
        actor = m.guest.actor(m.get_db,lookup,first["order_id"])
        self.reject(403,m.guest.actor,m.get_db,lookup,other["order_id"])
        self.reject(403,m.get_order_payment_status,other["order_id"],actor)
        self.reject(403,m.cancel_order,other["order_id"],actor)
        self.assertTrue(m.get_my_orders(actor)[0]["vietqr_url"])
        m.confirm_order_transfer(first["order_id"],actor)
        self.assertEqual(m.get_order_payment_status(first["order_id"],actor)["payment_status"],"pending_verification")
        self.q.execute("UPDATE guest_access SET expires_at=now()-interval '1 minute'")
        self.reject(401,m.guest.actor,m.get_db,lookup)

    def test_guest_after_sales_and_explicit_account_link(self):
        token = self.guest_token(email=self.user["email"])
        order = self.guest_buy(token,customer_email=self.user["email"])
        actor = m.guest.actor(m.get_db,token)
        self.change("confirmed")
        self.change("completed")
        req = operations.ServiceRequest(kind="refund",reason="Test")
        self.reject(409,self.handlers["request_service"],order["order_id"],req,self.user)
        self.handlers["request_service"](order["order_id"],req,actor)
        self.assertEqual(m.get_my_orders(actor)[0]["service_status"],"pending")
        self.reject(403,m.guest.claim,m.get_db,token,dict(id=1,email="other@example.test"))
        m.guest.claim(m.get_db,token,self.user)
        self.reject(401,m.guest.actor,m.get_db,token)
        self.assertEqual(m.get_my_orders(self.user)[0]["order_code"],order["order_code"])

    def test_guest_pending_limit(self):
        self.q.execute("UPDATE products SET stock=5 WHERE id=1")
        for i in range(3):
            email = f"buyer{i}@example.test"
            self.guest_buy(self.guest_token(email=email),customer_email=email)
        token = self.guest_token()
        self.reject(429,self.guest_buy,token)
        self.assertEqual(self.stock(),2)

    def test_product_warranty_admin_and_comparison(self):
        attrs = dict(name="DareU", category="ban-phim-co", price=450000, specs=["Bảo hành: 6 tháng"])
        for wrong in (-1, 1.5, "24", True, 32768):
            with self.assertRaises(ValueError):
                m.ProductPayload(**attrs, warranty_months=wrong)
        with self.assertRaises(ValueError):
            m.ProductPayload(**attrs, warranty_months=12, warranty_test_days=7)
        with self.assertRaises(ValueError):
            m.ProductPayload(**attrs, warranty_test_days=0)
        payload = m.ProductPayload(**attrs, warranty_months=24)
        created = m.admin_create_product(payload, self.admin)["product"]
        pid = created["id"]
        self.assertEqual(created["warranty"], "24 tháng")
        self.assertEqual(m._compare_spec_values(created, "keyboard")["warranty"], "24 tháng")
        for change, term in [({}, "24 tháng"), ({"warranty_months": 0}, "Không bảo hành"),
                             ({"warranty_test_days": 7}, "Bao test 7 ngày"),
                             ({"warranty_months": 12}, "12 tháng"), ({"warranty_months": None}, None)]:
            m.admin_update_product(pid, m.ProductPayload(**attrs, **change), self.admin)
            self.assertEqual(m.get_product_detail(pid)["warranty"], term)

    def test_warranty_snapshot_in_order_and_mail(self):
        self.q.execute("UPDATE products SET warranty_months=24 WHERE id=1")
        tasks = m.BackgroundTasks()
        result = m.create_order(m.OrderCreateRequest(
            customer_name="Test", customer_phone="0900000000", customer_email=self.user["email"],
            shipping_address="Hà Nội", items=[dict(product_id=1,quantity=1,warranty_months=99)]
        ), tasks, self.user)
        self.q.execute("UPDATE products SET warranty_months=6 WHERE id=1")
        for orders in (m.get_my_orders(self.user), m.admin_get_orders(None,None,self.admin),
                       m.track_orders(result["order_code"],self.user)):
            item = orders[0]["items"][0]
            self.assertEqual(item["warranty_snapshot"], "Bảo hành 24 tháng")
            self.assertEqual(item["warranty"]["months"], 24)
            self.assertEqual(item["warranty"]["status"], "pending")
            self.assertEqual(item["warranty"]["label"], "Bảo hành 24 tháng · Tự kích hoạt khi nhận hàng")
        for body in tasks.tasks[0].args[2:]:
            self.assertIn("Bảo hành 24 tháng", body)
        self.q.execute("UPDATE order_items SET warranty_snapshot=NULL")
        item_after = m.get_my_orders(self.user)[0]["items"][0]
        self.assertIsNone(item_after["warranty_snapshot"])
        self.assertEqual(item_after["warranty"]["months"], 6)

    def test_kit_warranty_follows_parts_until_purchase(self):
        self.make_kit()
        self.q.execute("UPDATE products SET warranty_months=12 WHERE id=1")
        self.q.execute("UPDATE products SET warranty_test_days=7 WHERE id=2")
        self.q.execute("UPDATE products SET warranty_months=24 WHERE id=3")
        payload = m.ProductPayload(name="Combo", category="combo-setup", price=500000, warranty_months=36)
        self.reject(409, m.admin_update_product, 4, payload, self.admin)
        self.order(items=[dict(product_id=4,quantity=1)])
        self.q.execute("UPDATE products SET warranty_months=18 WHERE id=1")
        parts = m.get_product_detail(4)["warranty_parts"]
        self.assertEqual([p["warranty"] for p in parts], ["18 tháng","Bao test 7 ngày","24 tháng"])
        item = m.get_my_orders(self.user)[0]["items"][0]
        stored = item["warranty_snapshot"]
        for term in ("DAT-01) — 12 tháng","DAT-09) — Bao test 7 ngày","DAT-11) — 24 tháng"):
            self.assertIn(term, stored)
        self.assertIsNone(item["warranty"]["months"])
        self.assertEqual(item["warranty"]["label"], "Bảo hành theo chính sách cửa hàng")

    def test_electronic_warranty_status_and_expiry(self):
        from datetime import date
        from backend import warranty as wmod

        # Month-end calendar math
        self.assertEqual(wmod.add_calendar_months(date(2026, 1, 31), 1), date(2026, 2, 28))
        self.assertEqual(wmod.add_calendar_months(date(2024, 1, 31), 1), date(2024, 2, 29))

        # Pending -> completed (active) -> expired -> cancelled (void) + policy fallback
        self.q.execute("UPDATE products SET warranty_months=12 WHERE id=1")
        self.q.execute("UPDATE products SET warranty_months=NULL, specs='[]'::jsonb, description='' WHERE id=2")
        created = self.order(items=[dict(product_id=1, quantity=1), dict(product_id=2, quantity=1)])
        oid = created["order_id"]

        # Pending order across member, track, and admin APIs
        for orders in (
            m.get_my_orders(self.user),
            m.track_orders(created["order_code"], self.user),
            m.admin_get_orders(None, None, self.admin),
        ):
            ord_row = next(o for o in orders if o["id"] == oid)
            by_pid = {it["product_id"]: it["warranty"] for it in ord_row["items"]}
            self.assertEqual(by_pid[1]["status"], "pending")
            self.assertEqual(by_pid[1]["months"], 12)
            self.assertEqual(by_pid[1]["label"], "Bảo hành 12 tháng · Tự kích hoạt khi nhận hàng")
            self.assertEqual(by_pid[2]["status"], "policy")
            self.assertIsNone(by_pid[2]["months"])
            self.assertEqual(by_pid[2]["label"], "Bảo hành theo chính sách cửa hàng")

        # Complete order -> active warranty
        self.q.execute("UPDATE orders SET status='completed' WHERE id=%s", (oid,))
        ord_done = next(o for o in m.get_my_orders(self.user) if o["id"] == oid)
        w1 = next(it["warranty"] for it in ord_done["items"] if it["product_id"] == 1)
        self.assertEqual(w1["status"], "active")
        self.assertIsNotNone(w1["start_date"])
        self.assertIsNotNone(w1["expires_at"])
        self.assertGreaterEqual(w1["remaining_days"], 0)
        self.assertIn("Còn hạn đến", w1["label"])

        # Backdate created_at -> expired warranty
        self.q.execute("UPDATE orders SET created_at='2024-01-31 10:00:00' WHERE id=%s", (oid,))
        ord_old = next(o for o in m.admin_get_orders(None, None, self.admin) if o["id"] == oid)
        w_exp = next(it["warranty"] for it in ord_old["items"] if it["product_id"] == 1)
        self.assertEqual(w_exp["status"], "expired")
        self.assertEqual(w_exp["expires_at"], "2025-01-31")
        self.assertEqual(w_exp["label"], "Hết hạn bảo hành từ 31/01/2025")

        # Cancelled order -> void
        self.q.execute("UPDATE orders SET status='cancelled' WHERE id=%s", (oid,))
        ord_void = next(o for o in m.track_orders(created["order_code"], self.user) if o["id"] == oid)
        for it in ord_void["items"]:
            self.assertEqual(it["warranty"]["status"], "void")
            self.assertEqual(it["warranty"]["label"], "Không áp dụng bảo hành (đơn đã hủy)")

    def test_catalog_warranties_match_original_models_once(self):
        from backend import database
        from backend.seed import PRODUCTS_DATA
        retail = {p["sku"]: p for p in PRODUCTS_DATA if not p.get("components")}
        self.assertEqual(len(retail),48)
        self.assertTrue(all(bool(p.get("warranty_months")) != bool(p.get("warranty_test_days")) for p in retail.values()))
        self.q.execute("UPDATE products SET sku='DAT-01', name=%s WHERE id=1", (retail["DAT-01"]["name"],))
        self.q.execute("UPDATE products SET sku='DAT-02' WHERE id=2")
        database.seed_warranties(self.q)
        self.assertEqual(m.get_product_detail(1)["warranty_months"],24)
        self.assertIsNone(m.get_product_detail(2)["warranty"])
        self.q.execute("UPDATE products SET warranty_months=NULL WHERE id=1")
        database.initialize_storefront(self.q)
        self.assertIsNone(m.get_product_detail(1)["warranty"])

    def test_chat_context_includes_product_warranty(self):
        self.make_kit()
        self.q.execute("UPDATE products SET warranty_months=24 WHERE id=1")
        self.q.execute("UPDATE products SET warranty_test_days=7 WHERE id=2")
        self.q.execute("UPDATE products SET warranty_months=12 WHERE id=3")
        seen = []
        def fake_gemini(prompt, system_instruction="", **kwargs):
            seen.append(system_instruction)
            return {"reply": "**Điểm mạnh nổi bật:** Tốt.\n\n**Phù hợp với ai:** Mọi người.", "ids": []}
        with patch.object(m, "call_gemini_json", side_effect=fake_gemini):
            m.chat_with_ai(m.ChatRequest(message="Bảo hành bao lâu?", product_id=1, stream=False))
            m.chat_with_ai(m.ChatRequest(message="Combo này bảo hành sao?", product_id=4, stream=False))
            m.chat_with_ai(m.ChatRequest(message="Bàn phím nào bảo hành lâu?", stream=False))
        self.assertIn("Bảo hành: Bảo hành 24 tháng.", seen[0])
        self.assertIn("DAT-01) — 24 tháng", seen[1])
        self.assertIn("DAT-09) — Bao test 7 ngày", seen[1])
        self.assertIn("Bao test 7 ngày", seen[2])

    def test_product_seo_routes_meta_sitemap_and_robots(self):
        from fastapi.testclient import TestClient
        from backend import seo

        self.assertEqual(seo.slugify("Bàn phím cơ có dây DareU EK87 v2 — Đen"), "ban-phim-co-co-day-dareu-ek87-v2-den")
        self.q.execute(
            "UPDATE products SET name=%s, image=%s, description=%s, warranty_months=24 WHERE id=1",
            ("Bàn phím cơ DareU EK87 v2", "images/products/DAT-01.jpg", "Phím cơ gọn gàng cho học tập và gaming."),
        )
        detail = m.get_product_detail(1)
        self.assertEqual(detail["slug"], "ban-phim-co-dareu-ek87-v2")
        self.assertEqual(detail["url"], "/store/san-pham/ban-phim-co-dareu-ek87-v2-1")

        client = TestClient(m.app, base_url="https://ducanhtech.vn")

        home = client.get("/store/")
        self.assertEqual(home.status_code, 200)
        self.assertIn('<base href="/store/" />', home.text)
        self.assertIn('<link rel="canonical" href="https://ducanhtech.vn/store/" />', home.text)
        self.assertIn('property="og:image" content="https://ducanhtech.vn/store/images/banner-phim-co.jpg"', home.text)

        redir = client.get("/store/san-pham/sai-slug-1?ref=zalo", follow_redirects=False)
        self.assertEqual(redir.status_code, 301)
        self.assertEqual(redir.headers["location"], "/store/san-pham/ban-phim-co-dareu-ek87-v2-1?ref=zalo")

        short_redir = client.get("/store/san-pham/1", follow_redirects=False)
        self.assertEqual(short_redir.status_code, 301)
        self.assertEqual(short_redir.headers["location"], "/store/san-pham/ban-phim-co-dareu-ek87-v2-1")

        page = client.get("/store/san-pham/ban-phim-co-dareu-ek87-v2-1")
        self.assertEqual(page.status_code, 200)
        self.assertIn("<title>Bàn phím cơ DareU EK87 v2 (DAT-01) — ", page.text)
        self.assertIn("Bảo hành 24 tháng", page.text)
        self.assertIn('<link rel="canonical" href="https://ducanhtech.vn/store/san-pham/ban-phim-co-dareu-ek87-v2-1" />', page.text)
        self.assertIn('property="og:type" content="product"', page.text)
        self.assertIn('property="og:image" content="https://ducanhtech.vn/store/images/products/DAT-01.jpg"', page.text)
        self.assertIn('property="product:price:currency" content="VND"', page.text)
        self.assertIn('"@type": "Product"', page.text)

        missing = client.get("/store/san-pham/khong-ton-tai-999999")
        self.assertEqual(missing.status_code, 404)
        self.assertIn('name="robots" content="noindex, follow"', missing.text)

        robots = client.get("/robots.txt")
        self.assertEqual(robots.status_code, 200)
        self.assertIn("Sitemap: https://ducanhtech.vn/sitemap.xml", robots.text)
        self.assertIn("Disallow: /api/", robots.text)

        sitemap = client.get("/sitemap.xml")
        self.assertEqual(sitemap.status_code, 200)
        self.assertIn("application/xml", sitemap.headers["content-type"])
        self.assertIn("<loc>https://ducanhtech.vn/store/</loc>", sitemap.text)
        self.assertIn("<loc>https://ducanhtech.vn/store/san-pham/ban-phim-co-dareu-ek87-v2-1</loc>", sitemap.text)

    def configure_colors(self, options=None, **changes):
        p = m.get_product_detail(1)
        default = [dict(name=name,stock=1,images=[f"https://example.test/{image}.jpg"])
                   for name,image in [("Trắng xanh","blue"),("Đen","black")]]
        data = dict(name=p["name"],category=p["category"],price=p["price"],
                    expected_stock=p["stock"],color_revision=p["color_revision"],
                    colors=default if options is None else options)
        return m.admin_update_product(1,m.ProductPayload(**(data | changes)),self.admin)["product"]

    def test_color_creation_validation_and_stale_edit(self):
        attrs = dict(name="F75",category="ban-phim-co",price=450000)
        color = dict(name="Đen",stock=3,images=["https://example.test/black.jpg"])
        with self.assertRaises(ValueError):
            m.ProductPayload(**attrs,colors=[dict(color, images=[])])
        self.reject(400,m.admin_create_product,m.ProductPayload(**attrs,colors=[color,dict(color,name=" đen ")]),self.admin)
        p = m.admin_create_product(m.ProductPayload(**attrs,colors=[color]),self.admin)["product"]
        self.assertEqual((p["stock"],p["image"]),(3,color["images"][0]))
        self.reject(400,self.configure_colors,[color])
        p = self.configure_colors()
        self.reject(409,self.configure_colors,expected_stock=3)
        self.reject(409,self.configure_colors,p["colors"],color_revision=0)
        self.reject(409,self.configure_colors,[dict(color,id="a"*32,stock=2)])
        self.reject(409,m.admin_update_product,1,m.ProductPayload(**attrs,stock=9,expected_stock=2),self.admin)
        self.assertEqual(self.stock(),2)
        self.assertEqual(m.admin_update_product(1,m.ProductPayload(**attrs),self.admin)["product"]["colors"],p["colors"])

    def test_legacy_return_needs_color_before_resale(self):
        placed = self.order()
        options = [dict(name=name,stock=n,images=["https://example.test/photo.jpg"])
                   for name,n in [("Xanh",1),("Đen",0)]]
        configured = self.configure_colors(options)
        m.cancel_order(placed["order_id"],self.user)
        product=m.get_product_detail(1)
        self.assertEqual((product["stock"],product["pending_color_stock"]),(1,1))
        self.assertEqual(product["colors"],configured["colors"])
        self.reject(400,self.configure_colors,product["colors"])
        product["colors"][1]["stock"]=1
        assigned=self.configure_colors(product["colors"])
        self.assertEqual((assigned["stock"],assigned["pending_color_stock"]),(2,0))

    def test_color_lines_and_cancel(self):
        p = self.configure_colors()
        a,b = p["colors"]
        row = dict(product_id=1,quantity=1)
        self.reject(409,self.order)
        self.reject(409,self.order,items=[dict(row,color_ids={1:"wrong"})])
        self.reject(409,self.order,items=[dict(row,color_ids={1:a["id"],2:b["id"]})])
        self.reject(409,self.order,items=[dict(row,color_ids={1:a["id"]},quantity=2)])
        self.assertEqual(self.stock(),2)
        placed = self.order(items=[dict(row,color_ids={1:c["id"]}) for c in (a,b)])
        self.assertEqual(self.stock(),0)
        items=m.get_my_orders(self.user)[0]["items"]
        self.assertEqual([i["color_label"] for i in items],["Trắng xanh","Đen"])
        self.assertEqual(items[1]["product_image"],b["images"][0])
        self.reject(409,self.configure_colors,[])
        m.cancel_order(placed["order_id"],self.user)
        self.assertEqual(m.get_product_detail(1)["colors"],p["colors"])

    def test_color_kit_shared_stock_and_refund(self):
        self.make_kit()
        a,b = self.configure_colors()["colors"]
        self.assertEqual(m.get_product_detail(4)["color_parts"][0]["colors"],[a,b])
        kit=dict(product_id=4,quantity=1,color_ids={1:a["id"]})
        self.reject(409,self.order,items=[kit,dict(kit,product_id=1)])
        self.assertEqual(self.stock(),2)
        self.order(delivery_method="pickup",items=[kit,dict(product_id=1,quantity=1,color_ids={1:b["id"]})])
        self.assertEqual(self.stock(),0)
        self.assertIn("Trắng xanh",m.get_my_orders(self.user)[0]["items"][0]["product_name"])
        self.change("confirmed")
        self.change("completed")
        self.handlers["request_service"](1,operations.ServiceRequest(kind="refund",reason="Test"),self.user)
        self.handlers["resolve"](1,operations.Resolution(status="resolved",restock=True),self.admin)
        self.assertEqual(m.get_product_detail(1)["colors"],[a,b])

    def test_color_hold_and_warehouse_receipt(self):
        a,b = self.configure_colors()["colors"]
        self.reject(409,self.hold)
        m.create_showroom_reservation(m.ShowroomReservePayload(customer_name="Demo",phone="0900000000",
                                      product_id=1,color_ids={1:b["id"]}))
        self.assertEqual([c["stock"] for c in m.get_product_detail(1)["colors"]],[1,0])
        self.q.execute("UPDATE showroom_reservations SET expires_at=now()-interval '1 minute'")
        m.commerce.expire(m.get_db,m.invalidate_ai_caches)
        self.assertEqual(m.get_product_detail(1)["colors"],[a,b])
        api = self.retail_api()
        self.reject(409,api["receive"],m.retail.Receipt(ref="test",supplier="Shop",product_id=1,quantity=1,cost=100),self.admin)
        receipt = m.retail.Receipt(ref="colors",supplier="Shop",items=[
            dict(product_id=1,color_id=c["id"],quantity=n,cost=100) for n,c in enumerate([a,b],1)])
        result=api["receive"](receipt,self.admin)
        self.assertEqual(result["stocks"],{1:5})
        self.assertEqual([c["stock"] for c in m.get_product_detail(1)["colors"]],[2,3])
        self.assertIn("Đen",api["receipts"](self.admin)[0]["items"][1]["product_name"])

    def test_low_stock_by_color_and_receipt(self):
        self.make_kit()
        self.q.execute("UPDATE products SET stock=9 WHERE id=1")
        options = [dict(name=name,stock=n,images=[f"https://example.test/{n}.jpg"])
                   for name,n in [("Đen",5), ("Tím",4), ("Kem",0)]]
        black, purple, cream = self.configure_colors(options)["colors"]
        report = m.admin_dashboard("7d",self.admin)
        self.assertEqual(report["kpi"]["low_stock_count"],3)  # 1 mã có màu + 2 mã thường, bỏ combo
        self.assertEqual(report["kpi"]["low_stock_color_count"],2)
        alerts = report["low_stock_products"]
        self.assertEqual([p["id"] for p in alerts],[1,2,3])
        self.assertEqual(alerts[0]["stock"],9)
        self.assertEqual([c["id"] for c in alerts[0]["low_stock_colors"]],[cream["id"],purple["id"]])
        self.assertEqual(alerts[1]["low_stock_colors"],[])

        receipt = m.retail.Receipt(ref="PN-LOW",supplier="Shop",items=[
            dict(product_id=1,color_id=purple["id"],quantity=1,cost=100),
            dict(product_id=1,color_id=cream["id"],quantity=3,cost=100)])
        self.retail_api()["receive"](receipt,self.admin)
        report = m.admin_dashboard("1d",self.admin)
        self.assertEqual(report["kpi"]["low_stock_color_count"],1)
        mouse = next(p for p in report["low_stock_products"] if p["id"] == 1)
        self.assertEqual(mouse["low_stock_colors"],[dict(id=cream["id"],name="Kem",stock=3)])
        self.assertEqual(m.get_product_detail(1)["colors"][0],black)

    def test_low_stock_clear_and_sale(self):
        self.q.execute("UPDATE products SET stock=5")
        report = m.admin_dashboard("7d",self.admin)
        self.assertEqual((report["kpi"]["low_stock_count"],report["kpi"]["low_stock_color_count"]),(0,0))
        self.assertEqual(report["low_stock_products"],[])
        self.order()
        self.assertEqual(m.admin_dashboard("7d",self.admin)["kpi"]["low_stock_count"],1)
        self.change("cancelled")
        self.assertEqual(m.admin_dashboard("7d",self.admin)["low_stock_products"],[])

    def test_product_video(self):
        payload = m.ProductPayload(name="Aula F75", category="ban-phim-co", price=450000,
                                   video_url="https://youtu.be/abcdefghijk?t=2")
        pid = m.admin_create_product(payload, self.admin)["id"]
        self.assertEqual(m.get_product_detail(pid)["video_id"], "abcdefghijk")
        with patch.object(m.videos, "search_reviews", return_value=[{"id":"ABCDEFGHIJK"}]) as search:
            self.assertFalse(m.fill_product_video(pid, self.admin)["updated"])
            search.assert_not_called()
            payload.video_url = ""
            m.admin_update_product(pid, payload, self.admin)
            self.assertTrue(m.fill_product_video(pid, self.admin)["updated"])
            self.assertEqual(m.get_product_detail(pid)["video_id"], "ABCDEFGHIJK")
        payload.video_url = "https://evil.example/watch?v=abcdefghijk"
        self.reject(400, m.admin_update_product, pid, payload, self.admin)

    def test_01_register(self):
        self.assertEqual(self.register()["user"]["role"],"customer")

    def test_02_duplicate(self):
        self.register()
        self.reject(400,self.register)

    def test_03_login(self):
        self.register()
        session = m.login_user(m.LoginRequest(identifier="new@example.test",password="Example123!"))
        self.assertEqual(m._load_user_from_token(session["token"])["email"],"new@example.test")

    def test_bad_phone_does_not_reserve_stock_or_create_order(self):
        for phone in ("abc", "", "090123456", "0123456789", "09123456789", "abc0912345678", "+85912345678"):
            with self.subTest(phone=phone):
                self.reject(400, self.order, customer_phone=phone)
                self.reject(400, m.create_showroom_reservation, m.ShowroomReservePayload(
                    customer_name="Test", phone=phone, product_id=1))
        self.assertEqual(self.stock(), 2)
        self.q.execute("SELECT COUNT(*) AS n FROM orders")
        self.assertEqual(self.q.fetchone()["n"], 0)
        self.order(customer_phone="+84 912-345.678")
        self.q.execute("SELECT customer_phone FROM orders")
        self.assertEqual(self.q.fetchone()["customer_phone"], "0912345678")

    def test_account_phone_normalization_and_conflicts(self):
        signup = m.RegisterRequest(full_name="Customer", email="other@example.test",
                                   phone="abc", password="Example123!")
        self.reject(400, m.register_user, signup)
        profile = m.ProfileUpdateRequest(full_name="Test", phone="abc")
        self.reject(400, m.update_profile, profile, self.user)
        signup.phone = "+84 912 345 678"
        account = m.register_user(signup)["user"]
        self.assertEqual(account["phone"], "0912345678")
        self.reject(400, self.register)
        profile.phone = "84 912.345.678"
        self.reject(400, m.update_profile, profile, self.user)
        self.assertEqual(m.update_profile(profile, account)["user"]["phone"], "0912345678")
        session = m.login_user(m.LoginRequest(identifier="+84 912-345-678", password=signup.password))
        self.assertEqual(session["user"]["id"], account["id"])

    def test_legacy_formatted_phone(self):
        account = self.register()["user"]
        self.q.execute("UPDATE users SET phone='+84 (912) 345-678' WHERE id=%s", (account["id"],))
        self.reject(400, m.register_user, m.RegisterRequest(full_name="Other", email="other@example.test",
                    phone="0912345678", password="Example123!"))
        session = m.login_user(m.LoginRequest(identifier="0912345678", password="Example123!"))
        self.assertEqual(session["user"]["id"], account["id"])

    def test_04_guest(self):
        self.reject(401,m.get_current_user,None)

    def test_05_permissions(self):
        self.reject(403,m.require_admin,self.user)
        promoted = m.admin_update_user_role(1,m.UserRoleUpdateRequest(role="admin"),self.admin)
        self.assertEqual(promoted["user"]["role"],"admin")

    def test_06_catalog(self):
        self.assertEqual(len(m.get_products(None,None,None,None,250000,None,None)),1)

    def test_07_product(self):
        self.assertEqual(m.get_product_detail(1)["name"],"Mouse")

    def test_08_cart_empty(self):
        self.reject(400,self.order,items=[])

    def test_09_merge(self):
        self.order(items=[dict(product_id=1,quantity=1)]*2)
        self.assertEqual(self.stock(),0)

    def test_10_oversell(self):
        self.reject(400,self.order,items=[dict(product_id=1,quantity=3)])
        self.assertEqual(self.stock(),2)

    def test_11_delivery(self):
        self.reject(400,self.order,shipping_type="showroom_thuduc")
        self.reject(400,self.order,delivery_method="pickup",shipping_type="express_2h")
        self.reject(400,self.order,shipping_type="express_2h")
        with patch.object(m.delivery, "datetime") as clock:
            clock.now.return_value = datetime(2026, 12, 28, 19, 29, tzinfo=m.commerce.VN)
            self.order(shipping_type="express_2h",shipping_address="Thủ Đức, TP. Hồ Chí Minh")
            self.reject(400,self.order,shipping_type="express_2h",shipping_address="Xã Cần Giờ, TP.HCM")
            clock.now.return_value = datetime(2026, 12, 28, 19, 30, tzinfo=m.commerce.VN)
            self.reject(400,self.order,shipping_type="express_2h",shipping_address="Thủ Đức, TP.HCM")
        self.assertEqual(self.stock(),1)

    def test_delivery_quote(self):
        for address, allowed in [
            ("123 Đường A, Phường Sài Gòn, TP.HCM (Tầng 2, gọi trước)",True),
            ("Phường 1, Quận 3, Thành phố Hồ Chí Minh",True),
            ("Long Bình, TP. Thủ Đức, TP.HCM",True),
            ("Phường Dĩ An, TP.HCM",True),
            ("Phường An Lạc, TP.HCM",False),
            ("Phường Tân Tạo, TP.HCM",False),
            ("TP. Hồ Chí Minh",False),
            ("Thủ Đức, Hà Nội",False),
        ]:
            self.assertEqual(m.delivery.in_zone(address),allowed,address)
        far_quote = m.delivery.express("Phường An Lạc, TP.HCM", datetime(2026,12,28,10,0,tzinfo=m.commerce.VN))
        self.assertFalse(far_quote["in_zone"])
        self.assertGreater(far_quote["distance_km"], far_quote["max_radius_km"])
        self.assertEqual(far_quote["distance_source"], "ward_estimate")
        self.assertIn("vượt bán kính giao nhanh", far_quote["reason"])
        for hour,minute,expected in [(7,59,False),(8,0,True),(19,29,True),(19,30,False),(23,37,False)]:
            now = datetime(2026,12,28,hour,minute,tzinfo=m.commerce.VN)
            quote = m.delivery.express("Phường Thủ Đức, TP.HCM",now)
            self.assertEqual(quote["available"], expected)
            self.assertEqual(bool(quote["express_by"]), expected)
            self.assertTrue(quote["in_zone"])
            self.assertEqual(quote["distance_km"], 0.0)
            self.assertEqual(quote["max_radius_km"], 15.0)

    def test_delivery_configurable_store_origin_and_radius(self):
        # Moving store origin to District 1 (Ben Thanh) flips An Lac (~12 km) into zone and moves Long Binh (~20+ km) out.
        with patch.dict("os.environ", {"STORE_LAT": "10.7720", "STORE_LNG": "106.6960", "EXPRESS_MAX_RADIUS_KM": "14"}):
            self.assertTrue(m.delivery.in_zone("Phường An Lạc, TP.HCM"))
            self.assertFalse(m.delivery.in_zone("Long Bình, TP. Thủ Đức, TP.HCM"))

    def test_product_delivery_estimate(self):
        with patch.object(m.delivery, "datetime") as clock:
            clock.now.return_value = datetime(2026, 12, 28, 10, 0, tzinfo=m.commerce.VN)
            quote = m.check_express(m.DeliveryCheck(shipping_address="Phường Thủ Đức, TP.HCM"))
            self.assertEqual(quote["express_by"], "2026-12-28T12:00:00+07:00")
            for payload in (m.DeliveryCheck(), m.DeliveryCheck(shipping_address="Phường Tân Tạo, TP.HCM")):
                quote = m.check_express(payload)
                self.assertFalse(quote["available"])
                self.assertFalse(quote["in_zone"])
                self.assertIsNone(quote["express_by"])
                self.assertEqual(quote["standard_from"], "2026-12-30")
                self.assertEqual(quote["standard_to"], "2027-01-01")

    def test_fast_windows_and_midnight(self):
        address = "128 Võ Văn Ngân, TP. Thủ Đức, TP.HCM"
        for day,hour,minute,service,deadline in [
            (31,7,59,"express_morning","2026-12-31T11:00:00+07:00"),
            (31,8,0,"express_2h","2026-12-31T10:00:00+07:00"),
            (31,19,29,"express_2h","2026-12-31T21:29:00+07:00"),
            (31,19,30,"express_morning","2027-01-01T11:00:00+07:00"),
            (31,23,59,"express_morning","2027-01-01T11:00:00+07:00"),
        ]:
            moment = datetime(2026,12,day,hour,minute,tzinfo=m.commerce.VN)
            quote = m.delivery.express(address,moment)
            self.assertEqual(quote["fast_type"],service)
            self.assertEqual(quote["delivery_by"],deadline)
            self.assertGreater(quote["refresh_after_ms"],0)
            for other in ("", "Xã Cần Giờ, TP.HCM", "Thủ Đức, Hà Nội"):
                outside = m.delivery.express(other,moment)
                self.assertIsNone(outside["fast_type"])
                self.assertIsNone(outside["delivery_by"])
        self.assertIn("sáng mai",quote["fast_label"])
        midnight = datetime(2027,1,1,0,0,tzinfo=m.commerce.VN)
        same = m.delivery.express(address,midnight)
        self.assertIn("sáng nay",same["fast_label"])
        self.assertEqual(quote["delivery_by"],same["delivery_by"])

    def test_morning_delivery_order(self):
        address = "128 Võ Văn Ngân, TP. Thủ Đức, TP.HCM"
        order = dict(shipping_address=address,shipping_type="express_morning")
        with patch.object(m.delivery, "datetime") as clock:
            clock.now.return_value = datetime(2026,12,28,22,tzinfo=m.commerce.VN)
            self.reject(400,self.order,shipping_type="express_morning",shipping_address="Phường Tân Tạo, TP.HCM")
            self.reject(400,self.order,**order,delivery_method="pickup")
            self.reject(409,self.order,**order,expected_delivery_date="2026-12-28")
            self.reject(400,self.order,shipping_address=address,shipping_type="express_2h")
            self.assertEqual(self.stock(),2)
            tasks = m.BackgroundTasks()
            payload = m.OrderCreateRequest(**order,customer_name="Test",customer_phone="0900000000",
                expected_delivery_date="2026-12-29",items=[dict(product_id=1,quantity=1)])
            result = m.create_order(payload,tasks,self.user)
            self.assertEqual(result["shipping_fee"],25000)
            self.assertIsNone(result["pickup_expires_at"])
            self.assertIn("11:00 ngày 29/12/2026",tasks.tasks[0].args[3])
            clock.now.return_value = datetime(2026,12,29,8,tzinfo=m.commerce.VN)
            self.reject(400,self.order,**order)
            for orders in (m.get_my_orders(self.user),m.admin_get_orders(None,None,self.admin),
                           m.track_orders(result["order_code"],self.user),m.track_orders(result["order_code"],self.admin)):
                self.assertEqual(orders[0]["shipping_type"],"express_morning")
                self.assertEqual(orders[0]["delivery_by"],result["delivery_by"])
                self.assertIn("11:00 ngày 29/12/2026",orders[0]["fast_label"])
            self.assertEqual(self.stock(),1)

    def test_morning_delivery_guest_before_opening(self):
        token = self.guest_token()
        with patch.object(m.delivery, "datetime") as clock:
            clock.now.return_value = datetime(2026,12,29,6,45,tzinfo=m.commerce.VN)
            result = self.guest_buy(token,delivery_method="delivery",shipping_type="express_morning",
                shipping_address="Phường Thủ Đức, TP.HCM",items=[dict(product_id=1,quantity=1),dict(product_id=2,quantity=1)])
            self.assertEqual(result["shipping_fee"],0)
            self.assertIn("11:00 ngày 29/12/2026",result["fast_label"])
            actor = m.guest.actor(m.get_db,token)
            self.assertEqual(m.get_my_orders(actor)[0]["fast_label"],result["fast_label"])

    def test_rating_without_reviews_and_last_deletion(self):
        self.q.execute("UPDATE products SET rating_avg=5 WHERE id=1")
        self.assertEqual(m.get_product_detail(1)["rating_avg"],0)
        row = m.create_product_review(2,m.ReviewCreateRequest(rating=3,comment="Thử"),self.user)
        ranked = m.get_products(None,None,None,None,None,None,"rating")
        self.assertEqual([p["id"] for p in ranked],[2,1])
        self.assertEqual(ranked[0]["rating_avg"],3)
        m.admin_delete_review(row["review"]["id"], self.admin)
        self.assertEqual(m.get_product_detail(2)["rating_avg"],0)
        m.init_db()
        self.q.execute("SELECT rating_avg FROM products")
        self.assertTrue(all(r["rating_avg"] == 0 for r in self.q.fetchall()))

    def test_search_uses_displayed_sku_without_stored_code(self):
        def find(search):
            return [p["id"] for p in m.get_products(None,None,None,None,None,search,None)]
        self.assertEqual(find("DaT 01"), [1])
        self.assertEqual(find("DAT-99"), [])

    def test_catalog_vietnamese_and_model_search(self):
        from backend.seed import PRODUCTS_DATA
        self.q.execute("DELETE FROM products")
        self.q.executemany("""INSERT INTO products(sku,name,category,price,stock,specs,description)
                           VALUES (%s,%s,%s,%s,%s,%s,%s)""",
                          [(p["sku"],p["name"],p["category"],p["price"],p["stock"],m.Json(p["specs"]),p["description"])
                           for p in PRODUCTS_DATA])
        def find(query, sort=None):
            return [p["sku"] for p in m.get_products(None,None,None,None,None,query,sort)]
        for product in PRODUCTS_DATA:
            self.assertEqual(find(product["sku"]),[product["sku"]])
        for query in (" G-304 ","G304","dat 12","DAT12","Logitech G304"):
            self.assertEqual(find(query)[0],"DAT-12",query)
        self.assertEqual(find("AulaF75")[0],"DAT-03")
        self.assertEqual(find("chuột không dây"),["DAT-12","DAT-13","DAT-15","DAT-16"])
        self.assertEqual(find("chuot   khong day"),find("chuột không dây"))
        self.assertEqual(find("chuột dưới 500k"),["DAT-11"])
        self.assertEqual(find("chuot duoi  500.000đ"),["DAT-11"])
        self.assertEqual(find("chuot khong day duoi 1 trieu"),["DAT-12","DAT-13"])
        self.assertEqual(find("chuot duoi 390k"),[])
        self.assertEqual(find("chuot toi da 390k"),["DAT-11"])
        self.assertEqual(find("sac du phong"),["DAT-31","DAT-32"])
        self.assertEqual(find("chuột không dây","price_desc")[0],"DAT-16")
        self.assertEqual(find("de dung"),["DAT-34"])
        self.assertEqual(find("sac 65 w"),find("sạc 65W"))
        self.assertTrue(find("cáp type c"))
        self.assertEqual(find("type-c"),find("usb-c"))

    def make_kit(self):
        self.q.execute("""UPDATE products SET sku=CASE id WHEN 1 THEN 'DAT-01' ELSE 'DAT-09' END;
            INSERT INTO products(name,sku,category,price,stock) VALUES
            ('Mouse 2','DAT-11','chuot-lot-chuot',150000,2),
            ('Combo','DAT-49','combo-setup',500000,25)""")

    def test_kit_order_shared_parts_and_cancel(self):
        self.make_kit()
        self.assertEqual(m.get_product_detail(4)["stock"],1)
        kit = dict(product_id=4,quantity=1)
        self.reject(409,self.order,items=[kit,dict(product_id=2,quantity=1)])
        self.assertEqual(self.stock(),2)
        self.reject(400,self.order,items=[kit,kit])
        placed = self.order(items=[kit,dict(product_id=1,quantity=1)])
        self.assertEqual(placed["total_amount"],700000)
        self.assertEqual(self.stock(),0)
        self.assertEqual(m.get_product_detail(4)["stock"],0)
        self.reject(409,m.admin_delete_product,2,self.admin)
        m.cancel_order(placed["order_id"],self.user)
        self.assertEqual(self.stock(),2)
        self.assertEqual(m.get_product_detail(4)["stock"],1)
        self.q.execute("DELETE FROM products WHERE id=3")
        self.assertEqual(m.get_product_detail(4)["stock"],0)

    def test_two_kits_share_one_unit(self):
        self.q.executemany("INSERT INTO products(name,sku,category,price,stock) VALUES (%s,%s,%s,300000,1)",
                           [(sku,sku,"combo-setup" if sku in ("DAT-55","DAT-56") else "phu-kien-setup")
                            for sku in ("DAT-55","DAT-56","DAT-23","DAT-36","DAT-37","DAT-38","DAT-40")])
        self.reject(409,self.order,items=[dict(product_id=pid,quantity=1) for pid in (3,4)])
        self.q.execute("SELECT min(stock) FROM products")
        self.assertEqual(self.q.fetchone()["min"],1)
        self.order(items=[dict(product_id=3,quantity=1)])
        self.assertEqual(m.get_product_detail(4)["stock"],0)

    def test_kit_refund_restores_only_its_parts_once(self):
        self.make_kit()
        self.order(delivery_method="pickup",items=[dict(product_id=4,quantity=1)])
        self.change("confirmed")
        self.change("completed")
        self.handlers["request_service"](1,operations.ServiceRequest(kind="refund",reason="Test"),self.user)
        resolution = operations.Resolution(status="resolved",restock=True)
        self.handlers["resolve"](1,resolution,self.admin)
        self.reject(409,self.handlers["resolve"],1,resolution,self.admin)
        self.q.execute("SELECT stock FROM products ORDER BY id")
        self.assertEqual([r["stock"] for r in self.q.fetchall()],[2,1,2,25])

    def test_kit_holds_and_receipts(self):
        self.make_kit()
        receipt = m.retail.Receipt(ref="K",supplier="Demo",product_id=4,quantity=2,cost=100)
        self.reject(409,self.retail_api()["receive"],receipt,self.admin)
        hold=m.ShowroomReservePayload(customer_name="Demo",phone="0900000000",product_id=4)
        m.create_showroom_reservation(hold)
        self.assertEqual(self.stock(),1)
        self.assertEqual(m.get_product_detail(4)["stock"],0)
        m.admin_update_reservation_status(1,m.ReservationStatusUpdatePayload(status="Đã hủy"),self.admin)
        self.assertEqual(self.stock(),2)
        m.create_showroom_reservation(hold)
        self.q.execute("UPDATE showroom_reservations SET expires_at=now()-interval '1 minute'")
        m.commerce.expire(m.get_db,m.invalidate_ai_caches)
        self.assertEqual(self.stock(),2)
        self.assertEqual(m.get_product_detail(4)["stock"],1)

    def test_kit_edits_and_receipts_use_retail_inventory(self):
        self.make_kit()
        details = dict(name="Combo A",category="combo-setup",price=500000)
        self.reject(409,m.admin_update_product,4,m.ProductPayload(**details,stock=30),self.admin)
        updated = m.admin_update_product(4,m.ProductPayload(**details),self.admin)["product"]
        self.assertEqual((updated["stock"],updated["component_ids"]),(1,[1,2,3]))
        receipt = m.retail.Receipt(ref="PART",supplier="Demo",product_id=2,quantity=1,cost=100)
        self.retail_api()["receive"](receipt,self.admin)
        self.assertEqual(m.get_product_detail(4)["stock"],2)

    def test_legacy_kit_order_has_no_new_deadline_or_retail_debit(self):
        self.make_kit()
        self.q.execute("UPDATE products SET sku=NULL WHERE id=4")
        order = self.order(delivery_method="pickup",items=[dict(product_id=4,quantity=1)])
        self.q.execute("UPDATE products SET sku='DAT-49' WHERE id=4")
        self.q.execute("UPDATE orders SET pickup_expires_at=NULL,created_at=now()-interval '3 days'")
        m.init_db()
        m.commerce.expire(m.get_db,m.invalidate_ai_caches)
        self.assertEqual(m.get_my_orders(self.user)[0]["status"],"pending")
        m.cancel_order(order["order_id"],self.user)
        self.q.execute("SELECT stock FROM products ORDER BY id")
        self.assertEqual([r["stock"] for r in self.q.fetchall()],[2,1,2,25])

    def test_pickup_expiry_returns_parts_and_voucher_once(self):
        self.make_kit()
        m.admin_create_voucher(m.VoucherUpsertPayload(code="TEST",discount_value=5000,min_order_value=50000,usage_limit=1),self.admin)
        result = self.order(delivery_method="pickup",items=[dict(product_id=4,quantity=1)],voucher_code="TEST")
        self.assertTrue(result["pickup_expires_at"])
        self.change("confirmed")
        self.q.execute("UPDATE orders SET pickup_expires_at=now()-interval '1 minute'")
        for _ in range(2):
            m.commerce.expire(m.get_db,m.invalidate_ai_caches)
        self.assertEqual(m.get_my_orders(self.user)[0]["status"],"cancelled")
        self.assertEqual(m.get_product_detail(4)["stock"],1)
        self.assertEqual(self.stock(),2)
        self.q.execute("SELECT used_count FROM vouchers WHERE code='TEST'")
        self.assertEqual(self.q.fetchone()["used_count"],0)

    def test_pickup_expiry_protects_transfers(self):
        for status in ("paid","pending_verification"):
            result = self.order(delivery_method="pickup",payment_method="vietqr")
            self.q.execute("UPDATE orders SET payment_status=%s,pickup_expires_at=now()-interval '1 hour' WHERE id=%s",
                           (status,result["order_id"]))
        m.commerce.expire(m.get_db,m.invalidate_ai_caches)
        self.assertEqual(self.stock(),0)
        self.assertTrue(all(r["status"]=="pending" for r in m.get_my_orders(self.user)))

    def test_12_pending(self):
        total = self.order()["total_amount"]
        kpi = m.admin_dashboard("7d",self.admin)["kpi"]
        self.assertEqual((kpi["total_revenue"],kpi["pending_revenue"]),(0,total))

    def test_13_unverified(self):
        self.order(payment_method="vietqr")
        self.reject(409,self.change,"completed")
        self.change("confirmed")
        self.reject(409,self.change,"shipping")

    def test_14_paid(self):
        total = self.order(payment_method="vietqr")["total_amount"]
        m.admin_confirm_order_payment(1,m.BackgroundTasks(),self.admin)
        self.change("shipping")
        self.change("completed")
        self.assertEqual(m.admin_revenue_report("all",self.admin)["summary"]["paid_revenue"],total)

    def test_15_cancel(self):
        self.order()
        m.cancel_order(1,self.user)
        self.reject(400,m.cancel_order,1,self.user)
        self.assertEqual(self.stock(),2)

    def test_16_end_state(self):
        self.order(delivery_method="pickup")
        self.change("confirmed")
        self.reject(409,self.change,"shipping")
        self.change("completed")
        self.reject(409,self.change,"cancelled")
        self.assertEqual(self.stock(),1)

    def test_17_expiry(self):
        self.assertEqual(self.hold()["product_name"],"Mouse")
        self.hold()
        self.reject(409,self.hold)
        self.q.execute("UPDATE showroom_reservations SET expires_at=now()-interval '1 minute'")
        for _ in range(2):
            m.commerce.expire(m.get_db,m.invalidate_ai_caches)
        self.assertEqual(self.stock(),2)

    def test_18_release(self):
        self.hold()
        args = (1,m.ReservationStatusUpdatePayload(status="Đã đến Showroom"),self.admin)
        m.admin_update_reservation_status(*args)
        self.reject(409,m.admin_update_reservation_status,*args)
        self.assertEqual(self.stock(),2)

    def test_19_refund(self):
        self.order(delivery_method="pickup")
        self.change("confirmed")
        self.change("completed")
        req = operations.ServiceRequest(kind="refund",reason="Test")
        self.reject(409,self.handlers["request_service"],1,req,self.admin)
        self.handlers["request_service"](1,req,self.user)
        self.assertEqual(m.get_my_orders(self.user)[0]["service_status"],"pending")
        resolution = operations.Resolution(status="resolved",restock=True)
        self.handlers["resolve"](1,resolution,self.admin)
        self.reject(409,self.handlers["resolve"],1,resolution,self.admin)
        self.assertEqual(self.stock(),2)
        self.assertEqual(m.admin_dashboard("1d",self.admin)["kpi"]["total_revenue"],0)
        for actor in (self.user, self.admin):
            tracked = m.track_orders("DA1001", actor)[0]
            self.assertEqual(tracked, m.get_my_orders(self.user)[0])
            self.assertEqual((tracked["refunded"], tracked["service_status"]), (True, "resolved"))

    def test_20_audit(self):
        self.order()
        self.change("cancelled")
        data = self.handlers["overview"](self.admin)
        self.assertEqual(data["actions"][0]["actor"],2)
        self.assertEqual(data["stock"][0]["after_qty"],2)

    def test_setup(self):
        self.reject(400,m.ai_setup_builder,m.SetupBuilderRequest(use_case="gaming-pc",budget=499999))
        result=m.ai_setup_builder(m.SetupBuilderRequest(use_case="gaming-pc",budget=500000))
        self.assertEqual((result["source"],result["total_price"]),("fallback",500000))

    def test_rating(self):
        reply=m.chat_with_ai(m.ChatRequest(message="tư vấn"))
        rating=operations.Rating(vote=1)
        self.handlers["rate"](reply["event_id"],rating)
        self.reject(409,self.handlers["rate"],reply["event_id"],rating)
        self.assertEqual(self.handlers["overview"](self.admin)["chat"]["positive"],1)

    def test_restart(self):
        self.q.execute("ALTER TABLE products ADD COLUMN stock_quantity int DEFAULT 8")
        self.q.execute("UPDATE products SET stock=0")
        m.init_db()
        self.assertEqual(self.stock(),0)

    def test_cancelled_refund(self):
        self.order(payment_method="vietqr")
        m.admin_confirm_order_payment(1,m.BackgroundTasks(),self.admin)
        self.change("cancelled")
        self.assertEqual(self.stock(),2)
        self.handlers["resolve"](1,operations.Resolution(status="resolved",restock=True),self.admin)
        self.assertEqual(self.stock(),2)
        self.assertTrue(m.admin_get_orders(None,None,self.admin)[0]["refunded"])

    def test_cancelled_transfer_received_once(self):
        self.order(payment_method="vietqr")
        m.confirm_order_transfer(1, self.user)
        m.cancel_order(1, self.user)
        self.assertIsNone(m.get_my_orders(self.user)[0]["vietqr_url"])
        self.assertEqual(self.handlers["overview"](self.admin)["requests"], [])
        self.reject(400, m.admin_confirm_order_payment, 1, m.BackgroundTasks(), self.admin)
        args = (1, m.TransferReconciliation(received=True), self.admin)
        result = m.reconcile_cancelled_transfer(*args)
        self.assertEqual((result["status"], result["payment_status"]), ("cancelled", "paid"))
        self.reject(409, m.reconcile_cancelled_transfer, *args)
        self.assertEqual(len(self.handlers["overview"](self.admin)["requests"]), 1)
        self.assertEqual(m.admin_dashboard("1d",self.admin)["kpi"]["total_revenue"], 0)
        self.handlers["resolve"](1, operations.Resolution(status="resolved",restock=True), self.admin)
        self.assertTrue(m.get_order_payment_status(1,self.user)["refunded"])
        self.assertEqual(self.stock(), 2)

    def test_cancelled_transfer_not_received(self):
        self.order(payment_method="vietqr")
        m.confirm_order_transfer(1, self.user)
        check = m.TransferReconciliation(received=False)
        self.reject(409, m.reconcile_cancelled_transfer, 1, check, self.admin)
        self.assertEqual(self.change("cancelled")["payment_status"], "pending_verification")
        result = m.reconcile_cancelled_transfer(1, check, self.admin)
        self.assertEqual((result["status"], result["payment_status"]), ("cancelled", "unpaid"))
        self.assertIsNone(m.track_orders("DA1001",self.user)[0]["vietqr_url"])
        self.assertEqual(self.handlers["overview"](self.admin)["requests"], [])
        self.assertEqual(self.stock(), 2)

    def test_product_edit_preserves_order_stock(self):
        data = dict(name="Mouse", category="chuot-lot-chuot", price=200000, description="Updated")
        self.order()
        for payload in (m.ProductPayload(**data), m.ProductPayload(**data, stock=2, expected_stock=2)):
            updated = m.admin_update_product(1, payload, self.admin)["product"]
            self.assertEqual((updated["description"], updated["stock"]), ("Updated", 1))
        for extra in (dict(stock=2), dict(stock=4, expected_stock=2)):
            self.reject(409, m.admin_update_product, 1, m.ProductPayload(**data, **extra), self.admin)
        self.assertEqual(self.stock(), 1)
        m.admin_update_product(1, m.ProductPayload(**data, stock=0, expected_stock=1), self.admin)
        self.assertEqual(self.stock(), 0)

    def test_product_deletion_with_active_order(self):
        self.order()
        for status in ("pending", "confirmed", "shipping"):
            if status != "pending":
                self.change(status)
            self.reject(409, m.admin_delete_product, 1, self.admin)
        self.change("cancelled")
        self.assertEqual(self.stock(), 2)
        m.admin_delete_product(1, self.admin)
        self.assertEqual(m.get_my_orders(self.user)[0]["items"][0]["product_name"], "Mouse")

    def test_public_offers_match_checkout(self):
        self.q.execute("""INSERT INTO vouchers(code,discount_value,is_public,starts_at,expires_at,usage_limit,used_count,allowed_email)
            VALUES ('LIVE',10000,true,now()-interval '1 day',now()+interval '1 day',1,0,NULL),
                   ('FUTURE',10000,true,now()+interval '1 day',NULL,1,0,NULL),
                   ('EXPIRED',10000,true,NULL,now()-interval '1 day',1,0,NULL),
                   ('USED',10000,true,NULL,NULL,1,1,NULL),
                   ('PRIVATE',10000,true,NULL,NULL,1,0,'other@example.test')""")
        self.assertEqual([v["code"] for v in m.get_public_vouchers()],["LIVE"])
        for code in ("FUTURE","EXPIRED","USED","PRIVATE"):
            self.reject(400,self.order,voucher_code=code)
        self.assertEqual(self.stock(),2)
        order = self.order(voucher_code="LIVE")
        self.assertEqual(order["discount_amount"],10000)
        self.assertEqual(m.get_public_vouchers(),[])
        m.cancel_order(order["order_id"],self.user)
        self.assertEqual([v["code"] for v in m.get_public_vouchers()],["LIVE"])

    def test_voucher_protected_until_cancel(self):
        payload = m.VoucherUpsertPayload(code="SAVE1", discount_value=10000, min_order_value=100000, usage_limit=1)
        vid = m.admin_create_voucher(payload, self.admin)["id"]
        self.order(voucher_code="SAVE1")
        payload.title = "Still editable"
        self.assertEqual(m.admin_update_voucher(vid, payload, self.admin)["used_count"], 1)
        payload.code = "SAVE2"
        self.reject(409, m.admin_update_voucher, vid, payload, self.admin)
        self.reject(409, m.admin_delete_voucher, vid, self.admin)
        m.cancel_order(1, self.user)
        self.assertEqual(m.admin_update_voucher(vid, payload, self.admin)["used_count"], 0)
        self.order(voucher_code="SAVE2")
        m.admin_update_order_status(2, m.OrderStatusUpdateRequest(status="cancelled"), self.admin)
        self.assertEqual(m.admin_update_voucher(vid, payload, self.admin)["used_count"], 0)
        m.admin_delete_voucher(vid, self.admin)

    def test_demo_staff_accounts(self):
        from backend import seed
        with patch.object(seed, "get_db", m.get_db), patch("backend.update_catalog.update_catalog"):
            seed.seed_database()
        for role in ("sales", "warehouse"):
            login = m.LoginRequest(identifier=role+"@ducanhtech.vn", password=role+"123")
            self.assertEqual(m.login_user(login)["user"]["role"], role)

    def test_chat_stream(self):
        async def collect(response):
            return [json.loads(line) async for line in response.body_iterator]
        with patch.object(m,"get_gemini_client",side_effect=RuntimeError("offline")):
            response = m.chat_with_ai(m.ChatRequest(message="Chuột dưới 300k",stream=True))
            events = asyncio.run(collect(response))
        self.assertEqual(events[-1]["type"],"done")
        self.assertEqual(events[-1]["source"],"fallback")
        self.assertIn("event_id",events[-1])
        self.assertEqual(self.handlers["overview"](self.admin)["chat"]["fallback"],1)
        self.assertEqual(self.conversions()["summary"]["suggested"], 1)
        self.interact(events[-1]["event_id"], 1, "view")
        self.assertEqual(self.conversions()["summary"]["viewed"], 1)

    def recommend(self, *ids, source="gemini"):
        result = dict(source=source, recommended_products=[dict(id=i, name=f"Product {i}") for i in ids])
        return operations.record_chat(m.get_db, result, time.perf_counter())["event_id"]

    def conversions(self, period="30d"):
        return self.handlers["chat_conversion"](period, self.admin)

    def interact(self, event, product_id, action):
        return self.handlers["chat_interaction"](event, m.chat_analytics.Interaction(
            product_id=product_id, action=action))

    def test_chat_conversion_counts_replies_once(self):
        self.assertIsNone(self.conversions()["summary"]["conversion_rate"])
        self.recommend(source="rules")
        first = self.recommend(1, 2)
        self.recommend(1, source="fallback")
        for pid in (1, 1, 2):
            self.interact(first, pid, "view")
            self.interact(first, pid, "cart")
        self.order(items=[dict(product_id=i, quantity=1, chat_event_id=first) for i in (1, 2)])
        data = self.conversions()
        self.assertEqual(data["summary"], dict(chats=3, suggested=2, clicked=1, viewed=1, added=1,
                         converted=1, orders=1, completed=0, conversion_rate=50))
        self.assertEqual(len(data["products"]), 2)
        self.assertEqual([p["orders"] for p in data["products"]], [1, 1])
        self.assertEqual({r["source"]: r["conversion_rate"] for r in data["sources"]},
                         {"gemini":100, "fallback":0, "rules":None})
        self.change("cancelled")
        self.assertEqual(self.conversions()["summary"]["converted"], 0)
        self.assertEqual(self.conversions()["summary"]["added"], 1)

    def test_chat_conversion_mixed_order_and_refund(self):
        a, b = self.recommend(1), self.recommend(2)
        self.interact(a, 1, "cart")
        self.order(delivery_method="pickup",items=[
            dict(product_id=1, quantity=1, chat_event_id=a), dict(product_id=2, quantity=1, chat_event_id=b)])
        self.change("confirmed")
        self.change("completed")
        s = self.conversions()["summary"]
        self.assertEqual((s["viewed"], s["clicked"], s["added"]), (0, 2, 2))
        self.assertEqual((s["converted"],s["orders"],s["completed"],s["conversion_rate"]), (2,1,1,100))
        self.handlers["request_service"](1, operations.ServiceRequest(kind="refund",reason="Test"), self.user)
        self.handlers["resolve"](1, operations.Resolution(status="resolved"),self.admin)
        s = self.conversions()["summary"]
        self.assertEqual((s["orders"],s["converted"],s["completed"]), (0,0,0))

    def test_chat_conversion_ignores_unrelated_and_expired_events(self):
        event = self.recommend(1)
        self.reject(404, self.interact, event, 2, "cart")
        self.reject(404, self.interact, str(uuid4()), 1, "view")
        self.order(items=[dict(product_id=2,quantity=1,chat_event_id=event),
                          dict(product_id=1,quantity=1,chat_event_id="invalid")])
        self.assertEqual(self.conversions()["summary"]["orders"], 0)
        self.q.execute("UPDATE chat_metrics SET created_at=now()-interval '8 days'")
        self.reject(404, self.interact, event, 1, "cart")
        self.order(items=[dict(product_id=1,quantity=1,chat_event_id=event)])
        self.assertEqual(self.conversions("7d")["summary"]["chats"], 0)
        self.assertEqual(self.conversions("30d")["summary"]["suggested"], 1)
        self.assertEqual(self.conversions("all")["summary"]["orders"], 0)
        self.assertEqual(self.stock(), 0)

    def test_chat_conversion_repeated_orders_and_rejected_checkout(self):
        event = self.recommend(1)
        items = [dict(product_id=1,quantity=1,chat_event_id=event)]
        self.reject(409,self.order,items=items,expected_total=1)
        self.assertEqual(self.conversions()["summary"]["orders"], 0)
        self.order(items=items)
        self.order(items=items)
        m.init_db()
        s = self.conversions()["summary"]
        self.assertEqual((s["orders"],s["converted"],s["conversion_rate"]), (2,1,100))

    def test_chat_measurement_failure_does_not_cancel_order(self):
        event = self.recommend(1)
        self.q.execute("ALTER TABLE chat_conversions ADD CHECK (order_id < 0)")
        with self.assertLogs(level="ERROR"):
            order = self.order(items=[dict(product_id=1,quantity=1,chat_event_id=event)])
        self.assertEqual((order["status"],self.stock()), ("pending",1))
        self.assertEqual(self.conversions()["summary"]["orders"], 0)

    def test_hold_invalid(self):
        request = m.ShowroomReservePayload(customer_name="Demo",phone="0900000000",
                                          product_id=44,product_name="Invalid")
        self.reject(409,m.create_showroom_reservation,request)
        request.product_id=1
        request.visit_date="2099-01-01"
        self.reject(400,m.create_showroom_reservation,request)
        self.assertEqual(self.stock(),2)

    def test_setup_catalog_change(self):
        def changed(*args,**kwargs):
            self.q.execute("UPDATE products SET stock=0 WHERE id=1")
            return {"product_ids":[1,2],"reason":"demo"}
        with patch.object(m,"call_gemini_json",side_effect=changed):
            self.reject(409,m.ai_setup_builder,m.SetupBuilderRequest(use_case="gaming-pc",budget=500000))

    def retail_api(self):
        return {route.name: route.endpoint for route in m.retail.router(
            m.get_db, m.get_current_user, m.invalidate_ai_caches).routes}

    def test_receipt_once(self):
        api = self.retail_api()
        receipt = m.retail.Receipt(ref="PN01", supplier="Test", product_id=1, quantity=4, cost=150000)
        self.assertEqual(api["receive"](receipt, self.admin)["stock"], 6)
        self.reject(409, api["receive"], receipt, self.admin)
        self.assertEqual(self.stock(), 6)
        self.assertEqual(len(api["receipts"](self.admin)), 1)

    def test_retail_roles(self):
        routes = m.retail.router(m.get_db,m.get_current_user,m.invalidate_ai_caches).routes
        warehouse = next(r for r in routes if r.name=="receive").dependant.dependencies[0].call
        for role in ["sales","warehouse","customer"]:
            user = {"role":role}
            self.reject(403, m.require_admin, user)
            for permission,allowed in [(m.require_sales,"sales"),(warehouse,"warehouse")]:
                if role == allowed:
                    self.assertEqual(permission(user),user)
                else:
                    self.reject(403,permission,user)

    def test_receipt_multiple_lines(self):
        api = self.retail_api()
        data = m.retail.Receipt(ref="PN02", supplier="Demo", items=[
            dict(product_id=i,quantity=i,cost=100000) for i in (1,2)])
        result = api["receive"](data, self.admin)
        self.assertEqual(result["stocks"], {1:3,2:3})
        row = api["receipts"](self.admin)[0]
        self.assertEqual((row["quantity"],row["total"],len(row["items"])),(3,300000,2))
        self.reject(409,api["receive"],data,self.admin)
        self.assertEqual(self.stock(),3)

    def test_invalid_receipt_no_stock_change(self):
        api = self.retail_api()
        for pid,code in [(1,400),(999,409)]:
            data = m.retail.Receipt(ref="PN03", supplier="Demo", items=[
                dict(product_id=i,quantity=1,cost=100000) for i in (1,pid)])
            self.reject(code,api["receive"],data,self.admin)
        self.assertEqual(self.stock(),2)
        self.assertEqual(api["receipts"](self.admin),[])

    def test_profit_snapshot(self):
        api = self.retail_api()
        self.reject(403,api["stock_profit"],dict(role="warehouse"))
        self.order()
        for cost in (110000,150000):
            api["receive"](m.retail.Receipt(ref=str(cost),supplier="Demo",
                product_id=1,quantity=1,cost=cost), self.admin)
            if cost==110000:
                self.order()
        self.q.execute("UPDATE orders SET status='completed',payment_status='paid'")
        self.assertEqual(dict(api["stock_profit"](self.admin)),
                         dict(missing=1,covered=1,revenue=200000,cost=110000))
        self.q.execute("UPDATE orders SET refunded=true WHERE id=2")
        self.assertEqual(api["stock_profit"](self.admin)["covered"],0)

    def test_combo_costs(self):
        api = self.retail_api()
        self.reject(403, api["combo_costs"], dict(role="warehouse"))
        self.q.execute("""UPDATE products SET sku=CASE id WHEN 1 THEN 'DAT-01' ELSE 'DAT-09' END;
            INSERT INTO products(name,sku,category,price,stock) VALUES
            ('Mouse 2','DAT-11','chuot-lot-chuot',150000,2),
            ('Combo','DAT-49','combo-setup',500000,2)""")
        for pid in (1,2,3):
            self.assertIsNone(api["combo_costs"](self.admin)[0]["cost"])
            api["receive"](m.retail.Receipt(ref=str(pid), supplier="Test",
                product_id=pid,quantity=1,cost=100000),self.admin)
        self.assertEqual(api["combo_costs"](self.admin)[0]["cost"],300000)
        self.order(items=[dict(product_id=4,quantity=2)])
        self.q.execute("UPDATE orders SET status='completed',payment_status='paid',discount_amount=50000")
        dashboard=m.admin_dashboard("7d",self.admin)
        self.assertEqual(dashboard["profit"]["cost"],600000)
        self.assertEqual(sum(p["profit"] for p in dashboard["revenue_by_day"]),350000)

    def test_costs_follow_color_in_kit_and_retail(self):
        self.make_kit()
        blue,black=self.configure_colors()["colors"]
        api=self.retail_api()
        def receive(ref,items):
            api["receive"](m.retail.Receipt(ref=ref,supplier="Test",items=[
                dict(product_id=pid,quantity=2,cost=cost,color_id=color) for pid,color,cost in items
            ]),self.admin)
        receive("first",[(1,blue["id"],80000),(2,None,50000),(3,None,60000)])
        self.assertIsNone(api["combo_costs"](self.admin)[0]["cost"])
        receive("second",[(1,black["id"],90000),(1,blue["id"],70000)])
        costs=api["combo_costs"](self.admin)[0]
        self.assertEqual((costs["cost"],costs["max_cost"]),(180000,200000))
        self.order(items=[dict(product_id=pid,color_ids={1:c["id"]},quantity=1)
                          for pid in (1,4) for c in (blue,black)])
        receive("later",[(1,black["id"],95000)])
        self.q.execute("SELECT estimated_unit_cost FROM order_items ORDER BY id")
        self.assertEqual([x["estimated_unit_cost"] for x in self.q.fetchall()],[70000,90000,180000,200000])
        latest={(r["product_id"],r["color_id"]):r["cost"] for r in api["receipt_costs"](self.admin)}
        self.assertEqual((latest[1,black["id"]],latest[1,blue["id"]]),(95000,70000))

    def test_partial_return_by_color_discount_and_remaining_order(self):
        blue,black=self.configure_colors()["colors"]
        self.retail_api()["receive"](m.retail.Receipt(ref="R",supplier="Test",items=[
            dict(product_id=1,color_id=c["id"],quantity=2,cost=v) for c,v in [(blue,80000),(black,90000)]
        ]),self.admin)
        self.order(items=[dict(product_id=1,color_ids={1:c["id"]},quantity=q) for c,q in [(blue,2),(black,1)]])
        self.q.execute("UPDATE orders SET status='completed',discount_amount=100000,total_amount=500000")
        def request(items):
            return self.handlers["request_service"](1,operations.ServiceRequest(kind="refund",reason="Lỗi",items=items),self.user)
        def resolve(rid,restock=True):
            return self.handlers["resolve"](rid,operations.Resolution(status="resolved",restock=restock),self.admin)
        one=dict(order_item_id=1,quantity=1)
        for invalid in [[one,one],[dict(one,quantity=3)],[dict(one,order_item_id=99)]]:
            self.reject(409,request,invalid)
        self.assertEqual(request([one])["refund_amount"],166666)
        self.reject(409,request,[one])
        self.assertEqual(self.stock(),3)
        resolve(1)
        self.reject(409,resolve,1)
        self.assertEqual([c["stock"] for c in m.get_product_detail(1)["colors"]],[2,2])
        order=m.get_my_orders(self.user)[0]
        self.assertFalse(order["refunded"])
        self.assertEqual((order["total_amount"],order["refunded_amount"]),(500000,166666))
        self.assertEqual([i["returned_quantity"] for i in order["items"]],[1,0])
        self.assertIn(blue["name"],order["service_items"][0]["name"])
        report=m.admin_dashboard("7d",self.admin)
        self.assertEqual(report["kpi"]["total_revenue"],333334)
        self.assertEqual((report["profit"]["revenue"],report["profit"]["cost"]),(333334,170000))
        self.assertEqual(m.admin_revenue_report("all",self.admin)["orders"][0]["total_amount"],333334)
        self.reject(409,request,[dict(one,quantity=2)])
        second=request([dict(one,order_item_id=2)])
        self.assertEqual(second["refund_amount"],166667)
        resolve(second["id"],False)
        self.assertEqual(self.stock(),4)
        last=request(None)
        self.assertEqual(last["refund_amount"],166667)
        resolve(last["id"])
        self.assertTrue(m.get_my_orders(self.user)[0]["refunded"])
        self.assertEqual(self.stock(),5)
        self.reject(409,request,[one])

    def test_partial_return_keeps_shipping_until_last_item(self):
        self.order(items=[dict(product_id=1,quantity=2)])
        self.q.execute("UPDATE orders SET status='completed',total_amount=425000")
        request=operations.ServiceRequest(kind="refund",reason="Lỗi",items=[dict(order_item_id=1,quantity=1)])
        send=self.handlers["request_service"]
        for i,amount in enumerate((200000,225000),1):
            self.assertEqual(send(1,request,self.user)["refund_amount"],amount)
            self.handlers["resolve"](i,operations.Resolution(status="resolved"),self.admin)
        self.assertEqual(m.get_my_orders(self.user)[0]["refunded_amount"],425000)

    def test_receipt_migration(self):
        self.q.execute("""INSERT INTO receipts(ref,supplier,product_id,product_name,quantity,cost,actor)
                          VALUES('OLD','Test',1,'Mouse',2,50000,1)""")
        m.init_db()
        m.init_db()
        self.assertEqual(self.retail_api()["receipts"](self.admin)[0]["total"],100000)
        self.assertEqual(self.stock(),2)

    def test_stale_checkout_total(self):
        self.reject(409, self.order, expected_total=1)
        self.assertEqual(self.stock(), 2)

    def test_catalog_price_without_voucher(self):
        result = self.order(items=[dict(product_id=i,quantity=1) for i in (1,2)])
        self.assertEqual(result["discount_amount"], 0)
        self.assertEqual(result["total_amount"], 500000 + result["shipping_fee"])
        m.cancel_order(result["order_id"],self.user)
        self.assertEqual(self.stock(), 2)

    def test_device_compatibility(self):
        from unittest.mock import Mock
        data = [
            {"id":1,"name":"Keyboard","specs":["Bluetooth 5.0"]},
            {"id":2,"name":"Cáp sạc nhanh Baseus USB-C to C 100W","category_name":"Sạc nhanh & Cáp","specs":["USB-C to C","PD 100W"]},
            {"id":3,"name":"Chuột gaming có dây Logitech G102","category_name":"Chuột","specs":["Kết nối: USB có dây"]},
            {"id":4,"name":"Bàn phím cơ không dây Aula F75","category_name":"Bàn phím cơ","specs":["3 Mode (Bluetooth / 2.4GHz / USB-C)"]},
            {"id":5,"name":"Tai nghe gaming nhét tai HyperX Cloud Earbuds II","category_name":"Âm thanh","specs":["Jack 3.5mm"]},
            {"id":6,"name":"Giá treo màn hình Human Motion T6 Pro","category_name":"Phụ kiện setup","specs":["Hỗ trợ màn hình 17-32 inch","Tải trọng 2-9 kg","Chuẩn VESA 75x75 / 100x100"]},
        ]
        m.discovery._COMPAT_CACHE.clear()
        generate = Mock(side_effect=RuntimeError("offline"))
        api = {r.name:r.endpoint for r in m.discovery.router(lambda **kw:(data,0),generate).routes}
        device = m.discovery.Device(product_id=1,device="Laptop Bluetooth",online=False)
        res = api["compatibility"](device)
        self.assertIn("Bluetooth",res["answer"])
        self.assertEqual(res["status"],"compatible")
        generate.assert_not_called()
        # Default online=True tries Gemini and gracefully falls back to local when offline
        default_res = api["compatibility"](m.discovery.Device(product_id=1,device="Laptop Bluetooth"))
        self.assertEqual(default_res["source"],"local")
        self.assertEqual(generate.call_count, 1)

        # iPhone 13 (Lightning) vs iPhone 15 (USB-C) vs ambiguous "iPhone" on USB-C to C cable
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=2,device="iPhone 13"))["status"],"incompatible")
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=2,device="iPhone 15 Pro"))["status"],"compatible")
        ambig = api["compatibility"](m.discovery.Device(product_id=2,device="iPhone"))
        self.assertEqual(ambig["status"],"need_more_info")
        self.assertIn("Lightning",ambig["answer"])

        # MacBook Air M2 (USB-C only) with wired USB-A mouse vs 3-Mode keyboard
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=3,device="MacBook Air M2"))["status"],"needs_adapter")
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=4,device="MacBook Air M2"))["status"],"compatible")

        # 3.5mm earbuds with iPhone 15 needs adapter
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=5,device="iPhone 15"))["status"],"needs_adapter")

        # Monitor arm checks inch, weight, and VESA
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=6,device="Màn hình 27 inch 5kg VESA 100x100"))["status"],"compatible")
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=6,device="Màn hình 38 inch 12kg"))["status"],"incompatible")
        self.assertEqual(api["compatibility"](m.discovery.Device(product_id=6,device="Màn hình 27 inch"))["status"],"need_more_info")

        # Online Gemini receives verified device profile & returns structured status
        seen_prompts = []
        def fake_gen(prompt):
            seen_prompts.append(prompt)
            return {"status":"incompatible","answer":"iPhone 13 dùng Lightning nên không cắm trực tiếp cáp USB-C to C."}
        api_online = {r.name:r.endpoint for r in m.discovery.router(lambda **kw:(data,0),fake_gen).routes}
        ai_res = api_online["compatibility"](m.discovery.Device(product_id=2,device="iPhone 13",online=True))
        self.assertEqual(ai_res["source"],"gemini")
        self.assertEqual(ai_res["status"],"incompatible")
        self.assertIn("iPhone 13 (Lightning)",seen_prompts[0])

    def test_user_favorites_sync_and_isolation(self):
        api = {r.name: r.endpoint for r in m.retail.router(m.get_db, m.get_current_user, m.invalidate_ai_caches).routes}
        self.assertEqual(api["get_favorites"](self.user), {"product_ids": []})

        # Add, deduplicate, and reject nonexistent product
        self.assertEqual(api["add_favorite"](1, self.user)["product_ids"], [1])
        self.reject(404, api["add_favorite"], 99999, self.user)

        # Sync merges guest/local IDs, ignores invalid IDs, preserves existing
        merged = api["sync_favorites"](m.retail.FavoritesSync(product_ids=[2, 1, 99999, -5]), self.user)
        self.assertEqual(set(merged["product_ids"]), {1, 2})

        # Remove one favorite
        after_del = api["remove_favorite"](1, self.user)
        self.assertEqual(after_del["product_ids"], [2])

        # Isolated per user account
        u2 = self.register()["user"]
        self.assertEqual(api["get_favorites"](u2), {"product_ids": []})
        self.assertEqual(api["add_favorite"](1, u2)["product_ids"], [1])
        self.assertEqual(api["get_favorites"](self.user), {"product_ids": [2]})

    def test_store_funnel_abandonment_metrics(self):
        rec = self.handlers["record_funnel_event"]
        rep = self.handlers["admin_funnel"]
        FE = operations.FunnelEvent
        # S1: view only
        rec(FE(session_id="sess_view_0001", event_type="view_product", product_id=1))
        # S2: view -> add_to_cart (cart abandoned)
        rec(FE(session_id="sess_cart_0002", event_type="view_product", product_id=1))
        rec(FE(session_id="sess_cart_0002", event_type="add_to_cart", product_id=1))
        # S3: view -> add_to_cart -> begin_checkout (checkout abandoned)
        rec(FE(session_id="sess_chk_00003", event_type="view_product", product_id=1))
        rec(FE(session_id="sess_chk_00003", event_type="add_to_cart", product_id=1))
        rec(FE(session_id="sess_chk_00003", event_type="begin_checkout"))
        # S4: full conversion
        rec(FE(session_id="sess_buy_00004", event_type="view_product", product_id=1))
        rec(FE(session_id="sess_buy_00004", event_type="add_to_cart", product_id=1))
        rec(FE(session_id="sess_buy_00004", event_type="begin_checkout"))
        rec(FE(session_id="sess_buy_00004", event_type="purchase", order_id=1))

        data = rep("30d", self.admin)
        self.assertEqual(data["stages"], {"view_product": 4, "add_to_cart": 3, "begin_checkout": 2, "purchase": 1})
        self.assertEqual(data["cart_abandoned"], 1)
        self.assertEqual(data["checkout_abandoned"], 1)
        self.assertEqual(data["cart_abandon_rate"], 33.3)
        self.assertEqual(data["checkout_abandon_rate"], 50.0)
        self.assertEqual(data["overall_conversion_rate"], 25.0)

    def test_sepay_webhook_auto_payment_and_guards(self):
        from starlette.requests import Request

        def make_req(auth_header=""):
            headers = [(b"authorization", auth_header.encode())] if auth_header else []
            return Request({"type": "http", "method": "POST", "path": "/api/webhooks/sepay", "headers": headers})

        created = self.order(payment_method="vietqr", delivery_method="pickup")
        order_id = created["order_id"]
        order_code = created["order_code"]
        amount = created["total_amount"]
        bg = m.BackgroundTasks()

        # 503 when secret is unconfigured
        with patch.dict("os.environ", {"SEPAY_WEBHOOK_SECRET": ""}):
            self.reject(503, m.sepay_payment_webhook, {"id": "tx0"}, make_req("Apikey abc"), bg)

        with patch.dict("os.environ", {"SEPAY_WEBHOOK_SECRET": "sec_test_123"}):
            # 401 on wrong key
            self.reject(401, m.sepay_payment_webhook, {"id": "tx0"}, make_req("Apikey wrong"), bg)

            # Outgoing transfer ignored
            out_res = m.sepay_payment_webhook(
                {"id": "tx_out", "transferType": "out", "transferAmount": amount, "content": order_code},
                make_req("Apikey sec_test_123"), bg,
            )
            self.assertEqual(out_res["status"], "ignored_out")

            # Underpaid transfer does NOT confirm order
            under = m.sepay_payment_webhook(
                {"id": "tx_under", "transferType": "in", "transferAmount": amount - 1000, "content": f"CK {order_code}"},
                make_req("Apikey sec_test_123"), bg,
            )
            self.assertEqual(under["status"], "underpaid")
            self.assertEqual(m.get_my_orders(self.user)[0]["payment_status"], "unpaid")

            # Valid full transfer marks paid & confirmed
            paid = m.sepay_payment_webhook(
                {"id": "tx_ok_1", "transferType": "in", "transferAmount": amount, "content": f"Thanh toan {order_code}"},
                make_req("Apikey sec_test_123"), bg,
            )
            self.assertEqual(paid["status"], "paid")
            self.assertEqual(paid["order_id"], order_id)
            ord_after = m.get_my_orders(self.user)[0]
            self.assertEqual(ord_after["payment_status"], "paid")
            self.assertEqual(ord_after["status"], "confirmed")

            # Duplicate webhook tx ID is idempotent
            dup = m.sepay_payment_webhook(
                {"id": "tx_ok_1", "transferType": "in", "transferAmount": amount, "content": order_code},
                make_req("Apikey sec_test_123"), bg,
            )
            self.assertEqual(dup["status"], "duplicate")

            # Cancelled order is never auto-confirmed
            c2 = self.order(payment_method="vietqr", delivery_method="pickup")
            m.cancel_order(c2["order_id"], self.user)
            canc_res = m.sepay_payment_webhook(
                {"id": "tx_canc", "transferType": "in", "transferAmount": c2["total_amount"], "content": c2["order_code"]},
                make_req("Apikey sec_test_123"), bg,
            )
            self.assertEqual(canc_res["status"], "cancelled_order")

    def test_setup_reason_uses_final_products(self):
        self.q.execute("UPDATE products SET use_cases='[\"gaming-pc\"]'")
        with patch.object(m,"call_gemini_json",return_value={"product_ids":[1,2,999],"reason":"Unknown item"}):
            result=m.ai_setup_builder(m.SetupBuilderRequest(use_case="gaming-pc",budget=500000))
        self.assertEqual(result["source"],"gemini")
        self.assertNotIn("Unknown item",result["reason"])
        self.assertIn("Mouse",result["reason"])

    def test_otp_bruteforce_lockout(self):
        self.q.execute(
            """INSERT INTO otp_codes (email, otp_code, expires_at, is_used)
               VALUES ('test@example.test', '123456', NOW() + INTERVAL '5 minutes', FALSE)"""
        )
        for _ in range(m.MAX_OTP_ATTEMPTS - 1):
            self.reject(400, m.verify_otp, m.VerifyOtpRequest(email="test@example.test", otp_code="000000"))
        # Lần sai thứ MAX_OTP_ATTEMPTS phải khóa mã OTP (HTTP 429)
        self.reject(429, m.verify_otp, m.VerifyOtpRequest(email="test@example.test", otp_code="000000"))
        # Sau khi bị khóa, nhập đúng mã cũ vẫn bị từ chối
        self.reject(400, m.verify_otp, m.VerifyOtpRequest(email="test@example.test", otp_code="123456"))

    def test_rate_limiter_sliding_window(self):
        limiter = m.SlidingWindowRateLimiter()
        self.assertEqual(limiter.check("login:127.0.0.1", 2, 60)[0], True)
        self.assertEqual(limiter.check("login:127.0.0.1", 2, 60)[0], True)
        allowed, retry_after = limiter.check("login:127.0.0.1", 2, 60)
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 1)
        # IP khác không bị ảnh hưởng
        self.assertEqual(limiter.check("login:10.0.0.2", 2, 60)[0], True)

    def test_multiturn_chat_tv01(self):
        self.q.execute(
            """INSERT INTO products(name, category, price, stock, specs) VALUES
               ('Logitech Pebble Bluetooth', 'chuot-lot-chuot', 420000, 5, '["Bluetooth 5.1", "Bấm êm"]'::jsonb),
               ('Chuột Gaming Bluetooth Pro', 'chuot-lot-chuot', 890000, 5, '["Bluetooth 5.0", "2.4GHz"]'::jsonb),
               ('Bàn phím Bluetooth Mini', 'ban-phim-co', 390000, 5, '["Bluetooth 5.0"]'::jsonb)"""
        )
        history = [
            {"role": "user", "content": "Tìm chuột dưới 500 nghìn."},
            {"role": "assistant", "content": "Mình có các mẫu chuột dưới 500.000đ."},
        ]
        result = m.chat_with_ai(m.ChatRequest(message="Chỉ lấy loại Bluetooth.", history=history))
        rec_names = [p["name"] for p in result["recommended_products"]]
        self.assertEqual(rec_names, ["Logitech Pebble Bluetooth"])
        # Nếu hết hàng mẫu phù hợp thì phải báo giới hạn, không gợi ý sai loại hoặc vượt giá
        self.q.execute("UPDATE products SET stock = 0 WHERE name = 'Logitech Pebble Bluetooth'")
        m.invalidate_ai_caches()
        empty = m.chat_with_ai(m.ChatRequest(message="Chỉ lấy loại Bluetooth.", history=history))
        self.assertEqual(empty["source"], "rules")
        self.assertEqual(empty["recommended_products"], [])

    def test_chat_latest_budget_json_and_stream(self):
        self.assertEqual(m.advice.budget_limits("Dưới 1,5 triệu, chuột 16000 DPI"), (1500000, 1499999))
        self.q.execute("""INSERT INTO products(name,category,price,stock) VALUES
            ('Chuột Alpha','chuot-lot-chuot',500000,2), ('Chuột Beta','chuot-lot-chuot',750000,2)""")
        history = [{"role":"user", "content":"Tìm chuột dưới 2 triệu"}]
        async def collect(response):
            return [json.loads(line) async for line in response.body_iterator]
        with patch.object(m, "get_gemini_client", side_effect=RuntimeError("offline")):
            for amount in ("500k", "500 ngàn", "500 nghìn", "500.000đ", "500000"):
                payload = m.ChatRequest(message="Giảm xuống dưới "+amount, history=history)
                self.assertEqual(m.chat_with_ai(payload)["recommended_product_ids"], [1])
            payload.stream = True
            done = asyncio.run(collect(m.chat_with_ai(payload)))[-1]
            self.assertEqual(done["recommended_product_ids"], [1])
        history.append({"role":"user", "content":"Giảm xuống dưới 500k"})
        revised = m.chat_with_ai(m.ChatRequest(message="Nâng lên tối đa 750k",history=history))
        self.assertEqual(set(revised["recommended_product_ids"]), {1, 3, 4})

    def test_chat_combo_requires_two_categories_and_total_budget(self):
        self.q.execute("""UPDATE products SET use_cases='["gaming-pc"]'::jsonb""")
        for message in ("Combo gaming dưới 300k", "Combo gaming dưới 500k"):
            result = m.chat_with_ai(m.ChatRequest(message=message))
            self.assertFalse(result["recommended_products"])
            self.assertIn("hai loại", result["reply"])
        ok = m.chat_with_ai(m.ChatRequest(message="Combo gaming tối đa 500k"))
        self.assertEqual(set(ok["recommended_product_ids"]), {1, 2})

    def test_sku_comparison_and_explicit_bundle_budget(self):
        self.q.execute("""INSERT INTO products(sku,name,category,price,stock) VALUES
            ('DAT-03','Keyboard B','ban-phim-co',450000,1)""")
        compare=m.chat_with_ai(m.ChatRequest(message="So sánh DAT-02 và DAT-03 về kết nối và giá"))
        self.assertEqual(compare["recommended_product_ids"],[2,3])
        self.assertIn("150.000đ",compare["reply"])
        missing=m.chat_with_ai(m.ChatRequest(message="So sánh DAT-02 với DAT-99"))
        self.assertFalse(missing["recommended_products"])
        self.assertIn("DAT-99",missing["reply"])
        for limit,expected in (("dưới 500k",[]),("tối đa 500k",[1,2])):
            request=m.ChatRequest(message="Bàn phím và chuột để học, tổng cộng "+limit)
            self.assertEqual(m.chat_with_ai(request)["recommended_product_ids"],expected)
            async def events():
                request.stream=True
                return [json.loads(line) async for line in m.chat_with_ai(request).body_iterator]
            self.assertEqual(asyncio.run(events())[-1]["recommended_product_ids"],expected)

    def test_clarify_tv04(self):
        result = m.chat_with_ai(m.ChatRequest(message="Tìm giúp mình cáp sạc phù hợp.", history=[]))
        self.assertEqual(result["source"], "rules")
        self.assertEqual(result["recommended_products"], [])
        self.assertIn("đầu kết nối", result["reply"].lower())

    def test_delete_user_guards(self):
        # Không cho tự xóa chính Admin đang đăng nhập
        self.q.execute("INSERT INTO users(id, full_name, email, password_hash, role) VALUES(2, 'Admin', 'admin@example.test', 'demo', 'admin')")
        self.reject(400, m.admin_delete_user, 2, self.admin)
        # Không cho xóa tài khoản đang có đơn hàng chưa hoàn tất
        self.order()
        self.reject(400, m.admin_delete_user, 1, self.admin)
        # Khi đơn đã hủy/hoàn tất thì cho phép xóa và ghi activity_log
        self.change("cancelled")
        res = m.admin_delete_user(1, self.admin)
        self.assertTrue(res["deleted"])
        self.q.execute("SELECT action, label FROM activity_log WHERE entity='users' AND record_id=1")
        log = self.q.fetchone()
        self.assertEqual((log["action"], log["label"]), ("DELETE", "test@example.test"))
        # Không cho xóa Admin cuối cùng
        self.reject(400, m.admin_delete_user, 2, dict(id=99, role="admin"))
