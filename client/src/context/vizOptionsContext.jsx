import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import VizOptionsContext from './vizContext';
import defaultVizOptions from './vizDefaults';

const LOCAL_KEY = 'vizOptions';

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

