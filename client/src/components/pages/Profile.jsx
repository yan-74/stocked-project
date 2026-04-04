import { Link, useParams } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { AreaSeries, CandlestickSeries, createChart } from "lightweight-charts";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../../auth/useAuth";
import { BADGES } from "../../auth/badges";
import { validateUsername } from "../../auth/usernameValidator";
import { validateBio } from "../../auth/bioValidator";
import Skeleton from "../common/Skeleton";
import GlareHover from "../common/GlareHover";
import "./Profile.css";

import defaultAvatar from "../../assets/react.svg";
import lockIcon from "../../assets/Icons/unlock.png";
import { useVizOptions } from "../../context/vizContext";
import defaultVizOptions from "../../context/vizDefaults";
import {
  decideCourseAccessRequest,
  fetchPartnerCourseLearnerProgress,
  fetchPartnerCourseRequests,
  getAccessStatusLabel,
  isPartnerCourseAccessEnabled,
} from "../../utils/courseAccess";

const PREVIEW_AREA_DATA = [
  { time: "2024-01-01", value: 100 },
  { time: "2024-01-02", value: 103 },
  { time: "2024-01-03", value: 101 },
  { time: "2024-01-04", value: 106 },
  { time: "2024-01-05", value: 108 },
  { time: "2024-01-06", value: 107 },
  { time: "2024-01-07", value: 110 },
];

const PREVIEW_CANDLE_DATA = [
  { time: "2024-01-01", open: 95, high: 104, low: 93, close: 102 },
  { time: "2024-01-02", open: 102, high: 108, low: 100, close: 105 },
  { time: "2024-01-03", open: 105, high: 107, low: 98, close: 99 },
  { time: "2024-01-04", open: 99, high: 103, low: 96, close: 101 },
  { time: "2024-01-05", open: 101, high: 109, low: 100, close: 108 },
  { time: "2024-01-06", open: 108, high: 112, low: 105, close: 106 },
  { time: "2024-01-07", open: 106, high: 113, low: 105, close: 111 },
];

function ChartSettingsPreview({ options }) {
  const [previewType, setPreviewType] = useState("area");
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const chart = createChart(container, {
      width: Math.max(280, Math.floor(container.clientWidth || 0)),
      height: 210,
      layout: options?.layout || defaultVizOptions.layout,
      grid: options?.grid || defaultVizOptions.grid,
      rightPriceScale: {
        borderColor: "rgba(156, 163, 175, 0.24)",
      },
      timeScale: {
        borderColor: "rgba(156, 163, 175, 0.24)",
        timeVisible: false,
        secondsVisible: false,
      },
    });

    if (options?.crosshair) {
      chart.applyOptions({ crosshair: options.crosshair });
    }

    if (previewType === "candlestick") {
      const candleSeries = chart.addSeries(
        CandlestickSeries,
        options?.candlestick || defaultVizOptions.candlestick
      );
      candleSeries.setData(PREVIEW_CANDLE_DATA);
    } else {
      const areaSeries = chart.addSeries(
        AreaSeries,
        options?.area || defaultVizOptions.area
      );
      areaSeries.setData(PREVIEW_AREA_DATA);
    }

    chart.timeScale().fitContent();

    const onResize = () => {
      if (!containerRef.current) return;
      chart.resize(Math.max(280, Math.floor(containerRef.current.clientWidth || 0)), 210);
      chart.timeScale().fitContent();
    };

    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      chart.remove();
    };
  }, [options, previewType]);

  return (
    <section className="profile-chart-preview" aria-label="Chart preview">
      <div className="profile-chart-preview-header">
        <p className="profile-chart-preview-label">Live preview</p>
        <div className="profile-chart-preview-toggle" role="tablist" aria-label="Preview chart type">
          <button
            type="button"
            className={`profile-preview-toggle-btn ${previewType === "area" ? "active" : ""}`}
            onClick={() => setPreviewType("area")}
          >
            Area
          </button>
          <button
            type="button"
            className={`profile-preview-toggle-btn ${previewType === "candlestick" ? "active" : ""}`}
            onClick={() => setPreviewType("candlestick")}
          >
            Candlestick
          </button>
        </div>
      </div>

      <div ref={containerRef} className="profile-chart-preview-canvas" />
    </section>
  );
}

function AuthLoadingSkeleton() {
  return (
    <div className="profile-page">
      <div className="profile-shell">
        <div style={{ maxWidth: 540 }}>
          <Skeleton height={26} width="10rem" />
          <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
            <Skeleton height={16} width="75%" />
            <Skeleton height={16} width="58%" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfileLoadingSkeleton() {
  return (
    <div className="profile-grid">
      <div className="profile-card">
        <div style={{ display: "grid", gap: 12, placeItems: "center" }}>
          <Skeleton height={160} width={160} rounded={80} />
          <Skeleton height={12} width="55%" />
          <Skeleton height={34} width="100%" rounded={8} />
          <Skeleton height={34} width="8.5rem" rounded={8} />
          <Skeleton height={1} width="100%" rounded={0} />
          <Skeleton height={12} width="78%" />
          <Skeleton height={12} width="92%" />
          <Skeleton height={12} width="26%" />
          <Skeleton height={36} width="100%" rounded={8} />
          <Skeleton height={34} width="7.5rem" rounded={8} />
        </div>
      </div>

      <div>
        <Skeleton height={24} width="6.5rem" style={{ marginBottom: 12 }} />
        <div className="profile-badges-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={`profile-badge-skeleton-${index}`}
              className="profile-badge-card"
            >
              <Skeleton height={96} width={96} />
              <Skeleton height={12} width="70%" />
              <Skeleton height={10} width="55%" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Profile() {
  const { user, session, initializing } = useAuth();
  const { userId: routeUserId } = useParams();

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profile, setProfile] = useState(null);

  const [status, setStatus] = useState({ type: "", text: "" });

  const [avatarFile, setAvatarFile] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  
  const [showUsernameModal, setShowUsernameModal] = useState(false);
  const [tempUsername, setTempUsername] = useState("");

  const [editingBio, setEditingBio] = useState(false);
  const [tempBio, setTempBio] = useState("");
  const [savingBio, setSavingBio] = useState(false);
  const [bioErrorMsg, setBioErrorMsg] = useState("");
  
  const [showResetModal, setShowResetModal] = useState(false);
  const [resettingBalance, setResettingBalance] = useState(false);

  const [showResetLearningModal, setShowResetLearningModal] = useState(false);
  const [resettingLearning, setResettingLearning] = useState(false);
  const [partnerCourses, setPartnerCourses] = useState([]);
  const [loadingPartnerCourses, setLoadingPartnerCourses] = useState(false);
  const [partnerCoursesError, setPartnerCoursesError] = useState("");
  const [selectedPartnerCourseId, setSelectedPartnerCourseId] = useState("");
  const [partnerRequests, setPartnerRequests] = useState([]);
  const [partnerLearners, setPartnerLearners] = useState([]);
  const [partnerDashboardTotals, setPartnerDashboardTotals] = useState({
    requested: 0,
    approved: 0,
    denied: 0,
    revoked: 0,
  });
  const [loadingPartnerDashboard, setLoadingPartnerDashboard] = useState(false);
  const [partnerDashboardError, setPartnerDashboardError] = useState("");
  const [requestActionById, setRequestActionById] = useState({});
  const accessFeatureEnabled = isPartnerCourseAccessEnabled();

  const viewedUserId = useMemo(() => {
    if (typeof routeUserId !== "string") return null;
    const normalized = routeUserId.trim();
    return normalized || null;
  }, [routeUserId]);

  const targetUserId = viewedUserId || user?.id || null;
  const isOwner = Boolean(user?.id) && targetUserId === user.id;
  const [showChartSettingsDrawer, setShowChartSettingsDrawer] = useState(false);

  // Viz options form state
  const { vizOptions, setVizOptions } = useVizOptions();
  const [vizForm, setVizForm] = useState(vizOptions || defaultVizOptions);
  const currentVizOptions = vizOptions || defaultVizOptions;

  const isVizDirty = useMemo(() => {
    return JSON.stringify(vizForm || defaultVizOptions) !== JSON.stringify(currentVizOptions);
  }, [vizForm, currentVizOptions]);

  const updateVizForm = (updater) => {
    setVizForm((previous) => {
      const safePrevious = previous || defaultVizOptions;
      return updater(safePrevious);
    });
  };

  const safeColorInput = (value, fallback) => {
    if (typeof value === "string" && value.startsWith("#")) {
      return value;
    }
    return fallback;
  };

  const usernameError = useMemo(() => {
    if (!tempUsername.trim()) return null;
    return validateUsername(tempUsername);
  }, [tempUsername]);

  const unlockedBadges = useMemo(() => {
    return new Set(profile?.badges ?? []);
  }, [profile]);

  const isPartnerProfile = useMemo(() => {
    if (!profile) return false;
    const accountType = typeof profile.account_type === "string" ? profile.account_type.trim().toLowerCase() : "";
    const partnerFlag = profile.is_partner === true || String(profile.is_partner).toLowerCase() === "true";
    return accountType === "partner" || partnerFlag;
  }, [profile]);

  const pendingPartnerRequests = useMemo(
    () => partnerRequests.filter((request) => request.status === "requested"),
    [partnerRequests]
  );

  const learnerProgressRows = useMemo(
    () => partnerLearners.filter((learner) => learner.status === "approved"),
    [partnerLearners]
  );

  const normalizePartnerCourseId = (courseId) => {
    if (courseId === null || courseId === undefined) return "";
    return String(courseId);
  };

  const loadPartnerDashboardData = async (courseId, accessToken) => {
    const normalizedCourseId = normalizePartnerCourseId(courseId);
    if (!normalizedCourseId || !accessToken) {
      setPartnerRequests([]);
      setPartnerLearners([]);
      setPartnerDashboardTotals({ requested: 0, approved: 0, denied: 0, revoked: 0 });
      return;
    }

    const [requests, learnersPayload] = await Promise.all([
      fetchPartnerCourseRequests({
        courseId: normalizedCourseId,
        accessToken,
      }),
      fetchPartnerCourseLearnerProgress({
        courseId: normalizedCourseId,
        accessToken,
      }),
    ]);

    setPartnerRequests(requests);
    setPartnerLearners(learnersPayload?.learners ?? []);
    setPartnerDashboardTotals(
      learnersPayload?.totals ?? { requested: 0, approved: 0, denied: 0, revoked: 0 }
    );
  };

  const handlePartnerRequestDecision = async (requestId, decision) => {
    const accessToken = session?.access_token;
    if (!accessToken || !selectedPartnerCourseId) {
      setPartnerDashboardError("Authentication required to manage requests");
      return;
    }

    const normalizedRequestId = Number(requestId);
    if (!Number.isInteger(normalizedRequestId) || normalizedRequestId <= 0) {
      setPartnerDashboardError("Invalid request id");
      return;
    }

    setPartnerDashboardError("");
    setRequestActionById((previous) => ({
      ...previous,
      [normalizedRequestId]: decision,
    }));

    try {
      await decideCourseAccessRequest({
        requestId: normalizedRequestId,
        decision,
        accessToken,
      });

      await loadPartnerDashboardData(selectedPartnerCourseId, accessToken);
    } catch (error) {
      setPartnerDashboardError(error.message || "Failed to update access request");
    } finally {
      setRequestActionById((previous) => {
        const next = { ...previous };
        delete next[normalizedRequestId];
        return next;
      });
    }
  };

  const getPublicAvatarUrl = (path) => {
    const { data } = supabase.storage.from("profile-avatars").getPublicUrl(path);
    return data.publicUrl;
  };

  const uploadAvatar = async (file) => {
    if (!user || !isOwner) return null;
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
      .select("id, username, avatar_url, created_at, badges, account_type, is_partner, bio")
      .single();

    setUploadingAvatar(false);

    if (dbError) {
      setStatus({ type: "error", text: dbError.message });
      return null;
    }

    setProfile(updated);
    setStatus({ type: "success", text: "Avatar updated successfully!" });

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
    setShowAvatarModal(false);
  };

  // Load profile on mount (and when user changes)
  useEffect(() => {
    if (initializing) return;
    if (!targetUserId) return;

    let active = true;

    const load = async () => {
      setLoadingProfile(true);
      setStatus({ type: "", text: "" });

      try {
        let data = null;

        if (isOwner && user) {
          const profileResult = await supabase
            .from("profiles")
            .select("id, username, avatar_url, created_at, badges, account_type, is_partner, bio")
            .eq("id", targetUserId)
            .maybeSingle();

          if (profileResult.error) {
            throw new Error(profileResult.error.message);
          }

          data = profileResult.data;
        } else {
          const response = await fetch(`/api/auth/public-profile/${encodeURIComponent(targetUserId)}`);
          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error || "Profile not found.");
          }

          data = result;
        }

        if (!active) return;

        if (!data) {
          setStatus({ type: "error", text: "Profile not found." });
          setProfile(null);
          setLoadingProfile(false);
          return;
        }

        setProfile(data);
        setLoadingProfile(false);
      } catch (error) {
        if (!active) return;
        setStatus({ type: "error", text: error.message || "Failed to load profile" });
        setProfile(null);
        setLoadingProfile(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [initializing, isOwner, targetUserId, user]);

  // Auto-dismiss success messages after 4 seconds
  useEffect(() => {
    if (status.type === "success" && status.text) {
      const timer = setTimeout(() => {
        setStatus({ type: "", text: "" });
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [status]);

  useEffect(() => {
    if (!profile || !targetUserId || !isPartnerProfile) {
      setPartnerCourses([]);
      setPartnerCoursesError("");
      setLoadingPartnerCourses(false);
      return;
    }

    let active = true;

    const loadPartnerCourses = async () => {
      setLoadingPartnerCourses(true);
      setPartnerCoursesError("");

      try {
        if (isOwner) {
          const accessToken = session?.access_token;
          if (!accessToken) {
            throw new Error("Authentication required to load authored courses");
          }

          const response = await fetch('/api/create-course/my-courses', {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          });

          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error || 'Failed to fetch authored courses');
          }

          if (active) {
            setPartnerCourses(result.courses ?? []);
          }
          return;
        }

        const response = await fetch(`/api/courses/partners/${encodeURIComponent(targetUserId)}/previews`);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Failed to fetch partner course previews');
        }

        if (active) {
          setPartnerCourses(result.courses ?? []);
        }
      } catch (error) {
        if (active) {
          setPartnerCourses([]);
          setPartnerCoursesError(error.message || 'Failed to fetch partner courses');
        }
      } finally {
        if (active) {
          setLoadingPartnerCourses(false);
        }
      }
    };

    void loadPartnerCourses();

    return () => {
      active = false;
    };
  }, [isOwner, isPartnerProfile, profile, session?.access_token, targetUserId]);

  useEffect(() => {
    if (!accessFeatureEnabled || !isOwner || !isPartnerProfile) {
      setSelectedPartnerCourseId("");
      setPartnerRequests([]);
      setPartnerLearners([]);
      setPartnerDashboardTotals({ requested: 0, approved: 0, denied: 0, revoked: 0 });
      setLoadingPartnerDashboard(false);
      setPartnerDashboardError("");
      setRequestActionById({});
      return;
    }

    setSelectedPartnerCourseId((previous) => {
      const hasPrevious = partnerCourses.some(
        (course) => normalizePartnerCourseId(course.id) === normalizePartnerCourseId(previous)
      );

      if (hasPrevious) {
        return normalizePartnerCourseId(previous);
      }

      return normalizePartnerCourseId(partnerCourses[0]?.id);
    });
  }, [accessFeatureEnabled, isOwner, isPartnerProfile, partnerCourses]);

  useEffect(() => {
    if (!accessFeatureEnabled || !isOwner || !isPartnerProfile || !selectedPartnerCourseId) {
      setLoadingPartnerDashboard(false);
      setPartnerDashboardError("");
      setPartnerRequests([]);
      setPartnerLearners([]);
      setPartnerDashboardTotals({ requested: 0, approved: 0, denied: 0, revoked: 0 });
      return;
    }

    let active = true;

    const load = async () => {
      const accessToken = session?.access_token;
      if (!accessToken) {
        if (!active) return;
        setPartnerDashboardError("Authentication required to load learner dashboard");
        setPartnerRequests([]);
        setPartnerLearners([]);
        setPartnerDashboardTotals({ requested: 0, approved: 0, denied: 0, revoked: 0 });
        setLoadingPartnerDashboard(false);
        return;
      }

      setLoadingPartnerDashboard(true);
      setPartnerDashboardError("");

      try {
        await loadPartnerDashboardData(selectedPartnerCourseId, accessToken);
      } catch (error) {
        if (!active) return;
        setPartnerDashboardError(error.message || "Failed to load learner dashboard");
        setPartnerRequests([]);
        setPartnerLearners([]);
        setPartnerDashboardTotals({ requested: 0, approved: 0, denied: 0, revoked: 0 });
      } finally {
        if (active) {
          setLoadingPartnerDashboard(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [accessFeatureEnabled, isOwner, isPartnerProfile, selectedPartnerCourseId, session?.access_token]);

  // Save profile changes
  const onSave = async (e) => {
    e.preventDefault();
    setStatus({ type: "", text: "" });

    if (!user || !isOwner) return;

    const trimmedUsername = tempUsername.trim();

    if (trimmedUsername.length > 0) {
      const usernameError = validateUsername(trimmedUsername);
      if (usernameError) {
        setStatus({ type: "error", text: usernameError });
        return;
      }
    }

    setLoadingProfile(true);

    const updates = {
      username: trimmedUsername.length === 0 ? null : trimmedUsername,
    };

    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("id, username, avatar_url, created_at, badges, account_type, is_partner, bio")
      .single();

    if (error) {
      setStatus({ type: "error", text: error.message });
      setLoadingProfile(false);
      return;
    }

    setProfile(data);
    setStatus({ type: "success", text: "Username updated successfully!" });
    setLoadingProfile(false);
    setShowUsernameModal(false);
    setTempUsername("");
  };

  const BIO_MAX_LENGTH = 160;

  const onSaveBio = async () => {
    if (!user || !isOwner) return;

    const trimmed = tempBio.trim();
    if (trimmed === (profile?.bio || "")) {
      setEditingBio(false);
      return;
    }

    // Profanity check before saving
    const profanityError = validateBio(trimmed);
    if (profanityError) {
      setBioErrorMsg(profanityError);
      return;
    }

    setBioErrorMsg("");
    setSavingBio(true);
    setStatus({ type: "", text: "" });

    const { data, error } = await supabase
      .from("profiles")
      .update({ bio: trimmed || null })
      .eq("id", user.id)
      .select("id, username, avatar_url, created_at, badges, account_type, is_partner, bio")
      .single();

    setSavingBio(false);

    if (error) {
      setBioErrorMsg(error.message);
      return;
    }

    setProfile(data);
    setBioErrorMsg("");
    setEditingBio(false);
    setStatus({ type: "success", text: "Bio updated successfully!" });
  };

  // Viz options save
  const onSaveViz = async (e) => {
    e.preventDefault();
    if (!isVizDirty) return;
    try {
      await setVizOptions(vizForm);
      setStatus({ type: "success", text: "Chart settings saved." });
    } catch (err) {
      setStatus({ type: "error", text: err?.message || "Failed saving chart settings" });
    }
  };

  const openChartSettingsDrawer = () => {
    setVizForm(currentVizOptions);
    setShowChartSettingsDrawer(true);
  };

  const closeChartSettingsDrawer = () => {
    setVizForm(currentVizOptions);
    setShowChartSettingsDrawer(false);
  };

  const onResetViz = async () => {
    try {
      await setVizOptions(defaultVizOptions);
      setVizForm(defaultVizOptions);
      setStatus({ type: "success", text: "Chart settings reset to defaults." });
    } catch (err) {
      setStatus({ type: "error", text: err?.message || "Failed resetting chart settings" });
    }
  };

  const onResetBalance = async () => {
    if (!user || !isOwner) return;
    
    setResettingBalance(true);
    setStatus({ type: "", text: "" });

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) {
        setStatus({ type: "error", text: "Authentication required" });
        setResettingBalance(false);
        return;
      }

      const response = await fetch(`/api/user-info/${user.id}/reset-balance`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`
        }
      });

      const result = await response.json();

      if (!response.ok) {
        setStatus({ type: "error", text: result.Error || "Failed to reset balance" });
        setResettingBalance(false);
        return;
      }

      setStatus({ type: "success", text: "Balance reset to $100,000! All stocks sold." });
      setShowResetModal(false);
      setResettingBalance(false);
    } catch (error) {
      setStatus({ type: "error", text: error.message });
      setResettingBalance(false);
    }
  };

  const onResetLearning = async () => {
    if (!user || !isOwner || isPartnerProfile) return;
    
    setResettingLearning(true);
    setStatus({ type: "", text: "" });

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) {
        setStatus({ type: "error", text: "Authentication required" });
        setResettingLearning(false);
        return;
      }

      const response = await fetch(`/api/progress/reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`
        }
      });

      const result = await response.json();

      if (!response.ok) {
        setStatus({ type: "error", text: result.error || "Failed to reset learning progress" });
        setResettingLearning(false);
        return;
      }

      // Reload profile to reflect badge changes
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id, username, avatar_url, created_at, badges, account_type, is_partner, bio")
        .eq("id", user.id)
        .single();

      if (profileData) {
        setProfile(profileData);
      }

      setStatus({ type: "success", text: "Learning progress reset! All course progress and earned badges removed." });
      setShowResetLearningModal(false);
      setResettingLearning(false);
    } catch (error) {
      setStatus({ type: "error", text: error.message });
      setResettingLearning(false);
    }
  };

  if (initializing) return <AuthLoadingSkeleton />;
  if (!targetUserId) {
    return (
      <div className="profile-page">
        <div className="profile-shell">
          <div className="profile-status error">Not logged in.</div>
        </div>
      </div>
    );
  }

  // Main profile UI
  return (
    <div className="profile-page">
      <div className="profile-shell">
        {status.text && (
          <div className={`profile-status ${status.type}`}>
            {status.text}
          </div>
        )}

        {loadingProfile ? (
          <ProfileLoadingSkeleton />
        ) : (
          <div className="profile-grid">
            {/* LEFT: profile info */}
            <div>
              <h1 className="profile-section-title">Profile</h1>
              <div className="profile-card">
              <div className="profile-card-content">
                <div className="profile-avatar-wrapper">
                  <img
                    src={profile?.avatar_url || defaultAvatar}
                    alt="avatar"
                    className="profile-avatar"
                  />
                </div>

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setShowAvatarModal(true)}
                    className="profile-btn profile-btn-secondary"
                    style={{ width: '100%' }}
                  >
                    Change profile picture
                  </button>
                )}

                <div className="profile-info-section">
                  {isOwner && user?.email && (
                    <div className="profile-info-row">
                      <strong>Email:</strong> {user.email}
                    </div>
                  )}
                  <div className="profile-info-row">
                    <strong>Username:</strong> {profile?.username || "Not set"}
                  </div>
                  <div className="profile-info-row">
                    <strong>Account type:</strong> {profile?.account_type === "partner" ? "Partner" : "Regular"}
                  </div>
                  {isOwner && user?.id && (
                    <div className="profile-info-row profile-user-id-row">
                      <strong>User ID:</strong>{" "}
                      <span className="profile-user-id-hover">
                        Hover to view
                        <span className="profile-user-id-tooltip">{user.id}</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Bio section — owners can edit, visitors see it if set */}
                {(isOwner || profile?.bio) && (
                  <div className="profile-bio-section">
                    {editingBio && isOwner ? (
                      <div className="profile-bio-edit">
                        <label htmlFor="profile-bio-input" className="profile-bio-label">
                          Bio / Tagline
                        </label>
                        <textarea
                          id="profile-bio-input"
                          className="profile-bio-textarea"
                          value={tempBio}
                          onChange={(e) => {
                            if (e.target.value.length <= BIO_MAX_LENGTH) {
                              setTempBio(e.target.value);
                              if (bioErrorMsg) setBioErrorMsg("");
                            }
                          }}
                          placeholder="Describe yourself in a sentence or two…"
                          rows={3}
                          maxLength={BIO_MAX_LENGTH}
                          disabled={savingBio}
                        />
                        {bioErrorMsg && (
                          <p className="profile-bio-error">{bioErrorMsg}</p>
                        )}
                        <div className="profile-bio-footer">
                          <span className="profile-bio-charcount">
                            {tempBio.length}/{BIO_MAX_LENGTH}
                          </span>
                          <div className="profile-bio-actions">
                            <button
                              type="button"
                              className="profile-btn profile-btn-secondary profile-bio-btn"
                              onClick={() => { setBioErrorMsg(""); setEditingBio(false); }}
                              disabled={savingBio}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="profile-btn profile-btn-primary profile-bio-btn"
                              onClick={onSaveBio}
                              disabled={savingBio}
                            >
                              {savingBio ? "Saving…" : "Save"}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="profile-bio-display">
                        {profile?.bio ? (
                          <p className="profile-bio-text">{profile.bio}</p>
                        ) : isOwner ? (
                          <p className="profile-bio-placeholder">No bio set yet.</p>
                        ) : null}
                        {isOwner && (
                          <button
                            type="button"
                            className="profile-btn profile-btn-secondary profile-bio-edit-btn"
                            onClick={() => {
                              setTempBio(profile?.bio || "");
                              setBioErrorMsg("");
                              setEditingBio(true);
                            }}
                          >
                            {profile?.bio ? "Edit bio" : "Add bio"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setTempUsername(profile?.username || "");
                      setShowUsernameModal(true);
                    }}
                    className="profile-btn profile-btn-secondary"
                    style={{ width: '100%', marginTop: '1rem' }}
                  >
                    Change username
                  </button>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={openChartSettingsDrawer}
                    className="profile-btn profile-btn-secondary"
                    style={{ width: '100%', marginTop: '1rem' }}
                  >
                    Open Chart Settings
                  </button>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setShowResetModal(true)}
                    className="profile-btn profile-btn-danger"
                    style={{ width: '100%', marginTop: '0.75rem' }}
                  >
                    Reset Balance
                  </button>
                )}

                {isOwner && !isPartnerProfile && (
                  <button
                    type="button"
                    onClick={() => setShowResetLearningModal(true)}
                    className="profile-btn profile-btn-danger"
                    style={{ width: '100%', marginTop: '0.75rem' }}
                  >
                    Reset Learning
                  </button>
                )}
              </div>
            </div>
            </div>

            {/* RIGHT: role-based content */}
            <div>
              {isPartnerProfile ? (
                <>
                  <h1 className="profile-section-title">My Courses</h1>
                  <div className="profile-courses-section">
                    {isOwner && (
                      <div className="profile-courses-actions">
                        <Link to="/courses/create" className="profile-btn profile-btn-primary profile-courses-create-btn">
                          Create Course
                        </Link>
                      </div>
                    )}

                    {loadingPartnerCourses ? (
                      <div className="profile-courses-grid" aria-hidden="true">
                        {Array.from({ length: 3 }, (_, index) => (
                          <div key={`profile-course-skeleton-${index}`} className="profile-courses-card">
                            <Skeleton height={12} width="5rem" />
                            <Skeleton height={22} width="65%" />
                            <Skeleton height={12} width="90%" />
                            <Skeleton height={12} width="75%" />
                          </div>
                        ))}
                      </div>
                    ) : partnerCoursesError ? (
                      <div className="profile-status error">{partnerCoursesError}</div>
                    ) : partnerCourses.length === 0 ? (
                      <p className="profile-courses-empty">
                        {isOwner ? "You haven't created any courses yet." : "No public partner courses yet."}
                      </p>
                    ) : (
                      <div className="profile-courses-grid">
                        {partnerCourses.map((course) => (
                          <Link
                            key={course.id}
                            to={`/courses/${course.id}`}
                            className="profile-courses-card profile-courses-card-link"
                            aria-label={`Open ${course.title}`}
                          >
                            <p className="profile-courses-card-meta">
                              {(course.difficulty || "Beginner").toString().toUpperCase()}
                            </p>
                            <h3 className="profile-courses-card-title">{course.title}</h3>
                            <p className="profile-courses-card-description">
                              {course.description || "No description provided."}
                            </p>
                            <p className="profile-courses-card-lessons">
                              {Number(course.lesson_count) || 0} lessons
                            </p>
                          </Link>
                        ))}
                      </div>
                    )}

                    {accessFeatureEnabled && isOwner && partnerCourses.length > 0 && (
                      <section className="profile-partner-dashboard" aria-label="Learner access dashboard">
                        <div className="profile-partner-dashboard-header">
                          <h2 className="profile-partner-dashboard-title">Learner Access Dashboard</h2>
                          <label className="profile-partner-dashboard-course">
                            <span>Course</span>
                            <select
                              value={selectedPartnerCourseId}
                              onChange={(event) => setSelectedPartnerCourseId(event.target.value)}
                            >
                              {partnerCourses.map((course) => (
                                <option key={course.id} value={String(course.id)}>
                                  {course.title}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <div className="profile-partner-dashboard-totals">
                          <p>Pending: {partnerDashboardTotals.requested || 0}</p>
                          <p>Approved: {partnerDashboardTotals.approved || 0}</p>
                          <p>Denied: {partnerDashboardTotals.denied || 0}</p>
                          <p>Revoked: {partnerDashboardTotals.revoked || 0}</p>
                        </div>

                        {loadingPartnerDashboard ? (
                          <div className="profile-partner-dashboard-loading" aria-hidden="true">
                            <Skeleton height={14} width="35%" />
                            <Skeleton height={12} width="95%" />
                            <Skeleton height={12} width="88%" />
                            <Skeleton height={12} width="92%" />
                          </div>
                        ) : partnerDashboardError ? (
                          <div className="profile-status error">{partnerDashboardError}</div>
                        ) : (
                          <>
                            <div className="profile-partner-dashboard-block">
                              <h3>Pending requests</h3>
                              {pendingPartnerRequests.length === 0 ? (
                                <p className="profile-courses-empty">No pending access requests.</p>
                              ) : (
                                <ul className="profile-partner-request-list">
                                  {pendingPartnerRequests.map((request) => {
                                    const isApproving = requestActionById[request.id] === "approve";
                                    const isDenying = requestActionById[request.id] === "deny";
                                    const isActing = Boolean(requestActionById[request.id]);

                                    return (
                                      <li key={request.id} className="profile-partner-request-item">
                                        <div>
                                          <p className="profile-partner-request-name">
                                            {request.learner?.username || "Unknown learner"}
                                          </p>
                                          <p className="profile-partner-request-meta">
                                            Status: {getAccessStatusLabel(request.status)}
                                          </p>
                                        </div>
                                        <div className="profile-partner-request-actions">
                                          <button
                                            type="button"
                                            className="profile-btn profile-btn-primary"
                                            disabled={isActing}
                                            onClick={() => handlePartnerRequestDecision(request.id, "approve")}
                                          >
                                            {isApproving ? "Approving..." : "Approve"}
                                          </button>
                                          <button
                                            type="button"
                                            className="profile-btn profile-btn-danger"
                                            disabled={isActing}
                                            onClick={() => handlePartnerRequestDecision(request.id, "deny")}
                                          >
                                            {isDenying ? "Denying..." : "Deny"}
                                          </button>
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>

                            <div className="profile-partner-dashboard-block">
                              <h3>Approved learner progress</h3>
                              {learnerProgressRows.length === 0 ? (
                                <p className="profile-courses-empty">No approved learners yet.</p>
                              ) : (
                                <div className="profile-partner-progress-table-wrap">
                                  <table className="profile-partner-progress-table">
                                    <thead>
                                      <tr>
                                        <th>Learner</th>
                                        <th>Progress</th>
                                        <th>Completed</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {learnerProgressRows.map((row) => (
                                        <tr key={row.learner_id}>
                                          <td>{row.learner?.username || "Unknown learner"}</td>
                                          <td>{row.progress?.progress_pct ?? 0}%</td>
                                          <td>
                                            {row.progress?.completed_items ?? 0} / {row.progress?.total_items ?? 0}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </section>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <h1 className="profile-section-title">Badges</h1>
                  <div className="profile-badges-section">
                    <div className="profile-badges-grid">
                      {BADGES.map((b) => {
                        const unlocked = unlockedBadges.has(b.key);

                        return (
                          <GlareHover
                            key={b.key}
                            glareColor={b.color}
                            glareOpacity={0.4}
                            glareAngle={-30}
                            glareSize={400}
                            transitionDuration={800}
                            playOnce={false}
                            borderRadius="0.45rem"
                          >
                            <div
                              className={`profile-badge-card ${unlocked ? "unlocked" : "locked"}`}
                              title={b.description}
                            >
                              <div className="profile-badge-img-wrapper">
                                <img
                                  src={b.img}
                                  alt={b.label}
                                  className="profile-badge-img"
                                />
                              </div>
                              {!unlocked && (
                                <img
                                  src={lockIcon}
                                  alt="Locked"
                                  className="profile-badge-lock-icon"
                                />
                              )}
                              <p className="profile-badge-label">{b.label}</p>
                              <p className="profile-badge-description">{b.description}</p>
                            </div>
                          </GlareHover>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Chart Settings Drawer */}
        {showChartSettingsDrawer && isOwner && (
          <div className="profile-drawer-overlay" onClick={closeChartSettingsDrawer}>
            <aside
              className="profile-drawer"
              onClick={(e) => e.stopPropagation()}
              aria-label="Chart Settings"
            >
              <div className="profile-drawer-header">
                <h2 className="profile-modal-title">Chart Settings</h2>
                <button
                  className="profile-modal-close"
                  onClick={closeChartSettingsDrawer}
                  aria-label="Close chart settings"
                >
                  ×
                </button>
              </div>

              <div className="profile-drawer-body">
                <form onSubmit={onSaveViz} style={{ display: 'grid', gap: 8 }}>
                  <ChartSettingsPreview options={vizForm || defaultVizOptions} />

                  <details className="profile-settings-group" open>
                    <summary className="profile-settings-summary">Theme</summary>
                    <div className="profile-settings-content">
                      <label className="profile-form-row">
                        <span>Background</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.layout?.background?.color, '#0b1020')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            layout: {
                              ...(p.layout || {}),
                              background: {
                                ...(p.layout?.background || {}),
                                color: e.target.value,
                              },
                            },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Text color</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.layout?.textColor, '#d1d4dc')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            layout: { ...(p.layout || {}), textColor: e.target.value },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Gridline (vertical)</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.grid?.vertLines?.color, '#252b36')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            grid: {
                              ...(p.grid || {}),
                              vertLines: { ...(p.grid?.vertLines || {}), color: e.target.value },
                            },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Gridline (horizontal)</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.grid?.horzLines?.color, '#252b36')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            grid: {
                              ...(p.grid || {}),
                              horzLines: { ...(p.grid?.horzLines || {}), color: e.target.value },
                            },
                          }))}
                        />
                      </label>
                    </div>
                  </details>

                  <details className="profile-settings-group" open>
                    <summary className="profile-settings-summary">Candles</summary>
                    <div className="profile-settings-content">
                      <label className="profile-form-row">
                        <span>Candle up</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.candlestick?.upColor, '#22c55e')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            candlestick: { ...(p.candlestick || {}), upColor: e.target.value },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Candle down</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.candlestick?.downColor, '#ef4444')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            candlestick: { ...(p.candlestick || {}), downColor: e.target.value },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Wick up</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.candlestick?.wickUpColor, '#22c55e')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            candlestick: { ...(p.candlestick || {}), wickUpColor: e.target.value },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Wick down</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.candlestick?.wickDownColor, '#ef4444')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            candlestick: { ...(p.candlestick || {}), wickDownColor: e.target.value },
                          }))}
                        />
                      </label>
                    </div>
                  </details>

                  <details className="profile-settings-group" open>
                    <summary className="profile-settings-summary">Crosshair</summary>
                    <div className="profile-settings-content">
                      <label className="profile-form-row">
                        <span>Crosshair mode</span>
                        <select
                          className="profile-input"
                          value={String(vizForm?.crosshair?.mode ?? 1)}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            crosshair: { ...(p.crosshair || {}), mode: Number(e.target.value) },
                          }))}
                        >
                          <option value="1">Magnet</option>
                          <option value="0">Normal</option>
                        </select>
                      </label>

                      <label className="profile-form-row">
                        <span>Crosshair vertical color</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.crosshair?.vertLine?.color, '#58b7ff')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            crosshair: {
                              ...(p.crosshair || {}),
                              vertLine: { ...(p.crosshair?.vertLine || {}), color: e.target.value },
                            },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Crosshair vertical width</span>
                        <input
                          type="number"
                          min="1"
                          max="6"
                          step="1"
                          className="profile-input"
                          value={vizForm?.crosshair?.vertLine?.width ?? 1}
                          onChange={(e) => {
                            const nextWidth = Number.parseInt(e.target.value, 10);
                            updateVizForm((p) => ({
                              ...p,
                              crosshair: {
                                ...(p.crosshair || {}),
                                vertLine: {
                                  ...(p.crosshair?.vertLine || {}),
                                  width: Number.isFinite(nextWidth) ? nextWidth : 1,
                                },
                              },
                            }));
                          }}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Crosshair vertical line style</span>
                        <select
                          className="profile-input"
                          value={String(vizForm?.crosshair?.vertLine?.style ?? 0)}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            crosshair: {
                              ...(p.crosshair || {}),
                              vertLine: { ...(p.crosshair?.vertLine || {}), style: Number(e.target.value) },
                            },
                          }))}
                        >
                          <option value="0">Solid</option>
                          <option value="1">Dotted</option>
                          <option value="2">Dashed</option>
                          <option value="3">Large dashed</option>
                          <option value="4">Sparse dotted</option>
                        </select>
                      </label>

                      <label className="profile-form-row">
                        <span>Crosshair horizontal color</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.crosshair?.horzLine?.color, '#58b7ff')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            crosshair: {
                              ...(p.crosshair || {}),
                              horzLine: { ...(p.crosshair?.horzLine || {}), color: e.target.value },
                            },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Crosshair horizontal width</span>
                        <input
                          type="number"
                          min="1"
                          max="6"
                          step="1"
                          className="profile-input"
                          value={vizForm?.crosshair?.horzLine?.width ?? 1}
                          onChange={(e) => {
                            const nextWidth = Number.parseInt(e.target.value, 10);
                            updateVizForm((p) => ({
                              ...p,
                              crosshair: {
                                ...(p.crosshair || {}),
                                horzLine: {
                                  ...(p.crosshair?.horzLine || {}),
                                  width: Number.isFinite(nextWidth) ? nextWidth : 1,
                                },
                              },
                            }));
                          }}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Crosshair horizontal line style</span>
                        <select
                          className="profile-input"
                          value={String(vizForm?.crosshair?.horzLine?.style ?? 0)}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            crosshair: {
                              ...(p.crosshair || {}),
                              horzLine: { ...(p.crosshair?.horzLine || {}), style: Number(e.target.value) },
                            },
                          }))}
                        >
                          <option value="0">Solid</option>
                          <option value="1">Dotted</option>
                          <option value="2">Dashed</option>
                          <option value="3">Large dashed</option>
                          <option value="4">Sparse dotted</option>
                        </select>
                      </label>
                    </div>
                  </details>

                  <details className="profile-settings-group" open>
                    <summary className="profile-settings-summary">Area</summary>
                    <div className="profile-settings-content">
                      <label className="profile-form-row">
                        <span>Area line color</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.area?.lineColor, '#4ade80')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            area: { ...(p.area || {}), lineColor: e.target.value },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Area top fill</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.area?.topColor, '#4ade80')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            area: { ...(p.area || {}), topColor: e.target.value },
                          }))}
                        />
                      </label>

                      <label className="profile-form-row">
                        <span>Area bottom fill</span>
                        <input
                          type="color"
                          value={safeColorInput(vizForm?.area?.bottomColor, '#11253b')}
                          onChange={(e) => updateVizForm((p) => ({
                            ...p,
                            area: { ...(p.area || {}), bottomColor: e.target.value },
                          }))}
                        />
                      </label>
                    </div>
                  </details>

                  <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                    <button className="profile-btn profile-btn-primary" type="submit" disabled={!isVizDirty}>Save</button>
                    <button type="button" className="profile-btn profile-btn-secondary" onClick={onResetViz}>Reset</button>
                  </div>
                </form>
              </div>
            </aside>
          </div>
        )}

        {/* Avatar Upload Modal */}
        {isOwner && showAvatarModal && (
          <div className="profile-modal-overlay" onClick={() => setShowAvatarModal(false)}>
            <div className="profile-modal" onClick={(e) => e.stopPropagation()}>
              <div className="profile-modal-header">
                <h3 className="profile-modal-title">Change Profile Picture</h3>
                <button
                  className="profile-modal-close"
                  onClick={() => setShowAvatarModal(false)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <div className="profile-modal-body">
                <div className="profile-modal-preview">
                  <img
                    src={profile?.avatar_url || defaultAvatar}
                    alt="Current avatar"
                    className="profile-avatar"
                  />
                </div>

                <form onSubmit={onUploadAvatar} className="profile-modal-form">
                  <label className="profile-upload-label">
                    <span>Choose a new image</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={onAvatarFileChange}
                      disabled={uploadingAvatar}
                      className="profile-upload-input"
                    />
                  </label>

                  {avatarFile && (
                    <div className="profile-modal-file-info">
                      Selected: {avatarFile.name}
                    </div>
                  )}

                  <div className="profile-modal-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAvatarModal(false);
                        setAvatarFile(null);
                      }}
                      className="profile-btn profile-btn-secondary"
                      disabled={uploadingAvatar}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!avatarFile || uploadingAvatar}
                      className="profile-btn profile-btn-primary"
                    >
                      {uploadingAvatar ? "Uploading…" : "Upload"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Username Edit Modal */}
        {isOwner && showUsernameModal && (
          <div className="profile-modal-overlay" onClick={() => setShowUsernameModal(false)}>
            <div className="profile-modal" onClick={(e) => e.stopPropagation()}>
              <div className="profile-modal-header">
                <h3 className="profile-modal-title">Change Username</h3>
                <button
                  className="profile-modal-close"
                  onClick={() => setShowUsernameModal(false)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <div className="profile-modal-body">
                <form onSubmit={onSave} className="profile-modal-form">
                  <label className="profile-form-label">
                    <span>Username</span>
                    <div className="profile-username-input-wrapper">
                      <input
                        value={tempUsername}
                        onChange={(e) => setTempUsername(e.target.value)}
                        placeholder="Enter username (optional)"
                        className="profile-input"
                        maxLength={20}
                        autoFocus
                      />
                      {tempUsername.length > 0 && (
                        <div className="profile-char-counter">
                          {tempUsername.length}/20
                        </div>
                      )}
                    </div>
                  </label>

                  <div className="profile-modal-info-text">
                    Username must be 3-20 characters or leave empty to reset.
                  </div>

                  {usernameError && (
                    <div className="profile-modal-error">
                      {usernameError}
                    </div>
                  )}

                  <div className="profile-modal-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUsernameModal(false);
                        setTempUsername("");
                      }}
                      className="profile-btn profile-btn-secondary"
                      disabled={loadingProfile}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loadingProfile}
                      className="profile-btn profile-btn-primary"
                    >
                      {loadingProfile ? "Saving…" : "Save"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Reset Balance Confirmation Modal */}
        {isOwner && showResetModal && (
          <div className="profile-modal-overlay" onClick={() => !resettingBalance && setShowResetModal(false)}>
            <div className="profile-modal profile-modal-confirm" onClick={(e) => e.stopPropagation()}>
              <div className="profile-modal-header">
                <h3 className="profile-modal-title">⚠️ Reset Balance</h3>
                <button
                  className="profile-modal-close"
                  onClick={() => setShowResetModal(false)}
                  aria-label="Close"
                  disabled={resettingBalance}
                >
                  ×
                </button>
              </div>

              <div className="profile-modal-body">
                <div className="profile-modal-warning">
                  <p className="profile-modal-warning-text">
                    This action will permanently:
                  </p>
                  <ul className="profile-modal-warning-list">
                    <li>Reset your cash balance to <strong>$100,000</strong></li>
                    <li>Sell all your current stock holdings</li>
                    <li>Clear your entire portfolio</li>
                  </ul>
                  <p className="profile-modal-warning-footer">
                    This cannot be undone. Are you sure you want to continue?
                  </p>
                </div>

                <div className="profile-modal-actions">
                  <button
                    type="button"
                    onClick={() => setShowResetModal(false)}
                    className="profile-btn profile-btn-secondary"
                    disabled={resettingBalance}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onResetBalance}
                    disabled={resettingBalance}
                    className="profile-btn profile-btn-danger"
                  >
                    {resettingBalance ? "Resetting…" : "Yes, Reset Balance"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reset Learning Confirmation Modal */}
        {isOwner && !isPartnerProfile && showResetLearningModal && (
          <div className="profile-modal-overlay" onClick={() => !resettingLearning && setShowResetLearningModal(false)}>
            <div className="profile-modal profile-modal-confirm" onClick={(e) => e.stopPropagation()}>
              <div className="profile-modal-header">
                <h3 className="profile-modal-title">⚠️ Reset Learning Progress</h3>
                <button
                  className="profile-modal-close"
                  onClick={() => setShowResetLearningModal(false)}
                  aria-label="Close"
                  disabled={resettingLearning}
                >
                  ×
                </button>
              </div>

              <div className="profile-modal-body">
                <div className="profile-modal-warning">
                  <p className="profile-modal-warning-text">
                    This action will permanently:
                  </p>
                  <ul className="profile-modal-warning-list">
                    <li>Reset all course progress to <strong>0%</strong></li>
                    <li>Remove all lesson completion records</li>
                    <li>Remove all earned badges (except Start badge)</li>
                  </ul>
                  <p className="profile-modal-warning-footer">
                    This cannot be undone. Are you sure you want to continue?
                  </p>
                </div>

                <div className="profile-modal-actions">
                  <button
                    type="button"
                    onClick={() => setShowResetLearningModal(false)}
                    className="profile-btn profile-btn-secondary"
                    disabled={resettingLearning}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onResetLearning}
                    disabled={resettingLearning}
                    className="profile-btn profile-btn-danger"
                  >
                    {resettingLearning ? "Resetting…" : "Yes, Reset Learning"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}