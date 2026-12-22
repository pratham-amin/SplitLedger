
-- ==========================================
-- SPLITLEDGER - EXPENSE SPLIT INTEGRITY
-- ==========================================

CREATE OR REPLACE FUNCTION validate_expense_split_total()
RETURNS TRIGGER AS $$
DECLARE
    affected_expense_id UUID;
    affected_ids UUID[];
    expense_amount BIGINT;
    split_total BIGINT;
BEGIN
    IF TG_TABLE_NAME = 'expenses' THEN
        IF TG_OP = 'DELETE' THEN
            affected_ids := ARRAY[OLD.id];
        ELSE
            affected_ids := ARRAY[NEW.id];
        END IF;
    ELSE
        IF TG_OP = 'INSERT' THEN
            affected_ids := ARRAY[NEW.expense_id];
        ELSIF TG_OP = 'DELETE' THEN
            affected_ids := ARRAY[OLD.expense_id];
        ELSE
            affected_ids := ARRAY[OLD.expense_id, NEW.expense_id];
        END IF;
    END IF;

    FOREACH affected_expense_id IN ARRAY affected_ids
    LOOP
        SELECT amount_cents
        INTO expense_amount
        FROM expenses
        WHERE id = affected_expense_id;

        -- Expense may have been deleted.
        IF NOT FOUND THEN
            CONTINUE;
        END IF;

        SELECT COALESCE(SUM(share_cents), 0)
        INTO split_total
        FROM expense_splits
        WHERE expense_id = affected_expense_id;

        IF split_total <> expense_amount THEN
            RAISE EXCEPTION
                'Expense split total (%) does not match expense amount (%) for expense %',
                split_total,
                expense_amount,
                affected_expense_id;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;


-- Validate expense amounts and split changes
-- at transaction commit time.

CREATE CONSTRAINT TRIGGER expense_split_total_check
AFTER INSERT OR UPDATE OR DELETE
ON expense_splits
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION validate_expense_split_total();


CREATE CONSTRAINT TRIGGER expense_amount_total_check
AFTER INSERT OR UPDATE OR DELETE
ON expenses
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION validate_expense_split_total();
