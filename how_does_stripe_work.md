# What each method does (Backend)
## Helpers
- Sleep
    - Used in the retry loop for saveProfileStripeCustomerId / pauses between attempts
- normalizeSubscriptionStatus(status)
    - normalize Stripe's 8 possible statuses for the db
- normalizePaymentStatus(status)
    - same as above
- toIsoTimestamp(unixSeconds)
    - same but for timestamps
- safeInteger(value, fallback)
    - stripe amounts are in cents
    - just used to parse the amount
- normalizeCurrency(value)
    - lowercases/validates length

## Stripe Client Management
- getStripeClient()
    - Reads STRIPE_SECRET_KEY
    - makes a new client or throws if missing key
    - used to not get cryptic error messages -> better debugging etc.

- resolveStripeClient()
    - test method

- __setStripeClientFactoryForTests(factory)
    - test method

- normalizeMode(mode)
    - normalizes stripes' modes payment for one-time things and subscriptions for the rest (we should, in theory, only have subscriptions)

## Database Helpers (Supabase)
- getProfileStripeCustomerId(userId)
    - first step in get or create customer pattern
    - always check before duping a stripe customer

- saveProfileStripeCustomerId(userId, stripeCustomerId)
    - retry loop (3 attemps)
    - supabase may take time to insert the new row -> sleep is used here

## Core Stripe Logic
- getOrCreateStripeCustomer({ stripe, userId, email })
    - entrypoint for billing
    - calls getProfileStripeCustomerId
    - ensures a 1:1 mapping between Supabase users and Stripe customers

- createSubscriptionCheckout({ stripe, customerId, userId })
    - uses STRIPE_PRICE_ID_MONTHLY for price
    - creates a Stripe subscription with a pending state
    - hands back a secret to frontend to be used to collect the payment

- upsertSubscriptionRecord({ userId, stripeCustomerId, subscription })
    - writes or updates a row in subscriptions table

- upsertPaymentRecord({ userId, subscriptionRecordId, ... })
    - same as above

- persistPartnerSignupBilling({ stripe, userId, subscriptionId, paymentIntentId, setupIntentId })
    - called after payment is verified
    - re-fetches subscription/payment intent from Stripe
    - calls upsert methods

## Route Handlers
//TODO EXPLAIN
- POST /create-partner-signup-intent
    - Partner Signup Flow
    - Bills before account is created
    - calls createSubscriptionCheckout to get a secret
    - client uses secret to collect payment info before the user fills in registration details

- POST /verify-partner-signup-payment
    - Called after partner completes the payment confirmation on the frontend
    - accepts paymentIntentId, setupIntentId, or subscriptionId
    - retrieves the corresponding object from stripe
        - checks status
        - if verified and userId
            - upsert data into db
        - else
            - currently does nothing
            - Little gap - will be fixed in sprint 4 ;)

- POST /create-intent
    - Payment form for logged in users (used in testing at first, here for scalability)
    - Two modes
        - Payment
            - Create a one-time paymentintent
        - Subscription
            - Default
            - calls getOrCreateStripeCustomer then createSubscriptionCheckout

# What each method does (Frontend)
- loadStripe(STRIPE_PUBLISHABLE_KEY)
    - Called once on module load

- <Elements stripe={stripePromise} options={partnerElementOptions}>
    - Binds the Stripe instance
    - Mounts a Payment Intent session
        - uses secret from /create-partner-signup-intent
            - PaymentIntent or SetupIntent
        - Only renders with client secret

- <PaymentElement options={{ layout: "tabs" }} />
    - Stripe's hosted card form
    - stops our code from touching raw card numbers (**good**)

- stripe.confirmPayment() / stripe.confirmSetup()
    - fires when user clicks Create Partner Account
    - confirmPayment
        - used for subscription payment
        - Stripe reads card details from PaymentElement
            - details sent to Stripe servers (never touch ours)
            - attempts to charge the paymentIntent created on the backend
            - returns
                - { paymentIntet } on success
                - { error } on failure

- confirmSetup
    - used for free trial path
    - not used for us

- redirect: "if_required"
    - I don't think this is used
    - tells stripe not to redirect unless absolutely necessary
    - if 3DS (added security layer for online card transactions that requires verification (like a PIN, password, or biometric scan) to prove you are the cardholder) is required: Stripe redirects to and from

- onReady / confirmPartnerPaymentFn
    - when user submits onSubmit calls confirmPartnerPaymentFn() runs inside Stripe context with access to stripe and elements
    - cleanup return () => onReady(null)
    - matters because if clientSecret changes a new element mounts and we discard the old one

# How they connect
- Step 1: Email debounce triggers billing init
    - initializePartnerBilling
    - hits POST /create-partner-signup-intent
    - calls stripe.customers.create
    - createSubscriptionCheckout
    - returns { clientSecret, intentType, subscriptionId }

- Step 2: Elements mounts with that secret
    - partnerClientSecret set in state
    - <Elements clientSecret={...}> mounts
    - Stripe fetches PaymentIntent/SetupIntent configuration from their api using the secret
    - that determines what payment methods and UI to show in <PaymentElement>

- Step 3: User fills the card form
    - event.complete fires
    - isPartnerPaymentComplete -> true -> canSubmit opens

- Step 4: User clicks submit → onSubmit fires
    - Stripe gets card info
    - Stripe returns paymentIntent or setupIntent

- Step 5: Pre-signup verification (no userId yet)
    - POST /verify-partner-signup-payment
        - paymentIntentId or setupIntentId
    - checks if the status is succeeded
        - if succeeded create supabase auth account
        - else don't

- Step 6: Post-signup verification (now with userId)
    - hits same endpoint as above
    - persistPartnerSignupBilling runs 
        - re-fetches from Stripe and writes records
        - we call it twice because we want to confirm the payment is real before creating the user -> stops us from creating empty auth users
    

![Claude Graph](image.png)
Image Credit: Claude AI