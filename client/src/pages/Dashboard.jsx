import { useEffect, useState } from 'react'
import IrtVisualizer from '../components/Visualizers/Irt-Visualizer.jsx'
import BuySell from '../components/Trading-Hub/BuySell.jsx'
import './Dashboard.css'

function Dashboard() {
  const [message, setMessage] = useState('');
  const [symbol, setSymbol] = useState('AAPL');

  useEffect(() => {
    fetch('/api/hello')
      .then(response => {
        if (!response.ok) throw new Error(`Server error: ${response.status}`);
        return response.json();
      })
      .then(data => setMessage(data.message))
      .catch(error => {
        console.error('Failed to fetch hello:', error);
        setMessage('Could not connect to server.');
      });
  }, []);

  return (
    <>
      <h1>Dashboard</h1>
      <div className="card">
        {message}
      </div>
      <IrtVisualizer symbol={symbol} />
      <BuySell symbol={symbol} />
    </>
  )
}

export default Dashboard
