import { useCallback, useEffect, useMemo, useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useAuth } from "../../auth/useAuth";
import "./Billing.css";

const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "";
const CREATE_INTENT_ENDPOINT = import.meta.env.VITE_STRIPE_CREATE_INTENT_ENDPOINT || "/api/payments/create-intent";
const RETURN_PATH = import.meta.env.VITE_STRIPE_RETURN_PATH || "/billing";

const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

function PaymentForm({ submittingLabel, intentType }) {
  const stripe = useStripe();
  const elements = useElements();

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("");

  const onSubmit = async (event) => {
    event.preventDefault();

    if (!stripe || !elements || submitting) {
      return;
    }

    setSubmitting(true);
    setStatusMessage("");
    setStatusType("");

    const confirmResult = intentType === "setup"
      ? await stripe.confirmSetup({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}${RETURN_PATH}`,
        },
        redirect: "if_required",
      })
      : await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}${RETURN_PATH}`,
        },
        redirect: "if_required",
      });

    const { error, paymentIntent, setupIntent } = confirmResult;

    if (error) {
      setStatusType("error");
      setStatusMessage(error.message || "Payment could not be completed. Please review your details and try again.");
      setSubmitting(false);
      return;
    }

    if (paymentIntent?.status === "succeeded" || setupIntent?.status === "succeeded") {
      setStatusType("success");
      setStatusMessage("Checkout successful. Your subscription access should be available now.");
      setSubmitting(false);
      return;
    }

    setStatusType("success");
    setStatusMessage("Payment details submitted. Follow any additional bank authentication if prompted.");
    setSubmitting(false);
  };

  return (
    <form className="billing-form" onSubmit={onSubmit}>
      <div className="billing-element-shell">
        <PaymentElement options={{ layout: "tabs" }} />
      </div>

      <button type="submit" className="billing-submit-btn" disabled={!stripe || submitting}>
        {submitting ? submittingLabel : "Confirm and Pay"}
      </button>

      {statusMessage ? (
        <p className={`billing-message ${statusType}`}>{statusMessage}</p>
      ) : null}
    </form>
  );
}

export default function Billing() {
  const { session, user } = useAuth();

  const [clientSecret, setClientSecret] = useState("");
  const [intentType, setIntentType] = useState("payment");
  const [loadingIntent, setLoadingIntent] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [checkoutMessageType, setCheckoutMessageType] = useState("error");

  const createClientSecret = useCallback(async () => {
    if (!session?.access_token) {
      setErrorMessage("You must be signed in to start checkout.");
      setLoadingIntent(false);
      return;
    }

    setLoadingIntent(true);
    setErrorMessage("");
    setCheckoutMessageType("error");
    setClientSecret("");

    try {
      const response = await fetch(CREATE_INTENT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          mode: "subscription",
          userId: user?.id || null,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || `Unable to initialize checkout (${response.status}).`);
      }

      if (payload?.checkoutRequired === false) {
        setCheckoutMessageType("success");
        setErrorMessage(payload?.message || "Subscription is already active and does not require payment confirmation.");
        return;
      }

      if (!payload?.clientSecret) {
        throw new Error("Missing clientSecret in payment initialization response.");
      }

      setClientSecret(payload.clientSecret);
      setIntentType(payload?.intentType === "setup" ? "setup" : "payment");
    } catch (error) {
      setCheckoutMessageType("error");
      setErrorMessage(error?.message || "Failed to initialize checkout.");
    } finally {
      setLoadingIntent(false);
    }
  }, [session?.access_token, user?.id]);

  useEffect(() => {
    if (!STRIPE_PUBLISHABLE_KEY) {
      setLoadingIntent(false);
      setErrorMessage("Stripe is not configured. Add VITE_STRIPE_PUBLISHABLE_KEY to the client environment.");
      return;
    }

    void createClientSecret();
  }, [createClientSecret]);

  const elementOptions = useMemo(() => {
    if (!clientSecret) {
      return null;
    }

    return {
      clientSecret,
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
  }, [clientSecret]);

  return (
    <section className="billing-page" aria-label="Billing">
      <div className="billing-shell">
        <header className="billing-header">
          <p className="billing-kicker">Billing</p>
          <h1>Upgrade to Partner Plan</h1>
          <p className="billing-subtitle">
            This secure checkout is powered by Stripe Elements and supports SCA/3DS flows.
          </p>
        </header>

        <div className="billing-grid">
          <article className="billing-card billing-summary-card">
            <h2>Plan Summary</h2>
            <div className="billing-plan-row">
              <span>Partner account access</span>
              <strong>Monthly subscription</strong>
            </div>
            <div className="billing-plan-row">
              <span>Included</span>
              <strong>Course publishing, partner tools</strong>
            </div>
            <p className="billing-note">
              Final amount, currency, and invoice details are set by the server when creating the payment intent.
            </p>
          </article>

          <article className="billing-card billing-checkout-card">
            <h2>Payment Details</h2>

            {loadingIntent ? (
              <p className="billing-loading">Preparing secure payment form...</p>
            ) : null}

            {!loadingIntent && errorMessage ? (
              <div className={`billing-message ${checkoutMessageType}`}>
                <p>{errorMessage}</p>
                {checkoutMessageType === "error" ? (
                  <button type="button" className="billing-retry-btn" onClick={() => void createClientSecret()}>
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}

            {!loadingIntent && !errorMessage && stripePromise && elementOptions ? (
              <Elements stripe={stripePromise} options={elementOptions}>
                <PaymentForm submittingLabel="Processing..." intentType={intentType} />
              </Elements>
            ) : null}
          </article>
        </div>
      </div>
    </section>
  );
}
