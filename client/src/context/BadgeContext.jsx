import { createContext, useContext, useCallback, useState } from "react";
import { BADGES } from "../auth/badges";
import { supabase } from "../supabaseClient";

const BadgeContext = createContext();

/* eslint-disable react-refresh/only-export-components */

export function BadgeProvider({ children }) {
  const [pendingNotifications, setPendingNotifications] = useState([]);

  const checkAndAwardBadges = useCallback(async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) return [];

      const response = await fetch('/api/badges/check', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) return [];

      const result = await response.json();
      
      // Return badge objects for any newly earned badges
      const newBadgeObjects = result.newBadges?.map(badgeKey => 
        BADGES.find(b => b.key === badgeKey)
      ).filter(Boolean) || [];

      if (newBadgeObjects.length > 0) {
        setPendingNotifications(prev => [...prev, ...newBadgeObjects]);
      }

      return newBadgeObjects;
    } catch (error) {
      console.error('Error checking badges:', error);
      return [];
    }
  }, []);

  return (
    <BadgeContext.Provider value={{ 
      checkAndAwardBadges, 
      pendingNotifications,
      setPendingNotifications 
    }}>
      {children}
    </BadgeContext.Provider>
  );
}

export function useBadges() {
  const context = useContext(BadgeContext);
  if (!context) {
    throw new Error('useBadges must be used within BadgeProvider');
  }
  return context;
}