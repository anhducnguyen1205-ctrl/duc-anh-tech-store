ALTER TABLE showroom_reservations ADD COLUMN IF NOT EXISTS product_id INTEGER REFERENCES products(id) ON DELETE SET NULL;
ALTER TABLE showroom_reservations ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
UPDATE showroom_reservations SET expires_at=created_at + interval '24 hours' WHERE expires_at IS NULL;
CREATE INDEX IF NOT EXISTS hold_deadline ON showroom_reservations(expires_at) WHERE status='Đang giữ 24h';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS service_requests (
    id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
    kind TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_amount BIGINT NOT NULL DEFAULT 0;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS returned_quantity INTEGER NOT NULL DEFAULT 0
    CHECK (returned_quantity BETWEEN 0 AND quantity);
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS items JSONB;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS refund_amount BIGINT;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS restocked BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE service_requests DROP CONSTRAINT IF EXISTS service_requests_order_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_service ON service_requests(order_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS service_request_history ON service_requests(order_id,id DESC);
CREATE TABLE IF NOT EXISTS activity_log (
    id BIGSERIAL PRIMARY KEY, actor INTEGER, entity TEXT NOT NULL, record_id INTEGER,
    action TEXT, label TEXT, before_qty INTEGER, after_qty INTEGER, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS chat_metrics (
    id UUID PRIMARY KEY, source TEXT NOT NULL, duration_ms INTEGER NOT NULL,
    vote SMALLINT CHECK (vote IN (-1,1)), created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_metrics_created ON chat_metrics(created_at);

-- Snapshot the actual cards in the response, even if a product is later removed.
CREATE TABLE IF NOT EXISTS chat_recommendations (
    event_id UUID REFERENCES chat_metrics(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    viewed_at TIMESTAMPTZ,
    added_at TIMESTAMPTZ,
    PRIMARY KEY (event_id, product_id)
);
CREATE TABLE IF NOT EXISTS chat_conversions (
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL,
    event_id UUID NOT NULL,
    PRIMARY KEY (order_id, product_id),
    FOREIGN KEY (event_id, product_id) REFERENCES chat_recommendations(event_id, product_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS chat_conversions_event ON chat_conversions(event_id, product_id);

CREATE OR REPLACE FUNCTION shop_record_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor_id integer := nullif(current_setting('shop.actor',true),'')::integer;
    previous jsonb := to_jsonb(OLD);
    current_row jsonb := to_jsonb(NEW);
    item jsonb := coalesce(current_row,previous);
BEGIN
    IF actor_id IS NOT NULL OR (TG_TABLE_NAME='products' AND previous->>'stock' IS DISTINCT FROM current_row->>'stock') THEN
        INSERT INTO activity_log(actor,entity,record_id,action,label,before_qty,after_qty)
        VALUES(actor_id,TG_TABLE_NAME,(item->>'id')::integer,TG_OP,
            coalesce(item->>'name',item->>'email',item->>'order_code',item->>'code',item->>'status'),
            (previous->>'stock')::integer,(current_row->>'stock')::integer);
    END IF;
    RETURN NULL;
END $$;
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['users','orders','products','reviews','showroom_reservations','vouchers','service_requests'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS shop_changes ON %I', t);
        EXECUTE format('CREATE TRIGGER shop_changes AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION shop_record_change()',t);
    END LOOP;
END $$;
