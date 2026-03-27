import { useState, useEffect } from 'react';
import Header from './Header'
import Footer from './Footer'
import { Outlet, useLocation } from 'react-router-dom'
import { useBadges } from './context/BadgeContext';
import BadgeNotification from './components/BadgeNotification';
import { useAuth } from './auth/useAuth';
import AiMentorFAB from './components/AiMentor/AiMentorFAB';
import AiMentorChat from './components/AiMentor/AiMentorChat';
import './components/AiMentor/AiMentorFAB.css';
import './components/AiMentor/AiMentorChat.css';
import './Layout.css'

function Layout() {
  const { isLoggedIn } = useAuth();
  const { pendingNotifications, setPendingNotifications } = useBadges();
  const [displayedNotifications, setDisplayedNotifications] = useState([]);
  const [isMentorOpen, setIsMentorOpen] = useState(false);
  const location = useLocation();
  const isLandingRoute = location.pathname === '/';
  const hiddenMentorRoutes = new Set([
    '/',
    '/about',
    '/login',
    '/register',
    '/profile',
    '/reset-password-request',
    '/reset-password'
  ]);
  // Keep mentor entry point only on in-app routes where the assistant is relevant.
  const shouldShowMentor = isLoggedIn && !hiddenMentorRoutes.has(location.pathname);

  // When pendingNotifications change, add them to displayed list
  useEffect(() => {
    if (pendingNotifications.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplayedNotifications(prev => [...prev, ...pendingNotifications]);
      setPendingNotifications([]);
    }
  }, [pendingNotifications, setPendingNotifications]);

  useEffect(() => {
    if (!shouldShowMentor) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsMentorOpen(false);
    }
  }, [shouldShowMentor]);

  return (
    <div className={`app-shell${isLandingRoute ? ' app-shell-landing' : ''}`}>
      <Header/>
      {/* key={pathname} forces React to remount on route change, re-triggering the fade. */}
      <main
        key={location.pathname}
        className={`app-main page-fade${isLandingRoute ? ' app-main-landing' : ''}`}
      >
        <Outlet/>
      </main>
      {/* Only show the global footer on the marketing landing page */}
      {isLandingRoute && <Footer/>}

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

      {shouldShowMentor ? (
        <>
          <AiMentorFAB onClick={() => setIsMentorOpen(true)} />
          <AiMentorChat isOpen={isMentorOpen} onClose={() => setIsMentorOpen(false)} />
        </>
      ) : null}
    </div>
  );
}

export default Layout;
