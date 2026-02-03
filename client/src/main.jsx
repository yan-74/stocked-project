import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { supabase } from "./supabaseClient";
import './index.css'
import App from './App.jsx'

supabase.auth.getSession().then(({ data, error }) => {
  console.log("session:", data?.session);
  console.log("error:", error);
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
