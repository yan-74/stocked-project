CREATE TABLE transactions (
    id serial PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    stock_symbol text NOT NULL,
    quantity integer NOT NULL,
    price NUMERIC NOT NULL,
    transaction_type text NOT NULL CHECK (transaction_type IN ('buy', 'sell')),
    created_at timestamptz not null default now()
);