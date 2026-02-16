import { useState } from 'react';
import { useAuth } from '../../auth/useAuth';

export default function BuySell({ symbol}) {
    const [quantity, setQuantity] = useState(1);
    const [message, setMessage] = useState(null);
    const { user } = useAuth();

    return (
        <div className="flex flex-col items-center gap-4">
            <h2 className="text-2xl font-bold">Buy/Sell Here!</h2>
            <div className="flex gap-4">
                <input type="number" 
                    step="1" placeholder="Quantity" 
                    className="border p-2 rounded" 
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
                {message && (
                    <p className="text-red-500">{message}</p>
                )}
            </div>
        </div>

        
    )
}

function BuyButton({ quantity, symbol, userId, setMessage }) {
    return (
        <button 
            className="bg-green-500 text-white px-4 py-2 rounded" 
            onClick={async () => await buy(quantity, symbol, userId, setMessage)}>
                Buy
        </button>
    )
}

function SellButton({ quantity, symbol, userId, setMessage }) {
    return (
        <button
            className="bg-red-500 text-white px-4 py-2 rounded" 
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

        setMessage(response.Message || 'Buy successful');
    } catch (error) {
        setMessage(error);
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

        setMessage(response.Message || 'Sell successful');
    } catch (error) {
        setMessage(error.message);
    }
}