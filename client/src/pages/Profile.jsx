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
}
