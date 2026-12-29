CREATE TABLE IF NOT EXISTS receipts (
    id SERIAL PRIMARY KEY, ref TEXT UNIQUE NOT NULL, supplier TEXT NOT NULL,
    product_id INTEGER REFERENCES products ON DELETE SET NULL, product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity>0), cost INTEGER NOT NULL CHECK(cost>0),
    actor INTEGER NOT NULL, created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS receipt_lines (
    id SERIAL PRIMARY KEY,
    receipt_id INTEGER NOT NULL REFERENCES receipts(id),
    product_id INTEGER REFERENCES products ON DELETE SET NULL,
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity>0),
    cost INTEGER NOT NULL CHECK(cost>0)
);
ALTER TABLE receipt_lines ADD COLUMN IF NOT EXISTS color_id TEXT NOT NULL DEFAULT '';
ALTER TABLE receipt_lines DROP CONSTRAINT IF EXISTS receipt_lines_receipt_id_product_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS receipt_line_color ON receipt_lines(receipt_id,product_id,color_id);
CREATE INDEX IF NOT EXISTS receipt_lines_latest ON receipt_lines(product_id,receipt_id DESC);

-- Preserve original single-item receipts, including deleted products.
INSERT INTO receipt_lines(receipt_id,product_id,product_name,quantity,cost)
SELECT id,product_id,product_name,quantity,cost FROM receipts r
WHERE r.quantity IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM receipt_lines l WHERE l.receipt_id=r.id
);
ALTER TABLE receipts ALTER COLUMN product_name DROP NOT NULL,
    ALTER COLUMN quantity DROP NOT NULL, ALTER COLUMN cost DROP NOT NULL;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS estimated_unit_cost INTEGER;
