import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import './buySell.css';

export default function BuySell({ symbol}) {
    const [quantity, setQuantity] = useState(1);
    const [message, setMessage] = useState(null);
    const { user } = useAuth();

    useEffect(() => {
        if (!message) {
            return undefined;
        }

        const timer = setTimeout(() => setMessage(null), 3200);
        return () => clearTimeout(timer);
    }, [message]);

    return (
        <div className="buy-sell-card">
            <h2 className="buy-sell-title">Buy/Sell Here!</h2>
            <div className="buy-sell-controls">
                <input type="number"
                    step="1" placeholder="Quantity" 
                    className="buy-sell-quantity"
                    value={quantity} 
                    onChange={(e) => setQuantity((Number(e.target.value)))}
                />
                <BuyButton 
                    quantity={quantity} 
                    symbol={symbol} 
                    userId={user?.id}
                    setMessage={setMessage}
                />
                <SellButton 
                    quantity={quantity} 
                    symbol={symbol} 
                    userId={user?.id}
                    setMessage={setMessage}
                />
            </div>
            {message && (
                <div className={`trade-toast ${message.type}`} role="status" aria-live="polite">
                    {message.text}
                </div>
            )}
        </div>
    )
}

function BuyButton({ quantity, symbol, userId, setMessage }) {
    return (
        <button
            className="buy-sell-button buy"
            onClick={async () => await buy(quantity, symbol, userId, setMessage)}>
                Buy
        </button>
    )
}

function SellButton({ quantity, symbol, userId, setMessage }) {
    return (
        <button
            className="buy-sell-button sell"
            onClick={async () => await sell(quantity, symbol, userId, setMessage)}>
                Sell
        </button>
    )
}

async function buy(quant, symbol, userId, setMessage) {
    try {
        const resp = await fetch(`/api/transactions/buy/${symbol}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quant, id: userId }),
        })

        const response = await resp.json();

        if (!resp.ok) {
            throw new Error(response.Error || 'Buy failed');
        }

        setMessage({ text: response.Message || 'Buy successful', type: 'success' });
        window.dispatchEvent(new CustomEvent('sandbox-trade-complete'));
    } catch (error) {
        setMessage({ text: error.message || 'Buy failed', type: 'error' });
    }
}

async function sell(quant, symbol, userId, setMessage) {
    try {
        const resp = await fetch(`/api/transactions/sell/${symbol}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quant, id: userId }),
        })

        const response = await resp.json();

        if (!resp.ok) {
            throw new Error(response.Error || 'Sell failed');
        }

        setMessage({ text: response.Message || 'Sell successful', type: 'success' });
        window.dispatchEvent(new CustomEvent('sandbox-trade-complete'));
    } catch (error) {
        setMessage({ text: error.message || 'Sell failed', type: 'error' });
    }
}