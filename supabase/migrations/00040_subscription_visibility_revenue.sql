-- Publish verified providers with an already approved, active subscription.
UPDATE public.technician_profiles AS t
SET is_available = true, updated_at = now()
FROM public.provider_subscriptions AS s
WHERE s.provider_id = t.id
  AND s.active_until > now()
  AND t.verification_status = 'verified'
  AND t.is_available = false;

CREATE OR REPLACE FUNCTION public.review_provider_subscription_payment(
  p_payment_id UUID,
  p_decision TEXT,
  p_admin_id UUID,
  p_rejection_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.provider_subscription_payments%ROWTYPE;
  v_active_until TIMESTAMPTZ;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023';
  END IF;

  IF p_decision = 'reject' AND NULLIF(trim(p_rejection_reason), '') IS NULL THEN
    RAISE EXCEPTION 'rejection_reason_required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_payment
  FROM public.provider_subscription_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'payment_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'payment_already_reviewed' USING ERRCODE = '23505';
  END IF;

  IF p_decision = 'approve' THEN
    INSERT INTO public.provider_subscriptions (provider_id, active_until, updated_at)
    VALUES (v_payment.provider_id, now() + interval '1 month', now())
    ON CONFLICT (provider_id) DO UPDATE
      SET active_until = greatest(provider_subscriptions.active_until, now()) + interval '1 month',
          updated_at = now()
    RETURNING active_until INTO v_active_until;

    UPDATE public.technician_profiles
    SET is_available = true, updated_at = now()
    WHERE id = v_payment.provider_id AND verification_status = 'verified';

    UPDATE public.provider_subscription_payments
    SET status = 'approved', reviewed_by = p_admin_id, reviewed_at = now(), rejection_reason = NULL
    WHERE id = p_payment_id;


  ELSE
    UPDATE public.provider_subscription_payments
    SET status = 'rejected', reviewed_by = p_admin_id, reviewed_at = now(),
        rejection_reason = trim(p_rejection_reason)
    WHERE id = p_payment_id;
  END IF;

  RETURN jsonb_build_object(
    'payment_id', p_payment_id,
    'provider_id', v_payment.provider_id,
    'status', CASE WHEN p_decision = 'approve' THEN 'approved' ELSE 'rejected' END,
    'active_until', v_active_until
  );
END;
$$;

REVOKE ALL ON FUNCTION public.review_provider_subscription_payment(UUID, TEXT, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_provider_subscription_payment(UUID, TEXT, UUID, TEXT) TO service_role;
