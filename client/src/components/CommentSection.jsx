import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { BADGES } from '../auth/badges';
import Skeleton from './common/Skeleton';
import './CommentSection.css';

import defaultAvatar from '../assets/react.svg';

const MAX_THREAD_INDENT_LEVEL = 4;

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

function buildCommentTree(flatComments) {
  const nodeMap = new Map(
    flatComments.map((comment) => [comment.id, { ...comment, children: [] }])
  );
  const roots = [];

  for (const comment of flatComments) {
    const node = nodeMap.get(comment.id);
    const parentId = comment.parent_id;

    if (parentId == null || parentId === comment.id) {
      roots.push(node);
      continue;
    }

    const parentNode = nodeMap.get(parentId);
    if (!parentNode) {
      // If the parent is missing, keep the comment visible instead of dropping it.
      roots.push(node);
      continue;
    }

    parentNode.children.push(node);
  }

  return roots;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function CommentThread({ comment, depth = 0 }) {
  const badge = getHighestBadge(comment.profile?.badges);
  const avatar = comment.profile?.avatar_url || defaultAvatar;
  const indentationLevel = Math.min(depth, MAX_THREAD_INDENT_LEVEL);
  const threadClassName = depth > 0 ? 'comment-thread comment-thread-nested' : 'comment-thread';

  return (
    <article
      className={threadClassName}
      style={{ '--comment-thread-offset': `${indentationLevel * 24}px` }}
    >
      <div className={`comment-card${depth > 0 ? ' comment-card-reply' : ''}`}>
        <div className="comment-card-header">
          <div className="comment-card-user">
            <img
              className="comment-card-avatar"
              src={avatar}
              alt={`${comment.username} avatar`}
            />
            <span className="comment-card-username">{comment.username}</span>
            {badge && (
              <img
                className="comment-card-badge"
                src={badge.img}
                alt={badge.label}
                title={`${badge.label} badge`}
              />
            )}
          </div>
          <span className="comment-card-date">{formatDate(comment.created_at)}</span>
        </div>
        <p className="comment-card-text">{comment.comment}</p>
      </div>

      {comment.children.length > 0 && (
        <div className="comment-thread-children">
          {comment.children.map((child) => (
            <CommentThread key={child.id} comment={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </article>
  );
}

export default function CommentSection({ lessonId }) {
  const { isLoggedIn, session } = useAuth();
  // Lesson-scoped comments rely on this identifier from route context.
  const normalizedLessonId = typeof lessonId === 'string' ? lessonId.trim() : '';

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const loadingRows = Array.from({ length: 3 }, (_, index) => index);
  const commentTree = useMemo(() => buildCommentTree(comments), [comments]);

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
    if (!session?.access_token) {
      setError('You must be logged in to comment.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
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

      // Clear text field after successful submit.
      setComment('');
      await fetchComments();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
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
        <div className="comment-list comment-list-loading" role="status" aria-live="polite">
          <span className="comment-loading-sr-only">Loading comments...</span>
          {loadingRows.map((rowIndex) => (
            <div key={`comment-skeleton-${rowIndex}`} className="comment-card comment-card-skeleton" aria-hidden="true">
              <div className="comment-card-header">
                <div className="comment-card-user">
                  <Skeleton className="comment-skeleton-avatar" height={32} width={32} rounded="999px" />
                  <Skeleton className="comment-skeleton-username" height={14} width="6.8rem" />
                </div>
                <Skeleton className="comment-skeleton-date" height={12} width="5.5rem" />
              </div>
              <Skeleton className="comment-skeleton-line" height={12} width="95%" />
              <Skeleton className="comment-skeleton-line" height={12} width="88%" />
              <Skeleton className="comment-skeleton-line" height={12} width="56%" />
            </div>
          ))}
        </div>
      ) : comments.length === 0 ? (
        <p className="comment-empty">No comments yet. Be the first!</p>
      ) : (
        <div className="comment-list">
          {commentTree.map((commentNode) => (
            <CommentThread key={commentNode.id} comment={commentNode} />
          ))}
        </div>
      )}
    </div>
  );
}
