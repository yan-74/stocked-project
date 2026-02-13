import { useState } from 'react';

export default function BuySell({ symbol}) {
    const [quantity, setQuantity] = useState(0);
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
                <BuyButton quantity={quantity} symbol={symbol} onClick={() => buy(quantity, symbol)} />
                <SellButton quantity={quantity} symbol={symbol} onClick={() => sell(quantity, symbol)} />
            </div>
        </div>
    )
}

function BuyButton({ quantity, symbol }) {
    return (
        <button className="bg-green-500 text-white px-4 py-2 rounded" onClick={(buy(quantity, symbol))}>Buy</button>
    )
}

function SellButton({ quantity, symbol}) {
    return (
        <button className="bg-red-500 text-white px-4 py-2 rounded" onClick={sell(quantity, symbol)}>Sell</button>
    )
}

function buy(quantity, symbol) {
    fetch('/api/transactions/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, symbol }),
    })
    .then(response => response.json());
    console.log(`Buying ${quantity} of ${symbol}`);
}

function sell(quantity, symbol) {
    fetch('/api/transactions/sell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity, symbol }),
    })
    .then(response => response.json());
    console.log(`Selling ${quantity} of ${symbol}`);
}