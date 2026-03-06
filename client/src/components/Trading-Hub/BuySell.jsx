import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import { requestStreakRefresh } from '../../utils/streakRefresh';
import './buySell.css';

/**
 * Buy/Sell trade form for the selected stock symbol.
 * Handles quantity input, action feedback, and trade notifications.
 *
 * @param {{ symbol: string }} props - Component props.
 * @returns {JSX.Element} Buy/sell controls.
 */
export default function BuySell({
    symbol,
    pricePerShare = 0,
    sharesFormatter,
    heldShares = 0,
    availableBalance = 0,
}) {
    const [quantity, setQuantity] = useState(1);
    const [side, setSide] = useState('buy');
    const [message, setMessage] = useState(null);
    const { session } = useAuth();
    const hasSellableShares = Number.isFinite(heldShares) && heldShares > 0;
    const activeSide = hasSellableShares ? side : 'buy';

    useEffect(() => {
        if (!message) {
            return undefined;
        }

        const timer = setTimeout(() => setMessage(null), 3200);
        return () => clearTimeout(timer);
    }, [message]);

    const safeQuantity = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
    const safePrice = Number.isFinite(pricePerShare) ? pricePerShare : 0;
    const safeBalance = Number.isFinite(availableBalance) && availableBalance > 0 ? availableBalance : 0;
    const estimatedTotal = safePrice * safeQuantity;
    const displayShares = sharesFormatter
        ? sharesFormatter.format(safeQuantity)
        : String(safeQuantity);
    const exceedsBalance = estimatedTotal > safeBalance;
    const exceedsHeldShares = safeQuantity > heldShares;
    const isBuyActionDisabled = safeQuantity <= 0 || exceedsBalance;
    const isSellActionDisabled = !hasSellableShares || safeQuantity <= 0 || exceedsHeldShares;

    return (
        <div className="buy-sell-card">
            <div className="buy-sell-side-toggle" role="tablist" aria-label="Order side">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSide === 'buy'}
                    className={`buy-sell-side-button buy ${activeSide === 'buy' ? 'active' : ''}`}
                    onClick={() => setSide('buy')}
                >
                    Buy
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSide === 'sell'}
                    className={`buy-sell-side-button sell ${activeSide === 'sell' ? 'active' : ''}`}
                    onClick={() => setSide('sell')}
                    disabled={!hasSellableShares}
                    title={!hasSellableShares ? 'You need shares to sell.' : undefined}
                >
                    Sell
                </button>
            </div>

            <label className="buy-sell-label" htmlFor="sandbox-quantity-input">Number of Shares</label>
            <input
                id="sandbox-quantity-input"
                type="number"
                step="1"
                min="1"
                placeholder="Quantity"
                className="buy-sell-quantity"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
            />

            <div className="buy-sell-summary" aria-label="Trade estimate summary">
                <p className="buy-sell-summary-row">
                    <span>Price per share</span>
                    <strong>{safePrice ? `$${safePrice.toFixed(2)}` : '--'}</strong>
                </p>
                <p className="buy-sell-summary-row">
                    <span>Shares</span>
                    <strong>{displayShares}</strong>
                </p>
                <p className="buy-sell-summary-row total">
                    <span>Estimated Total</span>
                    <strong>${estimatedTotal.toFixed(2)}</strong>
                </p>
            </div>

            {activeSide === 'buy' ? (
                <BuyButton
                    quantity={safeQuantity}
                    symbol={symbol}
                    token={session?.access_token}
                    setMessage={setMessage}
                    disabled={isBuyActionDisabled}
                />
            ) : (
                <SellButton
                    quantity={safeQuantity}
                    symbol={symbol}
                    token={session?.access_token}
                    setMessage={setMessage}
                    disabled={isSellActionDisabled}
                />
            )}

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
function BuyButton({ quantity, symbol, token, setMessage, disabled = false }) {
    return (
        <button
            className="buy-sell-button buy"
            onClick={async () => await buy(quantity, symbol, token, setMessage)}
            disabled={disabled}
            title={disabled ? 'Estimated total exceeds available balance.' : undefined}>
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
function SellButton({ quantity, symbol, token, setMessage, disabled = false }) {
    return (
        <button
            className="buy-sell-button sell"
            onClick={async () => await sell(quantity, symbol, token, setMessage)}
            disabled={disabled}
            title={disabled ? 'You do not hold enough shares for this sell quantity.' : undefined}>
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
async function buy(quant, symbol, token, setMessage) {
    try {
        const resp = await fetch(`/api/transactions/buy/${symbol}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ quant }),
        })

        const response = await resp.json();

        if (!resp.ok) {
            throw new Error(response.Error || 'Buy failed');
        }

        setMessage({ text: response.Message || 'Buy successful', type: 'success' });
        window.dispatchEvent(new CustomEvent('sandbox-trade-complete'));
        requestStreakRefresh({ includeDelayed: true });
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
async function sell(quant, symbol, token, setMessage) {
    try {
        const resp = await fetch(`/api/transactions/sell/${symbol}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ quant }),
        })

        const response = await resp.json();

        if (!resp.ok) {
            throw new Error(response.Error || 'Sell failed');
        }

        setMessage({ text: response.Message || 'Sell successful', type: 'success' });
        window.dispatchEvent(new CustomEvent('sandbox-trade-complete'));
        requestStreakRefresh({ includeDelayed: true });
    } catch (error) {
        setMessage({ text: error.message || 'Sell failed', type: 'error' });
    }
}