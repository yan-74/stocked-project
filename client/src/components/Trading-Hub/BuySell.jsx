import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import './buySell.css';

/**
 * Buy/Sell trade form for the selected stock symbol.
 * Handles quantity input, action feedback, and trade notifications.
 *
 * @param {{ symbol: string }} props - Component props.
 * @returns {JSX.Element} Buy/sell controls.
 */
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

/**
 * Buy action button.
 *
 * @param {{ quantity: number, symbol: string, userId?: string, setMessage: Function }} props - Button props.
 * @returns {JSX.Element} Buy button element.
 */
function BuyButton({ quantity, symbol, userId, setMessage }) {
    return (
        <button
            className="buy-sell-button buy"
            onClick={async () => await buy(quantity, symbol, userId, setMessage)}>
                Buy
        </button>
    )
}

/**
 * Sell action button.
 *
 * @param {{ quantity: number, symbol: string, userId?: string, setMessage: Function }} props - Button props.
 * @returns {JSX.Element} Sell button element.
 */
function SellButton({ quantity, symbol, userId, setMessage }) {
    return (
        <button
            className="buy-sell-button sell"
            onClick={async () => await sell(quantity, symbol, userId, setMessage)}>
                Sell
        </button>
    )
}

/**
 * Executes a buy trade request for the user.
 *
 * @param {number} quant - Quantity to buy.
 * @param {string} symbol - Target stock symbol.
 * @param {string | undefined} userId - Authenticated user id.
 * @param {(value: { text: string, type: 'success' | 'error' }) => void} setMessage - Toast message setter.
 * @returns {Promise<void>} Resolves after request completion.
 */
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

/**
 * Executes a sell trade request for the user.
 *
 * @param {number} quant - Quantity to sell.
 * @param {string} symbol - Target stock symbol.
 * @param {string | undefined} userId - Authenticated user id.
 * @param {(value: { text: string, type: 'success' | 'error' }) => void} setMessage - Toast message setter.
 * @returns {Promise<void>} Resolves after request completion.
 */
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