BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'course_access_status'
  ) THEN
    CREATE TYPE course_access_status AS ENUM ('requested', 'approved', 'denied', 'revoked');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.course_access_requests (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id INT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status course_access_status NOT NULL DEFAULT 'requested',
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  decision_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT course_access_requests_course_learner_unique UNIQUE (course_id, learner_id)
);

CREATE INDEX IF NOT EXISTS idx_course_access_requests_partner_status
  ON public.course_access_requests (partner_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_course_access_requests_learner
  ON public.course_access_requests (learner_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.touch_course_access_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_touch_course_access_requests_updated_at ON public.course_access_requests;

CREATE TRIGGER trg_touch_course_access_requests_updated_at
BEFORE UPDATE ON public.course_access_requests
FOR EACH ROW
EXECUTE FUNCTION public.touch_course_access_requests_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_course_access_request_transition()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'requested' THEN
      RAISE EXCEPTION 'Initial status must be requested';
    END IF;

    IF NEW.reviewed_at IS NOT NULL OR NEW.reviewed_by IS NOT NULL THEN
      RAISE EXCEPTION 'Requested status must not include review metadata';
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.course_id <> OLD.course_id
    OR NEW.learner_id <> OLD.learner_id
    OR NEW.partner_id <> OLD.partner_id THEN
    RAISE EXCEPTION 'course_id, learner_id, and partner_id are immutable';
  END IF;

  IF OLD.status = 'requested' AND NEW.status NOT IN ('requested', 'approved', 'denied') THEN
    RAISE EXCEPTION 'Invalid transition from requested to %', NEW.status;
  ELSIF OLD.status = 'approved' AND NEW.status NOT IN ('approved', 'revoked') THEN
    RAISE EXCEPTION 'Invalid transition from approved to %', NEW.status;
  ELSIF OLD.status = 'denied' AND NEW.status NOT IN ('denied', 'requested') THEN
    RAISE EXCEPTION 'Invalid transition from denied to %', NEW.status;
  ELSIF OLD.status = 'revoked' AND NEW.status NOT IN ('revoked', 'requested') THEN
    RAISE EXCEPTION 'Invalid transition from revoked to %', NEW.status;
  END IF;

  IF NEW.status = 'requested' THEN
    IF NEW.reviewed_at IS NOT NULL OR NEW.reviewed_by IS NOT NULL THEN
      RAISE EXCEPTION 'Requested status must not include review metadata';
    END IF;
  ELSE
    IF NEW.reviewed_at IS NULL OR NEW.reviewed_by IS NULL THEN
      RAISE EXCEPTION 'Approved, denied, and revoked statuses require reviewed_at and reviewed_by';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_course_access_request_transition ON public.course_access_requests;

CREATE TRIGGER trg_enforce_course_access_request_transition
BEFORE INSERT OR UPDATE ON public.course_access_requests
FOR EACH ROW
EXECUTE FUNCTION public.enforce_course_access_request_transition();

ALTER TABLE public.course_access_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS car_select_for_learner_or_partner ON public.course_access_requests;
CREATE POLICY car_select_for_learner_or_partner
  ON public.course_access_requests
  FOR SELECT
  USING (learner_id = auth.uid() OR partner_id = auth.uid());

DROP POLICY IF EXISTS car_insert_requested_by_learner ON public.course_access_requests;
CREATE POLICY car_insert_requested_by_learner
  ON public.course_access_requests
  FOR INSERT
  WITH CHECK (
    learner_id = auth.uid()
    AND status = 'requested'
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
  );

DROP POLICY IF EXISTS car_update_by_partner_owner ON public.course_access_requests;
CREATE POLICY car_update_by_partner_owner
  ON public.course_access_requests
  FOR UPDATE
  USING (partner_id = auth.uid())
  WITH CHECK (partner_id = auth.uid());

COMMIT;
