import { useEffect, useState } from 'react'
import './Dashboard.css'

function Dashboard() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/test')
      .then(response => response.json())
      .then(data => setMessage(data.message));
  }, []);

  return (
    <>
      <h1>Vite + React</h1>
      <div className="card">
        {message}
      </div>
      <p className="read-the-docs">
        Click on the Vite and React logos to learn more
      </p>
    </>
  )
}

export default Dashboard
