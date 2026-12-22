
-- ==========================================
-- SPLITLEDGER - INITIAL DATABASE SCHEMA
-- ==========================================

-- 1. USERS
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,
    email_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX users_email_unique
ON users (LOWER(email));


-- 2. GROUPS
CREATE TABLE groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'AUD',
    created_by UUID NOT NULL REFERENCES users(id)
        ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 3. GROUP MEMBERS
CREATE TABLE group_members (
    group_id UUID NOT NULL REFERENCES groups(id)
        ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id)
        ON DELETE RESTRICT,

    role VARCHAR(10) NOT NULL DEFAULT 'member'
        CHECK (role IN ('owner', 'member', 'viewer')),

    status VARCHAR(10) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'removed')),

    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    removed_at TIMESTAMPTZ,

    PRIMARY KEY (group_id, user_id)
);

-- Only one active owner per group
CREATE UNIQUE INDEX one_active_owner_per_group
ON group_members (group_id)
WHERE role = 'owner' AND status = 'active';

CREATE INDEX group_members_user_idx
ON group_members (user_id);


-- 4. GROUP INVITATIONS
CREATE TABLE group_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    group_id UUID NOT NULL REFERENCES groups(id)
        ON DELETE CASCADE,

    email VARCHAR(255) NOT NULL,

    role VARCHAR(10) NOT NULL DEFAULT 'member'
        CHECK (role IN ('member', 'viewer')),

    token_hash TEXT NOT NULL UNIQUE,

    invited_by UUID NOT NULL,

    status VARCHAR(10) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'revoked')),

    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (group_id, invited_by)
        REFERENCES group_members(group_id, user_id)
        ON DELETE RESTRICT
);

CREATE UNIQUE INDEX unique_pending_group_invitation
ON group_invitations (group_id, LOWER(email))
WHERE status = 'pending';


-- 5. CATEGORIES
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    group_id UUID NOT NULL REFERENCES groups(id)
        ON DELETE CASCADE,

    name VARCHAR(80) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (id, group_id),
    UNIQUE (group_id, name)
);


-- 6. EXPENSES
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    group_id UUID NOT NULL REFERENCES groups(id)
        ON DELETE CASCADE,

    paid_by UUID NOT NULL,
    created_by UUID NOT NULL,
    category_id UUID NOT NULL,

    amount_cents BIGINT NOT NULL
        CHECK (amount_cents > 0),

    description VARCHAR(255) NOT NULL,

    split_method VARCHAR(12) NOT NULL
        CHECK (split_method IN ('equal', 'percentage', 'exact')),

    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,

    idempotency_key UUID,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (id, group_id),

    FOREIGN KEY (group_id, paid_by)
        REFERENCES group_members(group_id, user_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (group_id, created_by)
        REFERENCES group_members(group_id, user_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (category_id, group_id)
        REFERENCES categories(id, group_id)
        ON DELETE RESTRICT
);

CREATE UNIQUE INDEX expense_idempotency_unique
ON expenses (group_id, created_by, idempotency_key)
WHERE idempotency_key IS NOT NULL;

CREATE INDEX expenses_group_date_idx
ON expenses (group_id, expense_date DESC);

CREATE INDEX expenses_category_idx
ON expenses (group_id, category_id);


-- 7. EXPENSE SPLITS
CREATE TABLE expense_splits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    expense_id UUID NOT NULL,
    group_id UUID NOT NULL,
    user_id UUID NOT NULL,

    share_cents BIGINT NOT NULL
        CHECK (share_cents > 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (expense_id, user_id),

    FOREIGN KEY (expense_id, group_id)
        REFERENCES expenses(id, group_id)
        ON DELETE CASCADE,

    FOREIGN KEY (group_id, user_id)
        REFERENCES group_members(group_id, user_id)
        ON DELETE RESTRICT
);


-- 8. SETTLEMENTS
CREATE TABLE settlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    group_id UUID NOT NULL REFERENCES groups(id)
        ON DELETE CASCADE,

    from_user UUID NOT NULL,
    to_user UUID NOT NULL,

    amount_cents BIGINT NOT NULL
        CHECK (amount_cents > 0),

    created_by UUID NOT NULL,

    idempotency_key UUID,

    settled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (from_user <> to_user),

    FOREIGN KEY (group_id, from_user)
        REFERENCES group_members(group_id, user_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (group_id, to_user)
        REFERENCES group_members(group_id, user_id)
        ON DELETE RESTRICT,

    FOREIGN KEY (group_id, created_by)
        REFERENCES group_members(group_id, user_id)
        ON DELETE RESTRICT
);

CREATE UNIQUE INDEX settlement_idempotency_unique
ON settlements (group_id, created_by, idempotency_key)
WHERE idempotency_key IS NOT NULL;

CREATE INDEX settlements_group_idx
ON settlements (group_id, settled_at DESC);


-- 9. BUDGETS
CREATE TABLE budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    group_id UUID NOT NULL REFERENCES groups(id)
        ON DELETE CASCADE,

    category_id UUID NOT NULL,

    month_start DATE NOT NULL
        CHECK (EXTRACT(DAY FROM month_start) = 1),

    limit_cents BIGINT NOT NULL
        CHECK (limit_cents > 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (group_id, category_id, month_start),

    FOREIGN KEY (category_id, group_id)
        REFERENCES categories(id, group_id)
        ON DELETE CASCADE
);


-- 10. AUDIT LOG
CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    group_id UUID REFERENCES groups(id)
        ON DELETE SET NULL,

    user_id UUID REFERENCES users(id)
        ON DELETE SET NULL,

    action VARCHAR(100) NOT NULL,
    entity VARCHAR(50) NOT NULL,
    entity_id UUID,

    details JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX audit_log_group_date_idx
ON audit_log (group_id, created_at DESC);

CREATE INDEX audit_log_user_idx
ON audit_log (user_id, created_at DESC);
