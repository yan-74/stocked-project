// AuthContext.jsx - Context for managing authentication state in the client app
import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { supabase } from "../supabaseClient";

const AuthContext = createContext();

// Authprovider -> wrapper component
// Owns and manages all auth state and logic
export function AuthProvider ({ children }) {

    const [session, setSession] = useState(null);
    const [user, setUser] = useState(null);
    const [initializing, setInitializing] = useState(true);

    // useEffect() -> on mount, restore session or subscribe to changes
    useEffect(() => {

        // flag to avoid updating state after unmount
        let active = true;

        //Check if a session already exists (page refresh case)
        const init = async () => {
            const { data, error } = await supabase.auth.getSession();
            if (!active) return;
            if (error) console.error(error);

            setSession(data?.session ?? null);
            setUser(data?.session?.user ?? null);

            setInitializing(false);
        };

        init();

        //Listen for auth changes (login, logout, token refresh)
        const { data: subscription } = supabase.auth.onAuthStateChange(
            (_event, newSession) => {
                // Whenever auth state changes, update our state
                setSession(newSession ?? null);
                setUser(newSession?.user ?? null);
                setInitializing(false);
            }
        );

        return () => {
            active = false;
            subscription?.subscription?.unsubscribe?.();
        };
    }, []);
}