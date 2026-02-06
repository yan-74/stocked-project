import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";
import { useAuth } from "../auth/useAuth";
import { BADGES } from "../auth/badges";

import defaultAvatar from "../assets/react.svg";

export default function Profile() {
  const { user, initializing } = useAuth();

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profile, setProfile] = useState(null);

  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  const [status, setStatus] = useState({ type: "", text: "" });
  const [showStartUnlocked, setShowStartUnlocked] = useState(false);

  const unlockedBadges = useMemo(() => {
    return new Set(profile?.badges ?? []);
  }, [profile]);
  
  // Load profile on mount (and when user changes)
   useEffect(() => {
    if (initializing) return;
    if (!user) return;

    const load = async () => {
      setLoadingProfile(true);
      setStatus({ type: "", text: "" });
      
      // Fetch profile data from Supabase here
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, avatar_url, created_at, badges")
        .eq("id", user.id)
        .single();

      if (error) {
        setStatus({ type: "error", text: error.message });
        setProfile(null);
        setLoadingProfile(false);
        return;
      }

      setProfile(data);
      setUsername(data.username ?? "");
      setAvatarUrl(data.avatar_url ?? "");
      setLoadingProfile(false);

      // One-time “Start badge unlocked” notification (per browser)
      // we track this with browser's localStorage
      // [Note - green badge unlocked on registration, other badges need to be earned]
      const hasStart = (data.badges ?? []).includes("start");
      const alreadyShown = localStorage.getItem("shown_start_badge") === "1";
      if (hasStart && !alreadyShown) {
        setShowStartUnlocked(true);
        localStorage.setItem("shown_start_badge", "1");
      }
    };

    load();
  }, [initializing, user]);

  // Save profile changes
  const onSave = async (e) => {
    e.preventDefault();
    setStatus({ type: "", text: "" });

    if (!user) return;

    const trimmedUsername = username.trim();

    if (trimmedUsername.length > 0 && trimmedUsername.length < 3) {
      setStatus({ type: "error", text: "Username must be at least 3 characters (or leave it empty)." });
      return;
    }

    setLoadingProfile(true);

    const updates = {
      username: trimmedUsername.length === 0 ? null : trimmedUsername,
      avatar_url: avatarUrl.trim().length === 0 ? null : avatarUrl.trim(),
    };

    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("id, username, avatar_url, created_at, badges")
      .single();

    if (error) {
      setStatus({ type: "error", text: error.message });
      setLoadingProfile(false);
      return;
    }

    setProfile(data);
    setStatus({ type: "success", text: "Profile updated." });
    setLoadingProfile(false);
  };

  if (initializing) return <div style={{ padding: 16 }}>Loading auth…</div>;
  if (!user) return <div style={{ padding: 16 }}>Not logged in.</div>;

}
