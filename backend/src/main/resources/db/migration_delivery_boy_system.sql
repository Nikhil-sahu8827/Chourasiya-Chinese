-- Reference PostgreSQL migration script for Neon PostgreSQL
-- Hibernate (ddl-auto: update) creates new tables/columns automatically on startup.
-- Run the ALTER TABLE statements below on an existing production database if needed
-- to widen order_status columns to fit DELIVERY_BOY_ASSIGNED (21 chars).

ALTER TABLE orders ALTER COLUMN order_status TYPE VARCHAR(40);
ALTER TABLE order_archive ALTER COLUMN order_status TYPE VARCHAR(40);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS house_flat_number VARCHAR(120);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS area_landmark VARCHAR(200);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS city VARCHAR(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pin_code VARCHAR(20);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS location_sharing_consent_given BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS location_sharing_consent_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS assigned_delivery_boy_id BIGINT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS estimated_delivery_minutes INTEGER;

CREATE TABLE IF NOT EXISTS delivery_boys (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT UNIQUE,
    name VARCHAR(120) NOT NULL,
    mobile_number VARCHAR(20) NOT NULL UNIQUE,
    whatsapp_number VARCHAR(20) NOT NULL,
    email VARCHAR(160) UNIQUE,
    password VARCHAR(255) NOT NULL,
    address VARCHAR(500),
    profile_image_url VARCHAR(500),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    availability_status VARCHAR(25) NOT NULL DEFAULT 'AVAILABLE',
    active_delivery_count INTEGER NOT NULL DEFAULT 0,
    completed_deliveries_count INTEGER NOT NULL DEFAULT 0,
    last_assigned_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE delivery_boys ADD COLUMN IF NOT EXISTS address VARCHAR(500);

CREATE TABLE IF NOT EXISTS delivery_assignments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    delivery_boy_id BIGINT NOT NULL REFERENCES delivery_boys(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    assignment_status VARCHAR(25) NOT NULL DEFAULT 'ASSIGNED',
    completed_at TIMESTAMPTZ,
    released_at TIMESTAMPTZ,
    notes VARCHAR(300)
);

CREATE TABLE IF NOT EXISTS delivery_status_history (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    delivery_boy_id BIGINT REFERENCES delivery_boys(id),
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    changed_by_role VARCHAR(25) NOT NULL,
    changed_by_user_id BIGINT,
    changed_by_name VARCHAR(120),
    note VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_notifications (
    id BIGSERIAL PRIMARY KEY,
    recipient_user_id BIGINT,
    recipient_role VARCHAR(25) NOT NULL,
    order_id BIGINT,
    order_number VARCHAR(40),
    title VARCHAR(150) NOT NULL,
    message VARCHAR(500) NOT NULL,
    type VARCHAR(40) NOT NULL,
    read_flag BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_delivery_boys_active_avail ON delivery_boys(active, availability_status);
CREATE INDEX IF NOT EXISTS idx_del_assign_order_status ON delivery_assignments(order_id, assignment_status);
CREATE INDEX IF NOT EXISTS idx_del_assign_boy_status ON delivery_assignments(delivery_boy_id, assignment_status);
CREATE INDEX IF NOT EXISTS idx_del_hist_order_created ON delivery_status_history(order_id, created_at);
CREATE INDEX IF NOT EXISTS idx_order_notif_recipient ON order_notifications(recipient_user_id, created_at);
