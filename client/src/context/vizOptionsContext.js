import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

const LOCAL_KEY = 'vizOptions';

export const defaultVizOptions = {
  layout: {
    background: { color: '#0b1020' },
    textColor: '#d1d4dc',
  },
  grid: {
    vertLines: { color: 'rgba(255,255,255,0.05)' },
    horzLines: { color: 'rgba(255,255,255,0.05)' },
  },
  crosshair: {
    vertLine: { color: 'rgba(255,255,255,0.08)' },
    horzLine: { color: 'rgba(255,255,255,0.08)' },
  },
  candlestick: {
    upColor: '#22c55e',
    downColor: '#ef4444',
    borderVisible: false,
    wickUpColor: '#22c55e',
    wickDownColor: '#ef4444',
  },
  baseline: {
    baseValue: { type: 'price', price: 100 },
    topLineColor: '#22c55e',
    topFillColor1: 'rgba(34,197,94,0.4)',
    topFillColor2: 'rgba(34,197,94,0.05)',
    bottomLineColor: '#ef4444',
    bottomFillColor1: 'rgba(239,68,68,0.4)',
    bottomFillColor2: 'rgba(239,68,68,0.05)',
  },
};

const VizOptionsContext = createContext({ vizOptions: defaultVizOptions, setVizOptions: () => {} });

export function VizOptionsProvider({ children }) {
  //fetches options from localStorage first, if none then use default options instead
  const [vizOptions, setVizOptionsState] = useState(() => {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      return raw ? JSON.parse(raw) : defaultVizOptions;
    } catch (e) {
      console.error(e.message);
      return defaultVizOptions;
    }
  });

  //asynchronously fetch profile.settings from db which then merges with current settings
  useEffect(() => {
    let mounted = true;

    async function loadFromProfile() {
      try {
        const { data: { user } = {} } = await supabase.auth.getUser();
        if (!mounted) return;
        if (user && user.id) {
          const { data, error } = await supabase
            .from('profiles')
            .select('settings')
            .eq('id', user.id)
            .single();

          if (!error && data && data.settings) {
            setVizOptionsState((prev) => ({ ...prev, ...data.settings }));
          }
        }
      } catch (err) {
        // ignore and keep local options
        console.error('Failed loading viz options', err);
      }
    }

    loadFromProfile();

    return () => {
      mounted = false;
    };
  }, []);

  // Persist function
  const setVizOptions = async (nextOptions) => {
    const merged = { ...vizOptions, ...nextOptions };
    setVizOptionsState(merged);

    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(merged));
    } catch (e) {
      console.error('Failed saving viz options to localStorage', e);
    }

    try {
      const { data: { user } = {} } = await supabase.auth.getUser();
      if (user && user.id) {
        await supabase.from('profiles').update({ settings: merged }).eq('id', user.id);
      }
    } catch (err) {
      console.error('Failed saving viz options to Supabase', err);
    }
  };

  return (
    <VizOptionsContext.Provider value={{ vizOptions, setVizOptions }}>
      {children}
    </VizOptionsContext.Provider>
  );
}

export function useVizOptions() {
  return useContext(VizOptionsContext);
}

export default VizOptionsContext;
