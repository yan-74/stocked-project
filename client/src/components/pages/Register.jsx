import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useAuth } from "../../auth/useAuth";
import { supabase } from "../../supabaseClient";
import { validatePassword } from "../../auth/passwordRules";
import { validateUsername } from "../../auth/usernameValidator";
import PasswordField from "../common/PasswordField";
import Skeleton from "../common/Skeleton";
import "./Register.css";

const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "";
const PARTNER_CREATE_INTENT_ENDPOINT =
  import.meta.env.VITE_STRIPE_PARTNER_CREATE_INTENT_ENDPOINT || "/api/payments/create-partner-signup-intent";
const PARTNER_VERIFY_PAYMENT_ENDPOINT =
  import.meta.env.VITE_STRIPE_PARTNER_VERIFY_PAYMENT_ENDPOINT || "/api/payments/verify-partner-signup-payment";

const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function PartnerBillingForm({ intentType, onPaymentConfirmed, onPaymentFailed }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [localMessage, setLocalMessage] = useState("");
  const [localType, setLocalType] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!stripe || !elements || submitting) {
      return;
    }

    setSubmitting(true);
    setLocalMessage("");
    setLocalType("");

    const result = intentType === "setup"
      ? await stripe.confirmSetup({
        elements,
        redirect: "if_required",
      })
      : await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });

    const { error, paymentIntent, setupIntent } = result;

    if (error) {
      const message = error.message || "Payment failed. Please review your billing details and try again.";
      setLocalType("error");
      setLocalMessage(message);
      onPaymentFailed(message);
      setSubmitting(false);
      return;
    }

    const succeeded = paymentIntent?.status === "succeeded" || setupIntent?.status === "succeeded";

    if (!succeeded) {
      const message = "Payment is not confirmed yet. Complete any required authentication and try again.";
      setLocalType("error");
      setLocalMessage(message);
      onPaymentFailed(message);
      setSubmitting(false);
      return;
    }

    setLocalType("success");
    setLocalMessage("Payment confirmed. Verifying checkout details...");
    await onPaymentConfirmed({
      paymentIntentId: paymentIntent?.id || null,
      setupIntentId: setupIntent?.id || null,
    });
    setSubmitting(false);
  };

  return (
    <form className="register-partner-billing-form" onSubmit={handleSubmit}>
      <div className="register-partner-billing-shell">
        <PaymentElement options={{ layout: "tabs" }} />
      </div>

      <button type="submit" className="register-partner-billing-submit" disabled={!stripe || submitting}>
        {submitting ? "Processing..." : "Complete Partner Payment"}
      </button>

      {localMessage ? <p className={`register-partner-billing-msg ${localType}`}>{localMessage}</p> : null}
    </form>
  );
}

export default function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [username, setUsername] = useState("");
  const [accountType, setAccountType] = useState("regular");
  const [showPartnerModal, setShowPartnerModal] = useState(false);
  const [partnerClientSecret, setPartnerClientSecret] = useState("");
  const [partnerIntentType, setPartnerIntentType] = useState("payment");
  const [partnerSubscriptionId, setPartnerSubscriptionId] = useState("");
  const [loadingPartnerBilling, setLoadingPartnerBilling] = useState(false);
  const [partnerBillingError, setPartnerBillingError] = useState("");
  const [partnerPaymentMessage, setPartnerPaymentMessage] = useState("");
  const [partnerPaymentVerified, setPartnerPaymentVerified] = useState(false);

  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncingOAuthRole, setSyncingOAuthRole] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const pwError = useMemo(() => validatePassword(pw), [pw]);
  const usernameError = useMemo(() => {
    if (!username.trim()) return null;
    return validateUsername(username);
  }, [username]);

  const canSubmit = useMemo(() => {
    const e = email.trim();
    if (!e || !isValidEmail(e)) return false;
    if (!pw || !confirm) return false;
    if (pw !== confirm) return false;
    if (pwError) return false;
    if (usernameError) return false;
    if (accountType === "partner" && !partnerPaymentVerified) return false;
    return true;
  }, [email, pw, confirm, pwError, usernameError, accountType, partnerPaymentVerified]);

  const partnerElementOptions = useMemo(() => {
    if (!partnerClientSecret) {
      return null;
    }

    return {
      clientSecret: partnerClientSecret,
      appearance: {
        theme: "night",
        variables: {
          colorPrimary: "#4ade80",
          colorBackground: "#18181e",
          colorText: "#f3f4f6",
          colorDanger: "#ef4444",
          borderRadius: "8px",
          fontFamily: '"Source Sans 3", system-ui, sans-serif',
        },
      },
    };
  }, [partnerClientSecret]);

  const handleGoogleSignIn = async () => {
    try {
      const oauthAccountType = ["regular", "partner"].includes(accountType) ? accountType : "regular";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/register?oauthAccountType=${encodeURIComponent(oauthAccountType)}`
        }
      });
      if (error) throw error;
    } catch (err) {
      setMsg(err?.message || "Failed to sign in with Google.");
      setIsRateLimited(false);
    }
  };

  useEffect(() => {
    const selectedAccountType = new URLSearchParams(location.search).get("accountType");
    if (selectedAccountType === "partner") {
      setAccountType("partner");
      return;
    }
    setAccountType("regular");
  }, [location.search]);

  const initializePartnerBilling = useCallback(async () => {
    if (!STRIPE_PUBLISHABLE_KEY) {
      setPartnerBillingError("Stripe is not configured. Add VITE_STRIPE_PUBLISHABLE_KEY to the client environment.");
      return;
    }

    setLoadingPartnerBilling(true);
    setPartnerBillingError("");
    setPartnerPaymentMessage("");
    setPartnerClientSecret("");
    setPartnerPaymentVerified(false);

    try {
      const trimmedEmail = email.trim().toLowerCase();
      const response = await fetch(PARTNER_CREATE_INTENT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: trimmedEmail || null,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || "Failed to initialize partner billing.");
      }

      setPartnerSubscriptionId(payload?.subscriptionId || "");

      if (payload?.checkoutRequired === false) {
        setPartnerPaymentVerified(true);
        setPartnerPaymentMessage(payload?.message || "Billing confirmed. You can complete partner registration.");
        return;
      }

      if (!payload?.clientSecret) {
        throw new Error("Missing clientSecret in partner checkout response.");
      }

      setPartnerIntentType(payload?.intentType === "setup" ? "setup" : "payment");
      setPartnerClientSecret(payload.clientSecret);
    } catch (error) {
      setPartnerBillingError(error?.message || "Failed to initialize partner billing.");
    } finally {
      setLoadingPartnerBilling(false);
    }
  }, [email]);

  useEffect(() => {
    if (accountType !== "partner") {
      return;
    }

    void initializePartnerBilling();
  }, [accountType, initializePartnerBilling]);

  useEffect(() => {
    const oauthAccountType = new URLSearchParams(window.location.search).get("oauthAccountType");

    if (!user?.id) {
      return;
    }

    if (!oauthAccountType) {
      navigate("/", { replace: true });
      return;
    }

    if (!["regular", "partner"].includes(oauthAccountType)) {
      navigate("/", { replace: true });
      return;
    }

    let active = true;

    const syncOAuthAccountType = async () => {
      setSyncingOAuthRole(true);
      try {
        const { error } = await supabase
          .from("profiles")
          .update({
            account_type: oauthAccountType,
            is_partner: oauthAccountType === "partner",
          })
          .eq("id", user.id);

        if (error) {
          throw error;
        }

        if (!active) {
          return;
        }

        setAccountType(oauthAccountType);
        if (oauthAccountType === "partner") {
          setMsg("Partner account selected. Your Google sign-up is marked as a partner account.");
        }

        navigate("/", { replace: true });
      } catch (err) {
        if (!active) {
          return;
        }
        setMsg(err?.message || "Failed to apply selected account type after Google sign-in.");
      } finally {
        if (active) {
          setSyncingOAuthRole(false);
        }
      }
    };

    syncOAuthAccountType();

    return () => {
      active = false;
    };
  }, [user?.id, navigate]);

  const openPartnerModal = () => {
    if (loading) return;
    setShowPartnerModal(true);
  };

  const closePartnerModal = () => {
    setShowPartnerModal(false);
  };

  const chooseRegularAccount = () => {
    navigate("/register", { replace: true });
    setShowPartnerModal(false);
  };

  const choosePartnerAccount = () => {
    navigate("/register?accountType=partner", { replace: true });
    setShowPartnerModal(false);
  };

  const verifyPartnerPayment = useCallback(async ({ paymentIntentId, setupIntentId }) => {
    try {
      setPartnerBillingError("");
      const response = await fetch(PARTNER_VERIFY_PAYMENT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          paymentIntentId,
          setupIntentId,
          subscriptionId: partnerSubscriptionId || null,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || "Failed to verify partner payment.");
      }

      if (!payload?.verified) {
        throw new Error(payload?.message || "Payment was not verified as successful.");
      }

      setPartnerPaymentVerified(true);
      setPartnerPaymentMessage("Payment confirmed. You can now complete partner signup.");
    } catch (error) {
      setPartnerPaymentVerified(false);
      setPartnerPaymentMessage("");
      setPartnerBillingError(error?.message || "Partner payment verification failed.");
    }
  }, [partnerSubscriptionId]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setMsg("Please enter a valid email.");
      return;
    }
    if (!pw || !confirm) {
      setMsg("Password and confirm password are required.");
      return;
    }
    if (pw !== confirm) {
      setMsg("Passwords do not match.");
      return;
    }
    if (pwError) {
      setMsg(pwError);
      return;
    }
    if (!["regular", "partner"].includes(accountType)) {
      setMsg("Please select a valid account type.");
      return;
    }
    if (accountType === "partner" && !partnerPaymentVerified) {
      setMsg("Partner signup requires successful billing. Complete payment before registering.");
      return;
    }

    setLoading(true);
    try {
      // Validate username before hitting the server
      const usernameError = validateUsername(username);
      if (usernameError) {
        setMsg(usernameError);
        setLoading(false);
        return;
      }
      // 1) precheck email exists (server-side, reliable)
      const res = await fetch(`/api/auth/email-exists?email=${encodeURIComponent(trimmedEmail)}`);
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error || "Failed to verify email.");
      }

      if (json.exists) {
        // Redirect to login with helpful message + prefilled email
        navigate("/login", {
          replace: true,
          state: {
            prefillEmail: trimmedEmail,
            msg: "This email is already registered. Please log in instead.",
          },
        });
        return;
      }

      // 2) create account
      await register(trimmedEmail, pw, username.trim(), accountType);

      setMsg(
        accountType === "partner"
          ? "Partner account created. Check your email to confirm, then log in."
          : "Registered. Check your email to confirm, then log in."
      );
    } catch (err) {
      const errorMessage = err?.message || "Registration failed.";
      
      // Check if it's a rate limit error
      if (errorMessage.toLowerCase().includes("rate limit") || 
          (errorMessage.toLowerCase().includes("email") && errorMessage.toLowerCase().includes("limit"))) {
        setIsRateLimited(true);
      } else {
        setMsg(errorMessage);
        setIsRateLimited(false);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page">
      <div className="register-container">
        <div className="register-card">
          <h2 className="register-title">{accountType === "partner" ? "Register as Partner" : "Register"}</h2>

          <form onSubmit={onSubmit} className="register-form">
            <div className="register-field-wrapper">
              <input
                placeholder="Username (3-20 characters)"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                disabled={loading}
                maxLength={20}
              />
              {username.length > 0 && (
                <div className="register-char-counter">
                  {username.length}/20
                </div>
              )}
            </div>

            {usernameError && (
              <div className="register-field-error">
                {usernameError}
              </div>
            )}

            <input
              placeholder="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={loading}
            />

            <PasswordField
              placeholder="Password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoComplete="new-password"
              showRules={true}
            />

            <PasswordField
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />

            {confirm.length > 0 && (
              <div className={`register-password-match ${pw !== confirm ? "no-match" : ""}`}>
                <span className="register-password-match-icon">
                  {pw === confirm ? "✅" : "✗"}
                </span>
                <span>Passwords match</span>
              </div>
            )}

            <div className="register-partner-entry">
              <button
                type="button"
                className="register-partner-btn"
                onClick={openPartnerModal}
                disabled={loading}
              >
                {accountType === "partner" ? "Partner Signup Selected" : "Sign up as a Partner"}
              </button>
              <div className="register-partner-status">
                Account type: {accountType === "partner" ? "Partner" : "Regular"}
              </div>
            </div>

            {accountType === "partner" && (
              <div className="register-partner-billing-card">
                <h3 className="register-partner-billing-title">Partner Billing</h3>
                <p className="register-partner-billing-copy">
                  Complete billing to unlock partner account creation. Signup is disabled until payment is verified.
                </p>

                {loadingPartnerBilling ? (
                  <p className="register-partner-billing-info">Preparing secure payment form...</p>
                ) : null}

                {!loadingPartnerBilling && partnerBillingError ? (
                  <div className="register-partner-billing-error-block">
                    <p>{partnerBillingError}</p>
                    <button type="button" className="register-partner-billing-retry" onClick={() => void initializePartnerBilling()}>
                      Retry Billing Setup
                    </button>
                  </div>
                ) : null}

                {!loadingPartnerBilling && partnerPaymentMessage ? (
                  <p className="register-partner-billing-info success">{partnerPaymentMessage}</p>
                ) : null}

                {!loadingPartnerBilling && !partnerBillingError && stripePromise && partnerElementOptions && !partnerPaymentVerified ? (
                  <Elements stripe={stripePromise} options={partnerElementOptions}>
                    <PartnerBillingForm
                      intentType={partnerIntentType}
                      onPaymentConfirmed={verifyPartnerPayment}
                      onPaymentFailed={(message) => {
                        setPartnerPaymentVerified(false);
                        setPartnerPaymentMessage("");
                        setPartnerBillingError(message);
                      }}
                    />
                  </Elements>
                ) : null}
              </div>
            )}

            <button type="submit" disabled={loading || syncingOAuthRole || !canSubmit} className="register-submit-btn">
              {loading ? (
                <span className="register-submit-skeleton-wrap" aria-live="polite">
                  <span className="register-submit-sr-only">Registering...</span>
                  <Skeleton className="register-submit-skeleton" height={16} width="7rem" />
                </span>
              ) : (
                accountType === "partner" ? "Create Partner Account" : "Register"
              )}
            </button>

            {(msg || isRateLimited) && (
              <div className={`register-message ${
                isRateLimited ? "error" : 
                (msg.includes("failed") || msg.includes("required") ? "error" : "success")
              }`}>
                {isRateLimited ? (
                  <>
                    <strong>⚠️ Email service rate limit exceeded.</strong>
                    <br />
                    Our authentication service has reached its hourly email limit. 
                    Please check back in approximately 1 hour.
                    <br />
                    <div style={{ 
                      marginTop: '0.75rem', 
                      padding: '0.5rem', 
                      backgroundColor: 'rgba(74, 222, 128, 0.1)',
                      borderRadius: '0.25rem',
                      border: '1px solid rgba(74, 222, 128, 0.2)'
                    }}>
                      <strong style={{ color: '#4ade80' }}>💡 Instant alternative:</strong>
                      <br />
                      <span style={{ fontSize: '0.875em' }}>
                        Use <strong>"Continue with Google"</strong> button below — no email limit, instant signup!
                      </span>
                    </div>
                  </>
                ) : (
                  msg
                )}
              </div>
            )}

            {!msg && pwError && (
              <div className="register-message warning">{pwError}</div>
            )}
          </form>

          {accountType !== "partner" && (
            <>
              <div className="register-divider-with-text">
                <hr className="register-divider" />
                <span className="register-divider-text">or</span>
                <hr className="register-divider" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="register-google-btn"
                disabled={loading || syncingOAuthRole}
              >
                <svg className="register-google-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Continue with Google
              </button>
            </>
          )}

          <hr className="register-divider" />
          <div className="register-links">
            <div className="register-link">
              Already have an account? <Link to="/login">Login</Link>
            </div>
          </div>
        </div>
      </div>

      {showPartnerModal && (
        <div className="register-partner-modal-overlay" onClick={closePartnerModal}>
          <div className="register-partner-modal" onClick={(e) => e.stopPropagation()}>
            <div className="register-partner-modal-header">
              <h3>Partner account overview</h3>
              <button
                type="button"
                className="register-partner-modal-close"
                onClick={closePartnerModal}
                aria-label="Close partner account details"
              >
                ×
              </button>
            </div>

            <div className="register-partner-modal-content">
              <p>As a partner, you will be able to create your own courses and invite students into your courses.</p>
              <p>This is a partner account, so you cannot complete our base courses and you will not have interactive learner features like badges.</p>
              <p className="register-partner-modal-warning">
                <strong>⚠ Payment notice:</strong> Payment processing for partner accounts will be added later and is still in development.
              </p>
            </div>

            <div className="register-partner-modal-actions">
              <button
                type="button"
                className="register-partner-modal-btn register-partner-modal-btn-secondary"
                onClick={chooseRegularAccount}
              >
                Keep Regular Account
              </button>
              <button
                type="button"
                className="register-partner-modal-btn register-partner-modal-btn-primary"
                onClick={choosePartnerAccount}
              >
                Continue as Partner
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
