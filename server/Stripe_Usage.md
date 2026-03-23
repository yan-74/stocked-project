# How to Stripe the right way
## Server:
```MD
# Stripe recurring monthly price id for partner plan subscriptions.
STRIPE_PRICE_ID_MONTHLY=price_your_monthly_price_id_here

# Optional: comma-separated top educational symbols (max 5 used)
# If fewer than 5 valid symbols are provided, defaults fill the remainder.
EDUCATIONAL_STOCK_SYMBOLS=SPY,AAPL,MSFT,NVDA,GOOGL
```

## Client:
```MD
VITE_STRIPE_PUBLISHABLE_KEY=<Vite-key>
VITE_STRIPE_CREATE_INTENT_ENDPOINT=/api/payments/create-intent
VITE_STRIPE_RETURN_PATH=/billing
VITE_STRIPE_PARTNER_CREATE_INTENT_ENDPOINT=/api/payments/create-partner-signup-intent
VITE_STRIPE_PARTNER_VERIFY_PAYMENT_ENDPOINT=/api/payments/verify-partner-signup-payment
```

## Cards
Working transaction: 4242 4242 4242 4242
Failing transaction: 4000 0000 0000 0002
