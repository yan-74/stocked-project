import { useEffect, useRef } from 'react'
import Header from './Header'
import Footer from './Footer'
import { Outlet } from 'react-router-dom'
import { useAuth } from './auth/useAuth'
import './Layout.css'

function Layout() {
  const { user, isLoggedIn } = useAuth();
  const closeSyncTriggeredRef = useRef(false);

  useEffect(() => {
    closeSyncTriggeredRef.current = false;

    if (!isLoggedIn || !user?.id) {
      return undefined;
    }

    const syncLastValuation = () => {
      if (closeSyncTriggeredRef.current) return;
      closeSyncTriggeredRef.current = true;

      fetch(`/api/stock/portfolio-valuations/${encodeURIComponent(user.id)}/refresh`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => {
      });
    };

    window.addEventListener('beforeunload', syncLastValuation);
    window.addEventListener('pagehide', syncLastValuation);

    return () => {
      window.removeEventListener('beforeunload', syncLastValuation);
      window.removeEventListener('pagehide', syncLastValuation);
    };
  }, [isLoggedIn, user?.id]);

  return (
    <div className="app-shell">
      <Header/>
      <main className="app-main">
        <Outlet/>
      </main>
      <Footer/>
    </div>
  );
}

export default Layout;
