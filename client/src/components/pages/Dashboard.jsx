import { useEffect, useState } from 'react'
import IrtVisualizer from '../components/Visualizers/Irt-Visualizer.jsx'
import './Dashboard.css'

function Dashboard() {
  const [message, setMessage] = useState('');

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
      <IrtVisualizer symbol="AAPL" />
    </>
  )
}

export default Dashboard
