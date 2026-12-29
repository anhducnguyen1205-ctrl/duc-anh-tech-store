"""PostgreSQL connection and migrations."""
import os
import json
import threading
import time
from pathlib import Path

import psycopg2
from psycopg2 import extensions as pg_ext
from psycopg2.pool import ThreadedConnectionPool
from dotenv import load_dotenv
from psycopg2.extras import RealDictCursor

from backend.catalog import parse_json_list
from backend.product_images import managed_image_path, managed_image_url

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"), override=True)

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql://" + DATABASE_URL[len("postgres://"):]

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "database": os.getenv("DB_NAME", "tech_store"),
    "user": os.getenv("DB_USER", "postgres"),
    "password": os.getenv("DB_PASSWORD", "123456789"),
    "port": os.getenv("DB_PORT", "5432"),
}

_POOL_LOCK = threading.Lock()
_DB_POOL = None
_CONN_LAST_USED: dict[int, float] = {}


def _get_pool():
    global _DB_POOL
    if _DB_POOL is None:
        with _POOL_LOCK:
            if _DB_POOL is None:
                _DB_POOL = ThreadedConnectionPool(
                    minconn=1,
                    maxconn=int(os.getenv("DB_POOL_MAX", "10")),
                    dsn=DATABASE_URL,
                    cursor_factory=RealDictCursor,
                    keepalives=1,
                    keepalives_idle=30,
                    keepalives_interval=10,
                    keepalives_count=5,
                )
    return _DB_POOL


class _PooledConnection:
    """Wrapper trả kết nối về ThreadedConnectionPool khi close() hoặc thoát khối with."""

    def __init__(self, pool: ThreadedConnectionPool, conn):
        object.__setattr__(self, "_pool", pool)
        object.__setattr__(self, "_conn", conn)
        object.__setattr__(self, "_released", False)

    def __getattr__(self, name):
        return getattr(self._conn, name)

    def __setattr__(self, name, value):
        setattr(self._conn, name, value)

    def close(self):
        if self._released:
            return
        object.__setattr__(self, "_released", True)
        conn = self._conn
        broken = bool(conn.closed)
        if not broken:
            try:
                status = conn.info.transaction_status
                if status in (pg_ext.TRANSACTION_STATUS_INTRANS, pg_ext.TRANSACTION_STATUS_INERROR):
                    conn.rollback()
            except Exception:
                broken = True
        if broken:
            _CONN_LAST_USED.pop(id(conn), None)
        else:
            _CONN_LAST_USED[id(conn)] = time.monotonic()
        try:
            self._pool.putconn(conn, close=broken)
        except Exception:
            pass

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        try:
            if exc_type is None:
                self._conn.commit()
            else:
                self._conn.rollback()
        finally:
            self.close()
        return False

    def __del__(self):
        try:
            self.close()
        except Exception:
            pass


def _acquire_pooled_conn():
    pool = _get_pool()
    for _ in range(2):
        conn = pool.getconn()
        now = time.monotonic()
        last_used = _CONN_LAST_USED.get(id(conn), 0.0)
        if conn.closed:
            _CONN_LAST_USED.pop(id(conn), None)
            pool.putconn(conn, close=True)
            continue
        # Kiểm tra nhanh nếu kết nối idle quá 45 giây (phòng Neon auto-suspend)
        if last_used and (now - last_used) > 45:
            try:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
                conn.rollback()
            except Exception:
                _CONN_LAST_USED.pop(id(conn), None)
                try:
                    pool.putconn(conn, close=True)
                except Exception:
                    pass
                continue
        return _PooledConnection(pool, conn)
    conn = pool.getconn()
    return _PooledConnection(pool, conn)


def get_db(actor=None):
    if DATABASE_URL:
        conn = _acquire_pooled_conn()
    else:
        conn = psycopg2.connect(**DB_CONFIG, cursor_factory=RealDictCursor)
    if actor:
        with conn.cursor() as cur:
            cur.execute("SELECT set_config('shop.actor', %s, true)", (str(actor["id"]),))
    return conn


def _column_info(cur, table_name: str, column_name: str):
    cur.execute(
        """
        SELECT data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = %s AND column_name = %s
        """,
        (table_name, column_name),
    )
    return cur.fetchone()


def initialize(connect):
    """Khởi tạo bảng và bổ sung các trường còn thiếu khi khởi động."""
    conn = connect()
    cur = conn.cursor()
    try:
        # 1. Bảng users
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                full_name VARCHAR(255) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                phone VARCHAR(30) DEFAULT '',
                address TEXT DEFAULT '',
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(20) NOT NULL DEFAULT 'customer',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30) DEFAULT ''")
        cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT DEFAULT ''")
        cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS address_details JSONB")
        cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'customer'")
        cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP")

        # 2. Bảng otp_codes
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS otp_codes (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) NOT NULL,
                otp_code VARCHAR(6) NOT NULL,
                expires_at TIMESTAMP NOT NULL,
                is_used BOOLEAN NOT NULL DEFAULT FALSE,
                failed_attempts INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute("ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS failed_attempts INTEGER NOT NULL DEFAULT 0")
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_otp_codes_email_created ON otp_codes (LOWER(email), created_at DESC)"
        )

        # 3. Bảng products
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS products (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                category VARCHAR(100) NOT NULL DEFAULT 'phu-kien-setup',
                price INTEGER NOT NULL DEFAULT 0,
                original_price INTEGER NOT NULL DEFAULT 0,
                stock INTEGER NOT NULL DEFAULT 0,
                image VARCHAR(500) DEFAULT '',
                image_url VARCHAR(500) DEFAULT '',
                gallery_images TEXT DEFAULT '[]',
                description TEXT DEFAULT '',
                specs JSONB NOT NULL DEFAULT '[]'::jsonb,
                use_cases JSONB NOT NULL DEFAULT '[]'::jsonb,
                is_featured BOOLEAN NOT NULL DEFAULT FALSE,
                rating_avg DOUBLE PRECISION NOT NULL DEFAULT 0,
                review_count INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS category VARCHAR(100) NOT NULL DEFAULT 'phu-kien-setup'")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS original_price INTEGER NOT NULL DEFAULT 0")
        migrating_stock = not _column_info(cur, "products", "stock")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS stock INTEGER NOT NULL DEFAULT 0")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS image VARCHAR(500) DEFAULT ''")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(500) DEFAULT ''")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS gallery_images TEXT DEFAULT '[]'")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS video_id VARCHAR(11)")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS sku VARCHAR(80)")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS colors JSONB NOT NULL DEFAULT '[]'::jsonb")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS brand VARCHAR(255)")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS highlights JSONB NOT NULL DEFAULT '[]'::jsonb")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT ''")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS use_cases JSONB NOT NULL DEFAULT '[]'::jsonb")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS rating_avg DOUBLE PRECISION NOT NULL DEFAULT 0")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS review_count INTEGER NOT NULL DEFAULT 0")
        cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP")

        # Chuẩn hóa kiểu price -> INTEGER nếu bảng cũ đang là numeric
        price_col = _column_info(cur, "products", "price")
        if price_col and price_col["data_type"] != "integer":
            cur.execute(
                "ALTER TABLE products ALTER COLUMN price TYPE INTEGER USING COALESCE(ROUND(price)::INTEGER, 0)"
            )

        # Chuẩn hóa cột specs -> JSONB nếu bảng cũ đang là text
        specs_col = _column_info(cur, "products", "specs")
        if specs_col is None:
            cur.execute("ALTER TABLE products ADD COLUMN specs JSONB NOT NULL DEFAULT '[]'::jsonb")
        elif specs_col["data_type"] != "jsonb":
            cur.execute(
                """
                UPDATE products
                SET specs = '[]'
                WHERE specs IS NULL OR TRIM(specs) = '' OR LEFT(TRIM(specs), 1) <> '['
                """
            )
            cur.execute(
                """
                ALTER TABLE products
                ALTER COLUMN specs TYPE JSONB
                USING COALESCE(specs::jsonb, '[]'::jsonb)
                """
            )
            cur.execute("ALTER TABLE products ALTER COLUMN specs SET DEFAULT '[]'::jsonb")

        # Đồng bộ dữ liệu cột cũ nếu có (stock_quantity / image_url)
        if migrating_stock and _column_info(cur, "products", "stock_quantity"):
            cur.execute("UPDATE products SET stock = COALESCE(stock_quantity, 0) WHERE stock = 0 AND stock_quantity IS NOT NULL")
        if _column_info(cur, "products", "image_url"):
            cur.execute("UPDATE products SET image = COALESCE(image_url, '') WHERE (image IS NULL OR image = '') AND image_url IS NOT NULL")
            cur.execute("UPDATE products SET image_url = COALESCE(image, '') WHERE (image_url IS NULL OR image_url = '') AND image IS NOT NULL")
        # Discover existing SKU files without rewriting or moving any image.
        cur.execute("SELECT id, to_jsonb(products)->>'sku' AS sku, image, image_url, gallery_images FROM products WHERE colors='[]'::jsonb")
        for product in cur.fetchall():
            if not product.get("image") and not product.get("image_url") and managed_image_path(product).is_file():
                url = managed_image_url(product)
                cur.execute("UPDATE products SET image=%s, image_url=%s WHERE id=%s", (url, url, product["id"]))
            if not parse_json_list(product.get("gallery_images")):
                gallery = [managed_image_url(product, slot) for slot in (2, 3) if managed_image_path(product, slot).is_file()]
                if gallery:
                    cur.execute("UPDATE products SET gallery_images=%s WHERE id=%s", (json.dumps(gallery), product["id"]))

        # 4. Bảng orders
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                order_code VARCHAR(32) UNIQUE,
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                customer_name VARCHAR(255) NOT NULL,
                customer_phone VARCHAR(30) NOT NULL,
                customer_email VARCHAR(255) DEFAULT '',
                delivery_method VARCHAR(30) NOT NULL DEFAULT 'delivery',
                shipping_type VARCHAR(50) NOT NULL DEFAULT 'standard',
                delivery_by TIMESTAMPTZ,
                shipping_address TEXT DEFAULT '',
                payment_method VARCHAR(30) NOT NULL DEFAULT 'cod',
                payment_status VARCHAR(30) NOT NULL DEFAULT 'unpaid',
                voucher_code VARCHAR(50),
                discount_amount INTEGER DEFAULT 0,
                total_amount INTEGER NOT NULL DEFAULT 0,
                status VARCHAR(30) NOT NULL DEFAULT 'pending',
                note TEXT DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_code VARCHAR(32)")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE SET NULL")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email VARCHAR(255) DEFAULT ''")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_method VARCHAR(30) NOT NULL DEFAULT 'delivery'")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_type VARCHAR(50) NOT NULL DEFAULT 'standard'")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_by TIMESTAMPTZ")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method VARCHAR(30) NOT NULL DEFAULT 'cod'")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR(30) DEFAULT 'unpaid'")
        cur.execute("UPDATE orders SET payment_status = 'unpaid' WHERE payment_status IS NULL")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS note TEXT DEFAULT ''")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS voucher_code VARCHAR(50)")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount INTEGER DEFAULT 0")
        cur.execute("ALTER TABLE orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP")

        # Đảm bảo shipping_address cho phép rỗng / nullable khi pickup tại Showroom
        ship_col = _column_info(cur, "orders", "shipping_address")
        if ship_col and ship_col["is_nullable"] == "NO":
            cur.execute("ALTER TABLE orders ALTER COLUMN shipping_address DROP NOT NULL")
            cur.execute("ALTER TABLE orders ALTER COLUMN shipping_address SET DEFAULT ''")

        tot_col = _column_info(cur, "orders", "total_amount")
        if tot_col and tot_col["data_type"] != "integer":
            cur.execute(
                "ALTER TABLE orders ALTER COLUMN total_amount TYPE INTEGER USING COALESCE(ROUND(total_amount)::INTEGER, 0)"
            )

        cur.execute("UPDATE orders SET order_code = 'DA' || (1000 + id)::TEXT WHERE order_code IS NULL")
        cur.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_code_unique ON orders (order_code) WHERE order_code IS NOT NULL"
        )

        # 5. Bảng order_items
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS order_items (
                id SERIAL PRIMARY KEY,
                order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
                product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
                product_name VARCHAR(255) NOT NULL DEFAULT '',
                price INTEGER NOT NULL DEFAULT 0,
                quantity INTEGER NOT NULL
            )
            """
        )
        cur.execute("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_name VARCHAR(255) NOT NULL DEFAULT ''")
        cur.execute("ALTER TABLE order_items ADD COLUMN IF NOT EXISTS price INTEGER NOT NULL DEFAULT 0")

        # Nới lỏng cột unit_price cũ nếu còn tồn tại
        unit_col = _column_info(cur, "order_items", "unit_price")
        if unit_col:
            if unit_col["is_nullable"] == "NO":
                cur.execute("ALTER TABLE order_items ALTER COLUMN unit_price DROP NOT NULL")
            cur.execute("ALTER TABLE order_items ALTER COLUMN unit_price SET DEFAULT 0")
            cur.execute("UPDATE order_items SET price = COALESCE(ROUND(unit_price)::INTEGER, 0) WHERE price = 0 AND unit_price IS NOT NULL")

        # 5b. Bảng vouchers (Hệ thống Mã giảm giá động)
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS vouchers (
                id SERIAL PRIMARY KEY,
                code VARCHAR(50) UNIQUE NOT NULL,
                title VARCHAR(120) DEFAULT '',
                discount_type VARCHAR(20) NOT NULL DEFAULT 'fixed',
                discount_value INTEGER NOT NULL,
                max_discount INTEGER DEFAULT NULL,
                min_order_value INTEGER NOT NULL DEFAULT 0,
                usage_limit INTEGER DEFAULT NULL,
                used_count INTEGER NOT NULL DEFAULT 0,
                starts_at TIMESTAMP DEFAULT NULL,
                expires_at TIMESTAMP DEFAULT NULL,
                is_public BOOLEAN NOT NULL DEFAULT FALSE,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                allowed_email VARCHAR(255) DEFAULT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute("ALTER TABLE vouchers ADD COLUMN IF NOT EXISTS allowed_email VARCHAR(255) DEFAULT NULL")
        cur.execute(
            """
            INSERT INTO vouchers (
                code, title, discount_type, discount_value, max_discount,
                min_order_value, usage_limit, is_public, is_active
            )
            VALUES (
                'DUCANH50K', 'Ưu đãi đăng ký thành viên', 'fixed', 50000, NULL,
                500000, NULL, FALSE, TRUE
            )
            ON CONFLICT (code) DO NOTHING
            """
        )

        # Cho phép xóa product an toàn mà không làm hỏng lịch sử đơn hàng
        cur.execute(
            """
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE table_schema=current_schema() AND table_name = 'order_items' AND constraint_name = 'order_items_product_id_fkey'
                ) THEN
                    ALTER TABLE order_items DROP CONSTRAINT order_items_product_id_fkey;
                    ALTER TABLE order_items
                        ADD CONSTRAINT order_items_product_id_fkey
                        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;
                END IF;
            END $$;
            """
        )

        # Đồng bộ lại tên sản phẩm đầy đủ cho các bản ghi order_items cũ nếu đang lưu tên ngắn/cũ
        cur.execute(
            """
            UPDATE order_items oi
            SET product_name = p.name
            FROM products p
            WHERE oi.product_id = p.id
              AND p.name IS NOT NULL
              AND p.name <> ''
              AND (oi.product_name IS NULL OR oi.product_name = '' OR oi.product_name <> p.name)
            """
        )

        # 6. Bảng reviews
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS reviews (
                id SERIAL PRIMARY KEY,
                product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                user_name VARCHAR(255) NOT NULL,
                rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
                comment TEXT DEFAULT '',
                is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute("CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews (product_id, created_at DESC)")

        # 7. Bảng showroom_reservations (Đăng ký giữ hàng 24h tại Showroom)
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS showroom_reservations (
                id SERIAL PRIMARY KEY,
                customer_name VARCHAR(255) NOT NULL,
                phone VARCHAR(30) NOT NULL,
                product_name VARCHAR(500) NOT NULL,
                visit_date VARCHAR(20),
                time_slot VARCHAR(40),
                status VARCHAR(60) NOT NULL DEFAULT 'Đang giữ 24h',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute("ALTER TABLE showroom_reservations ADD COLUMN IF NOT EXISTS visit_date VARCHAR(20)")
        cur.execute("ALTER TABLE showroom_reservations ADD COLUMN IF NOT EXISTS time_slot VARCHAR(40)")
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_showroom_reservations_created_at ON showroom_reservations (created_at DESC, id DESC)"
        )

        # 8. Bảng newsletter_subscribers (Đăng ký email nhận mã chào mừng 50K dùng 1 lần)
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS newsletter_subscribers (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                coupon_code VARCHAR(50) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        cur.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_newsletter_subscribers_email_lower ON newsletter_subscribers (LOWER(email))"
        )

        cur.execute(Path(__file__).with_name("retail.sql").read_text(encoding="utf-8-sig"))
        cur.execute(Path(__file__).with_name("operations.sql").read_text(encoding="utf8"))
        initialize_storefront(cur)
        initialize_guest_orders(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


def initialize_guest_orders(cur):
    cur.execute("""
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS guest_checkout BOOLEAN NOT NULL DEFAULT FALSE;
        CREATE TABLE IF NOT EXISTS guest_access (
            challenge TEXT PRIMARY KEY,
            email TEXT NOT NULL,
            phone TEXT,
            lookup_code TEXT,
            otp_digest TEXT,
            attempts INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '5 minutes',
            token_digest TEXT UNIQUE,
            order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS guest_email_time ON guest_access(email,created_at);
        CREATE INDEX IF NOT EXISTS guest_access_expiry ON guest_access(expires_at);
        CREATE INDEX IF NOT EXISTS guest_order_phone ON orders(customer_phone) WHERE guest_checkout;
        CREATE INDEX IF NOT EXISTS guest_order_email ON orders(customer_email) WHERE guest_checkout;
    """)


def seed_warranties(cur):
    """Only fill unconfigured products that match both the original SKU and model."""
    from backend.seed import PRODUCTS_DATA
    cur.executemany("""
        UPDATE products SET warranty_months=%s, warranty_test_days=%s
        WHERE sku=%s AND name=%s AND warranty_months IS NULL AND warranty_test_days IS NULL
    """, [(p.get("warranty_months"), p.get("warranty_test_days"), p["sku"], p["name"])
          for p in PRODUCTS_DATA if not p.get("components")])


def initialize_storefront(cur):
    """Install availability and pickup tracking without changing existing stock or orders."""
    migrating_warranty = _column_info(cur, "products", "warranty_months") is None
    cur.execute("""
        ALTER TABLE products ALTER COLUMN rating_avg SET DEFAULT 0;
        UPDATE products SET rating_avg=0 WHERE review_count=0 AND rating_avg<>0;

        -- NULL is unspecified. A zero term is an explicit no-warranty selection.
        ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty_months SMALLINT CHECK (warranty_months >= 0);
        ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty_test_days SMALLINT
            CHECK (warranty_test_days IS NULL OR (warranty_test_days > 0 AND warranty_months IS NULL));
        ALTER TABLE order_items ADD COLUMN IF NOT EXISTS warranty_snapshot TEXT;
        ALTER TABLE products ADD COLUMN IF NOT EXISTS color_revision BIGINT NOT NULL DEFAULT 0;
        ALTER TABLE products ADD COLUMN IF NOT EXISTS pending_color_stock INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE order_items ADD COLUMN IF NOT EXISTS color_items JSONB NOT NULL DEFAULT '[]'::jsonb;
        ALTER TABLE showroom_reservations ADD COLUMN IF NOT EXISTS color_items JSONB NOT NULL DEFAULT '[]'::jsonb;

        -- NULL identifies legacy/individual stock. Never restore today's kit recipe
        -- for an order or hold that was issued directly from pre-packed stock.
        ALTER TABLE order_items ADD COLUMN IF NOT EXISTS stock_parts INTEGER[];
        ALTER TABLE showroom_reservations ADD COLUMN IF NOT EXISTS stock_parts INTEGER[];
        ALTER TABLE orders ADD COLUMN IF NOT EXISTS pickup_expires_at TIMESTAMPTZ;
        CREATE INDEX IF NOT EXISTS pickup_deadline ON orders(pickup_expires_at)
            WHERE pickup_expires_at IS NOT NULL AND status IN ('pending','confirmed');

        CREATE TABLE IF NOT EXISTS user_favorites (
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (user_id, product_id)
        );
        CREATE INDEX IF NOT EXISTS idx_user_favorites_user ON user_favorites(user_id, created_at DESC);

        ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS refund_info TEXT;
        ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS resolution_note TEXT;

        CREATE TABLE IF NOT EXISTS store_funnel_events (
            id BIGSERIAL PRIMARY KEY,
            session_id TEXT NOT NULL,
            event_type TEXT NOT NULL CHECK (event_type IN ('view_product', 'add_to_cart', 'begin_checkout', 'purchase')),
            product_id INTEGER,
            order_id INTEGER,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_funnel_created_type ON store_funnel_events(created_at DESC, event_type);
        CREATE INDEX IF NOT EXISTS idx_funnel_session ON store_funnel_events(session_id, event_type);

        CREATE TABLE IF NOT EXISTS payment_transactions (
            id BIGSERIAL PRIMARY KEY,
            provider TEXT NOT NULL DEFAULT 'sepay',
            external_id TEXT NOT NULL,
            order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
            order_code TEXT,
            amount BIGINT NOT NULL DEFAULT 0,
            content TEXT,
            status TEXT NOT NULL DEFAULT 'ignored',
            raw_payload JSONB,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (provider, external_id)
        );
        CREATE INDEX IF NOT EXISTS idx_payment_tx_order ON payment_transactions(order_id);
    """)
    if migrating_warranty:
        seed_warranties(cur)
    # Reuse the same bill of materials as the cost report. A missing or
    # ambiguous component makes the entire kit unavailable.
    from backend.seed import PRODUCTS_DATA
    recipes = {p["sku"]: p["components"] for p in PRODUCTS_DATA if p.get("components")}
    cur.execute("""
        CREATE OR REPLACE VIEW shop_products AS
        WITH kits AS (
            SELECT recipe.key AS sku,
                   array_agg(part.id ORDER BY part.id) AS component_ids,
                   jsonb_agg(jsonb_build_object(
                       'product_id',part.id,'name',part.name,'colors',part.colors
                   ) ORDER BY part.id) FILTER (WHERE part.colors <> '[]'::jsonb) AS color_parts,
                   jsonb_agg(jsonb_build_object(
                       'sku', part.sku, 'name', part.name,
                       'warranty_months', part.warranty_months, 'warranty_test_days', part.warranty_test_days
                   ) ORDER BY part.id) FILTER (WHERE part.id IS NOT NULL) AS warranty_parts,
                   CASE WHEN count(part.id) = jsonb_array_length(recipe.value)
                              AND count(DISTINCT part.sku) = jsonb_array_length(recipe.value)
                        THEN min(part.stock) ELSE 0 END AS available
            FROM jsonb_each(%s::jsonb) recipe
            LEFT JOIN products part ON recipe.value ? part.sku AND part.category <> 'combo-setup'
            GROUP BY recipe.key,recipe.value
        )
        SELECT p.id,p.sku,p.name,p.category,p.price,p.original_price,
               coalesce(k.available,p.stock) AS stock,k.component_ids,
               p.image,p.image_url,p.gallery_images,p.description,p.specs,p.use_cases,
               p.is_featured,p.rating_avg,p.review_count,p.created_at,p.brand,p.highlights,p.tags,p.video_id,
               p.warranty_months,k.warranty_parts,p.warranty_test_days,
               p.colors,p.color_revision,k.color_parts,p.pending_color_stock
        FROM products p LEFT JOIN kits k ON p.category='combo-setup' AND k.sku=p.sku
    """, (json.dumps(recipes),))
