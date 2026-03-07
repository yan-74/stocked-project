import { useState, useEffect } from 'react';
import Header from './Header'
import Footer from './Footer'
import { Outlet, useLocation } from 'react-router-dom'
import { useBadges } from './context/BadgeContext';
import BadgeNotification from './components/BadgeNotification';
import './Layout.css'

function Layout() {
  const { pendingNotifications, setPendingNotifications } = useBadges();
  const [displayedNotifications, setDisplayedNotifications] = useState([]);
  const location = useLocation();

  // When pendingNotifications change, add them to displayed list
  useEffect(() => {
    if (pendingNotifications.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplayedNotifications(prev => [...prev, ...pendingNotifications]);
      setPendingNotifications([]);
    }
  }, [pendingNotifications, setPendingNotifications]);

  const isDashboard = location.pathname === '/';

  return (
    <div className="app-shell">
      <Header/>
      <main className="app-main">
        <Outlet/>
      </main>
      {!isDashboard && <Footer/>}

      {/* Badge Notifications - show on any page */}
      {displayedNotifications.map((badge, index) => (
        <BadgeNotification
          key={`${badge.key}-${index}`}
          badge={badge}
          onClose={() => {
            setDisplayedNotifications(prev => prev.filter((_, i) => i !== index));
          }}
        />
      ))}
    </div>
  );
}

export default Layout;
