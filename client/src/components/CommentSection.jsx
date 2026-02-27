import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { BADGES } from '../auth/badges';
import './CommentSection.css';

import defaultAvatar from '../assets/react.svg';

// Get the badge image for the user's highest badge
function getHighestBadge(badgeKeys) {
  if (!badgeKeys || badgeKeys.length === 0) return null;
  // BADGES is ordered lowest to highest, so find the last match
  for (let i = BADGES.length - 1; i >= 0; i--) {
    if (badgeKeys.includes(BADGES[i].key)) {
      return BADGES[i];
    }
  }
  return null;
}

export default function CommentSection({ lessonId }) {
    const { isLoggedIn, user, session } = useAuth();
  // Lesson-scoped comments rely on this identifier from route context.
  const normalizedLessonId = typeof lessonId === 'string' ? lessonId.trim() : '';

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Fetch comments for the active lesson
  const fetchComments = useCallback(async () => {
    if (!normalizedLessonId) {
      // Missing context should not trigger API calls.
      setComments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/comments?lessonId=${encodeURIComponent(normalizedLessonId)}`);
      if (!res.ok) throw new Error('Failed to load comments');
      const data = await res.json();
      setComments(data);
    } catch (err) {
      console.error('Error fetching comments:', err);
    } finally {
      setLoading(false);
    }
  }, [normalizedLessonId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  // Submit a new comment
  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!comment.trim()) {
      setError('Comment is required.');
      return;
    }
    if (!normalizedLessonId) {
      setError('Lesson context is required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          comment: comment.trim(),
          // Required by backend + DB schema to isolate lesson threads.
          lessonId: normalizedLessonId,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to post comment');
      }

      // Keep user context but clear text field after successful submit.
      setComment('');
      await fetchComments();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="comment-section">
      <h2>Comments</h2>

      {/* Comment form -- only shown to logged-in users */}
      {isLoggedIn ? (
        <form className="comment-form" onSubmit={onSubmit}>
          <textarea
            placeholder="Write a comment..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <button type="submit" disabled={submitting}>
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
          {error && <div className="comment-form-error">{error}</div>}
        </form>
      ) : (
        <p className="comment-login-prompt">
          Log in to leave a comment.
        </p>
      )}

      {/* Comment list */}
      {loading ? (
        <p>Loading comments...</p>
      ) : comments.length === 0 ? (
        <p className="comment-empty">No comments yet. Be the first!</p>
      ) : (
        <div className="comment-list">
          {comments.map((c) => {
            const badge = getHighestBadge(c.profile?.badges);
            const avatar = c.profile?.avatar_url || defaultAvatar;

            return (
              <div key={c.id} className="comment-card">
                <div className="comment-card-header">
                  <div className="comment-card-user">
                    <img
                      className="comment-card-avatar"
                      src={avatar}
                      alt={`${c.username} avatar`}
                    />
                    <span className="comment-card-username">{c.username}</span>
                    {badge && (
                      <img
                        className="comment-card-badge"
                        src={badge.img}
                        alt={badge.label}
                        title={`${badge.label} badge`}
                      />
                    )}
                  </div>
                  <span className="comment-card-date">{formatDate(c.created_at)}</span>
                </div>
                <p className="comment-card-text">{c.comment}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
