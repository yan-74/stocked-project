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

    // These are the actions we expose to the rest of the app
    // useMemo -> so they are not recreated on every render
    const actions = useMemo(() => {
        return {
            async register(email, password) {
                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                });

                if (error) throw error;
                return data;
            },

            async login(email, password) {
                const { data, error } = await supabase.auth.signInWithPassword({
                    email,
                    password,
                });

                if (error) throw error;
                return data;
            },

            async logout() {
                const { error } = await supabase.auth.signOut();
                if (error) throw error;
            },

            // Manually refresh session
            // MIGHT be useful in cases of long inactivity,
            // after profile or auth-related side effects
            async refreshSession() {
                const { data, error } = await supabase.auth.getSession();
                if (error) throw error;

                setSession(data?.session ?? null);
                setUser(data?.session?.user ?? null);

                return data?.session ?? null;
            },
        };
    }, []);

    // This is the value exposed to all consumers of useAuth()
    // useMemo -> to ensure stable reference unless something actually changes
    const value = useMemo(() => {
        return {
        session,             
        user,                 
        initializing,         
        isLoggedIn: !!user,   
        ...actions,           
        };
    }, [session, user, initializing, actions]);

    return (
        <AuthContext.Provider value={value}>
        {children}
        </AuthContext.Provider>
    );
}

// Custom hook to consume the AuthContext
export function useAuth() {
  const ctx = useContext(AuthContext);

  //(calling useAuth outside AuthProvider)
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }

  return ctx;
}