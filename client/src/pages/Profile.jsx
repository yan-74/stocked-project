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

  const [status, setStatus] = useState({ type: "", text: "" });
  const [showStartUnlocked, setShowStartUnlocked] = useState(false);

  const [avatarFile, setAvatarFile] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const unlockedBadges = useMemo(() => {
    return new Set(profile?.badges ?? []);
  }, [profile]);
<<<<<<< HEAD

  const getPublicAvatarUrl = (path) => {
    const { data } = supabase.storage.from("profile-avatars").getPublicUrl(path);
    return data.publicUrl;
  };

  const uploadAvatar = async (file) => {
    if (!user) return null;
    if (!file) return null;

    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `${user.id}/avatar.${ext}`;

    setUploadingAvatar(true);
    setStatus({ type: "", text: "" });

    const { error: uploadError } = await supabase.storage
      .from("profile-avatars")
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: "3600",
      });

    if (uploadError) {
      setUploadingAvatar(false);
      setStatus({ type: "error", text: uploadError.message });
      return null;
    }

    const publicUrl = getPublicAvatarUrl(filePath);

    const { data: updated, error: dbError } = await supabase
      .from("profiles")
      .update({ avatar_url: publicUrl })
      .eq("id", user.id)
      .select("id, username, avatar_url, created_at, badges")
      .single();

    setUploadingAvatar(false);

    if (dbError) {
      setStatus({ type: "error", text: dbError.message });
      return null;
    }

    setProfile(updated);
    setStatus({ type: "success", text: "Avatar updated." });

    return publicUrl;
  };

  const onAvatarFileChange = (e) => {
    const file = e.target.files?.[0] ?? null;
    setAvatarFile(file);
  };

  const onUploadAvatar = async (e) => {
    e.preventDefault();
    if (!avatarFile) {
      setStatus({ type: "error", text: "Please choose an image file first." });
      return;
    }
    await uploadAvatar(avatarFile);
    setAvatarFile(null);
  };

  // Load profile on mount (and when user changes)
<<<<<<< HEAD
  useEffect(() => {
=======
   useEffect(() => {
=======
>>>>>>> faaea25 (Profile.jsx: remove url avatar upload and make file upload standart)

  const getPublicAvatarUrl = (path) => {
    const { data } = supabase.storage.from("profile-avatars").getPublicUrl(path);
    return data.publicUrl;
  };

  const uploadAvatar = async (file) => {
    if (!user) return null;
    if (!file) return null;

    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `${user.id}/avatar.${ext}`;

    setUploadingAvatar(true);
    setStatus({ type: "", text: "" });

    const { error: uploadError } = await supabase.storage
      .from("profile-avatars")
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: "3600",
      });

    if (uploadError) {
      setUploadingAvatar(false);
      setStatus({ type: "error", text: uploadError.message });
      return null;
    }

    const publicUrl = getPublicAvatarUrl(filePath);

    const { data: updated, error: dbError } = await supabase
      .from("profiles")
      .update({ avatar_url: publicUrl })
      .eq("id", user.id)
      .select("id, username, avatar_url, created_at, badges")
      .single();

    setUploadingAvatar(false);

<<<<<<< HEAD
>>>>>>> f66cfca (Profile.jsx: add state for avatar and add helpers in useEffect() to interact with avatar icon)
=======
    if (dbError) {
      setStatus({ type: "error", text: dbError.message });
      return null;
    }

    setProfile(updated);
    setStatus({ type: "success", text: "Avatar updated." });

    return publicUrl;
  };

  const onAvatarFileChange = (e) => {
    const file = e.target.files?.[0] ?? null;
    setAvatarFile(file);
  };

  const onUploadAvatar = async (e) => {
    e.preventDefault();
    if (!avatarFile) {
      setStatus({ type: "error", text: "Please choose an image file first." });
      return;
    }
    await uploadAvatar(avatarFile);
    setAvatarFile(null);
  };

  // Load profile on mount (and when user changes)
  useEffect(() => {
>>>>>>> faaea25 (Profile.jsx: remove url avatar upload and make file upload standart)
    if (initializing) return;
    if (!user) return;

    const load = async () => {
      setLoadingProfile(true);
      setStatus({ type: "", text: "" });
<<<<<<< HEAD
=======

>>>>>>> faaea25 (Profile.jsx: remove url avatar upload and make file upload standart)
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

  // Main profile UI
  return (
    <div style={{ padding: 16, maxWidth: 1100, margin: "0 auto" }}>
      <h1 style={{ marginBottom: 12 }}>Profile</h1>

      {showStartUnlocked && (
        <div style={{ padding: 12, border: "1px solid #ddd", marginBottom: 16 }}>
          Unlocked: <strong>Start</strong> badge (thanks for registering!)
        </div>
      )}

      {status.text && (
        <div
          style={{
            padding: 12,
            border: "1px solid #ddd",
            marginBottom: 16,
            color: status.type === "error" ? "crimson" : "inherit",
          }}
        >
          {status.text}
        </div>
      )}

      {loadingProfile && !profile ? (
        <div>Loading profile…</div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "360px 1fr",
            gap: 24,
            alignItems: "start",
          }}
        >
          {/* LEFT: profile info */}
          <div style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "grid", gap: 12 }}>
              <img
                src={profile?.avatar_url || defaultAvatar}
                alt="avatar"
                style={{
                  width: 160,
                  height: 160,
                  borderRadius: 16,
                  objectFit: "cover",
                  border: "1px solid #ddd",
                }}
              />

              <div style={{ display: "grid", gap: 8 }}>
                <label style={{ display: "grid", gap: 4 }}>
                  <span>Upload profile picture</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={onAvatarFileChange}
                    disabled={uploadingAvatar}
                  />
                </label>

                <button
                  type="button"
                  onClick={onUploadAvatar}
                  disabled={!avatarFile || uploadingAvatar}
                  style={{ padding: 10, width: "fit-content" }}
                >
                  {uploadingAvatar ? "Uploading…" : "Upload avatar"}
                </button>
              </div>

              <div style={{ borderTop: "1px solid #ddd", paddingTop: 12, display: "grid", gap: 6, opacity: 0.9 }}>
                <div><strong>Email:</strong> {user.email}</div>
                <div style={{ wordBreak: "break-all" }}><strong>User ID:</strong> {user.id}</div>
              </div>

              {/* Profile editor */}
              <form onSubmit={onSave} style={{ display: "grid", gap: 10, marginTop: 8 }}>
                <label style={{ display: "grid", gap: 4 }}>
                  <span>Username</span>
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="optional"
                    style={{ padding: 10 }}
                  />
                </label>

                <button type="submit" disabled={loadingProfile} style={{ padding: 10, width: "fit-content" }}>
                  {loadingProfile ? "Saving…" : "Save changes"}
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT: badges */}
          <div>
            {/* Badges */}
            <h2 style={{ marginBottom: 12 }}>Badges</h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: 16,
              }}
            >
              {BADGES.map((b) => {
                const unlocked = unlockedBadges.has(b.key);

                return (
                  <div
                    key={b.key}
                    style={{
                      border: "1px solid #ddd",
                      borderRadius: 12,
                      padding: 12,
                      textAlign: "center",
                      position: "relative",
                      overflow: "hidden",
                      opacity: unlocked ? 1 : 0.5,
                      minHeight: 170,
                      display: "grid",
                      placeItems: "center",
                      gap: 6,
                    }}
                    title={unlocked ? "Unlocked" : "Locked: do more courses to unlock"}
                  >
                    <img
                      src={b.img}
                      alt={b.label}
                      style={{ width: 96, height: 96, objectFit: "contain" }}
                    />
                    <div style={{ fontWeight: 600 }}>{b.label}</div>

                    {!unlocked && (
                      <div style={{ fontSize: 12 }}>
                        Locked — complete more courses
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
