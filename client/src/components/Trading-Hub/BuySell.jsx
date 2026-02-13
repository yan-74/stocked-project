import { useState } from 'react';
import { useAuth } from '../../auth/useAuth';

export default function BuySell({ symbol}) {
    const [quantity, setQuantity] = useState(0);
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
                <BuyButton quantity={quantity} symbol={symbol} userId={user?.id}/>
                <SellButton quantity={quantity} symbol={symbol} userId={user?.id}/>
            </div>
        </div>
    )
}

function BuyButton({ quantity, symbol, userId }) {
    return (
        <button 
            className="bg-green-500 text-white px-4 py-2 rounded" 
            onClick={() => buy(quantity, symbol, userId)}>
                Buy
        </button>
    )
}

function SellButton({ quantity, symbol, userId}) {
    return (
        <button
            className="bg-red-500 text-white px-4 py-2 rounded" 
            onClick={() => sell(quantity, symbol, userId)}>
                Sell
        </button>
    )
}

function buy(quant, symbol, userId) {
    fetch(`/api/transactions/buy/${symbol}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quant, id: userId }),
    })
    .then(response => response.json());
    console.log(`Buying ${quant} of ${symbol} for user ${userId}`);
}

function sell(quant, symbol, userId) {
    fetch(`/api/transactions/sell/${symbol}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quant, id: userId }),
    })
    .then(response => response.json());
    console.log(`Selling ${quant} of ${symbol}`);
}