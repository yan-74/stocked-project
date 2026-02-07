import { useEffect, useState } from 'react'
import IrtVisualizer from '../components/Visualizers/Irt-Visualizer.jsx'
import './Dashboard.css'

function Dashboard() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/hello')
      .then(response => response.json())
      .then(data => setMessage(data.message));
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
