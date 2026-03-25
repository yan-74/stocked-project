// client/src/auth/AuthContext.jsx

// AuthContext.jsx - Context for managing authentication state in the client app
import { useEffect, useState, useMemo } from 'react';
import { supabase } from "../supabaseClient";
import { AuthContext } from "./authContext";
import { requestStreakRefresh } from "../utils/streakRefresh";
import {
    ACCOUNT_TYPES,
    deriveRoleFromUserMetadata,
    deriveRoleState,
    normalizeAccountTypeOrThrow,
} from './roles';

const DEFAULT_ROLE_STATE = {
    accountType: ACCOUNT_TYPES.REGULAR,
    isPartner: false,
    roleLoaded: false,
};

// Authprovider -> wrapper component
// Owns and manages all auth state and logic
export function AuthProvider ({ children }) {

    const [session, setSession] = useState(null);
    const [user, setUser] = useState(null);
    const [initializing, setInitializing] = useState(true);
    const [roleState, setRoleState] = useState(DEFAULT_ROLE_STATE);

    // useEffect() -> on mount, restore session or subscribe to changes
    useEffect(() => {

        // flag to avoid updating state after unmount
        let active = true;

        let profileRequestId = 0;

        const applyResolvedRole = (nextRole, requestId) => {
            if (!active || requestId !== profileRequestId) {
                return;
            }

            setRoleState({
                ...nextRole,
                roleLoaded: true,
            });
        };

        const resolveRoleForSession = async (nextSession, nextUser) => {
            const requestId = ++profileRequestId;

            if (!nextSession?.access_token) {
                applyResolvedRole(
                    nextUser ? deriveRoleFromUserMetadata(nextUser) : {
                        accountType: ACCOUNT_TYPES.REGULAR,
                        isPartner: false,
                    },
                    requestId
                );
                return;
            }

            try {
                const response = await fetch('/api/auth/profile', {
                    headers: {
                        Authorization: `Bearer ${nextSession.access_token}`,
                    },
                });

                if (!response.ok) {
                    throw new Error(`Failed to fetch auth profile (${response.status})`);
                }

                const profile = await response.json();
                applyResolvedRole(deriveRoleState(profile), requestId);
            } catch (error) {
                console.error('Failed to resolve role from profile:', error);
                applyResolvedRole(deriveRoleFromUserMetadata(nextUser), requestId);
            }
        };

        //Check if a session already exists (page refresh case)
        const init = async () => {
            const { data, error } = await supabase.auth.getSession();
            if (!active) return;
            if (error) console.error(error);

            const nextSession = data?.session ?? null;
            const nextUser = data?.session?.user ?? null;

            setSession(nextSession);
            setUser(nextUser);
            await resolveRoleForSession(nextSession, nextUser);

            setInitializing(false);
        };

        init();

        //Listen for auth changes (login, logout, token refresh)
        const { data: subscription } = supabase.auth.onAuthStateChange(
            (_event, newSession) => {
                // Whenever auth state changes, update our state
                setSession(newSession ?? null);
                setUser(newSession?.user ?? null);
                setRoleState((prev) => ({
                    ...prev,
                    roleLoaded: false,
                }));
                void resolveRoleForSession(newSession ?? null, newSession?.user ?? null);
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
            // username is stored in Supabase user metadata so the DB trigger
            // (handle_new_user) can read it and populate the profiles table.
            async register(email, password, username, accountType = "regular") {
                const normalizedAccountType = normalizeAccountTypeOrThrow(accountType);
                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        data: {
                            username: username?.trim() || null,
                            account_type: normalizedAccountType,
                            is_partner: normalizedAccountType === "partner",
                        },
                    },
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

                const accessToken = data?.session?.access_token;
                if (accessToken) {
                    // Record explicit login events only here, not during session restore.
                    void fetch('/api/auth/login-activity', {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${accessToken}`,
                        },
                    })
                        .then((response) => {
                            if (!response.ok) {
                                throw new Error(`Login activity failed with status ${response.status}`);
                            }
                            requestStreakRefresh();
                        })
                        .catch((activityError) => {
                            console.error('Failed to record login activity:', activityError);
                        });
                }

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
        accountType: roleState.accountType,
        isPartner: roleState.isPartner,
        roleLoaded: roleState.roleLoaded,
        isLoggedIn: !!user,   
        ...actions,           
        };
    }, [session, user, initializing, roleState.accountType, roleState.isPartner, roleState.roleLoaded, actions]);

    return (
        <AuthContext.Provider value={value}>
        {children}
        </AuthContext.Provider>
    );
}
