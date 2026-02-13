CREATE TABLE portfolios (
    id serial PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    stock_symbol text NOT NULL,
    quantity integer NOT NULL,
);