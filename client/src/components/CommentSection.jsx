import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { BADGES } from '../auth/badges';
import Skeleton from './common/Skeleton';
import './CommentSection.css';

import defaultAvatar from '../assets/react.svg';

const COMMENT_MAX_LENGTH = 500;
const MAX_THREAD_INDENT_LEVEL = 4;
const MAX_VISIBLE_THREAD_DEPTH = 1;

function SendIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="comment-button-icon">
      <path
        d="M3 9.25 16.75 3.5 12.6 16.5 9.3 11.7 3 9.25Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.15 11.35 16.75 3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ReplyIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="comment-button-icon">
      <path
        d="M8 6 3.5 10 8 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 10h6.5c3.2 0 5.5 1.1 6.5 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="comment-button-icon">
      <path
        d="m5 5 10 10M15 5 5 15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="comment-button-icon">
      <path
        d="m5.5 8 4.5 4.5L14.5 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronUpIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="comment-button-icon">
      <path
        d="m5.5 12 4.5-4.5 4.5 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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

function countNestedComments(comments) {
  return comments.reduce((total, comment) => {
    return total + 1 + countNestedComments(comment.children);
  }, 0);
}

function CommentThread({
  comment,
  depth = 0,
  isLoggedIn,
  replyingTo,
  replyText,
  replySubmitting,
  replyError,
  onReplyToggle,
  onReplyChange,
  onReplySubmit,
  onReplyCancel,
}) {
  const [areRepliesExpanded, setAreRepliesExpanded] = useState(false);
  const badge = getHighestBadge(comment.profile?.badges);
  const avatar = comment.profile?.avatar_url || defaultAvatar;
  const indentationLevel = Math.min(depth, MAX_THREAD_INDENT_LEVEL);
  const threadClassName = depth > 0 ? 'comment-thread comment-thread-nested' : 'comment-thread';
  const isReplyFormOpen = replyingTo === comment.id;
  const shouldCollapseChildren = comment.children.length > 0 && depth >= MAX_VISIBLE_THREAD_DEPTH;
  const hiddenReplyCount = shouldCollapseChildren ? countNestedComments(comment.children) : 0;
  const replyCharactersRemaining = COMMENT_MAX_LENGTH - replyText.length;
  const profileId = comment.profile?.id || comment.user_id || null;
  const hasProfileLink = typeof profileId === 'string' && profileId.trim().length > 0;
  const profileHref = hasProfileLink ? `/profile/${encodeURIComponent(profileId.trim())}` : null;

  return (
    <article
      className={threadClassName}
      style={{ '--comment-thread-offset': `${indentationLevel * 24}px` }}
    >
      <div className={`comment-card${depth > 0 ? ' comment-card-reply' : ''}`}>
        <div className="comment-card-header">
          <div className="comment-card-user">
            {hasProfileLink ? (
              <Link
                to={profileHref}
                className="comment-card-profile-link"
                aria-label={`View ${comment.username} profile`}
              >
                <img
                  className="comment-card-avatar"
                  src={avatar}
                  alt={`${comment.username} avatar`}
                />
                <span className="comment-card-username">{comment.username}</span>
              </Link>
            ) : (
              <>
                <img
                  className="comment-card-avatar"
                  src={avatar}
                  alt={`${comment.username} avatar`}
                />
                <span className="comment-card-username">{comment.username}</span>
              </>
            )}
            {badge && (
              <span className="comment-card-badge-chip" title={`${badge.label} badge`}>
                <img
                  className="comment-card-badge"
                  src={badge.img}
                  alt={badge.label}
                />
                <span className="comment-card-badge-label">{badge.label}</span>
              </span>
            )}
          </div>
          <span className="comment-card-date">{formatDate(comment.created_at)}</span>
        </div>
        <p className="comment-card-text">{comment.comment}</p>

        {isLoggedIn && (
          <div className="comment-card-actions">
            <button
              type="button"
              className="comment-reply-button"
              onClick={() => onReplyToggle(comment.id)}
            >
              {isReplyFormOpen ? <CloseIcon /> : <ReplyIcon />}
              <span>{isReplyFormOpen ? 'Close' : 'Reply'}</span>
            </button>
          </div>
        )}
      </div>

      {isReplyFormOpen && (
        <form className="comment-form comment-form-inline" onSubmit={(event) => onReplySubmit(event, comment.id)}>
          <textarea
            placeholder={`Reply to ${comment.username}...`}
            value={replyText}
            maxLength={COMMENT_MAX_LENGTH}
            onChange={(event) => onReplyChange(event.target.value)}
          />
          <div className="comment-form-meta">
            <span className={`comment-character-count${replyCharactersRemaining <= 50 ? ' comment-character-count-warning' : ''}`}>
              {replyText.length}/{COMMENT_MAX_LENGTH}
            </span>
          </div>
          <div className="comment-form-actions">
            <button type="submit" disabled={replySubmitting}>
              <SendIcon />
              <span>{replySubmitting ? 'Posting...' : 'Post Reply'}</span>
            </button>
            <button
              type="button"
              className="comment-form-cancel"
              onClick={onReplyCancel}
              disabled={replySubmitting}
            >
              <CloseIcon />
              <span>Cancel</span>
            </button>
          </div>
          {replyError && <div className="comment-form-error">{replyError}</div>}
        </form>
      )}

      {shouldCollapseChildren && !areRepliesExpanded ? (
        <button
          type="button"
          className="comment-thread-toggle"
          onClick={() => setAreRepliesExpanded(true)}
        >
          <ChevronDownIcon />
          <span>Show {hiddenReplyCount} more {hiddenReplyCount === 1 ? 'reply' : 'replies'}</span>
        </button>
      ) : comment.children.length > 0 && (
        <div className="comment-thread-children">
          {shouldCollapseChildren && (
            <button
              type="button"
              className="comment-thread-toggle comment-thread-toggle-expanded"
              onClick={() => setAreRepliesExpanded(false)}
            >
              <ChevronUpIcon />
              <span>Hide replies</span>
            </button>
          )}
          {comment.children.map((child) => (
            <CommentThread
              key={child.id}
              comment={child}
              depth={depth + 1}
              isLoggedIn={isLoggedIn}
              replyingTo={replyingTo}
              replyText={replyText}
              replySubmitting={replySubmitting}
              replyError={replyError}
              onReplyToggle={onReplyToggle}
              onReplyChange={onReplyChange}
              onReplySubmit={onReplySubmit}
              onReplyCancel={onReplyCancel}
            />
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
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState('');
  const loadingRows = Array.from({ length: 3 }, (_, index) => index);
  const commentTree = useMemo(() => buildCommentTree(comments), [comments]);
  const topLevelCharactersRemaining = COMMENT_MAX_LENGTH - comment.length;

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

  const submitComment = useCallback(async ({ commentText, parentId = null }) => {
    const trimmedComment = commentText.trim();

    if (!normalizedLessonId) {
      throw new Error('Lesson context is required.');
    }
    if (!session?.access_token) {
      throw new Error('You must be logged in to comment.');
    }
    if (!trimmedComment) {
      throw new Error(parentId != null ? 'Reply is required.' : 'Comment is required.');
    }
    if (trimmedComment.length > COMMENT_MAX_LENGTH) {
      throw new Error(`Comments must be ${COMMENT_MAX_LENGTH} characters or fewer.`);
    }

    const body = {
      comment: trimmedComment,
      // Required by backend + DB schema to isolate lesson threads.
      lessonId: normalizedLessonId,
    };
    if (parentId != null) {
      body.parent_id = parentId;
    }

    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Failed to post comment');
    }
  }, [normalizedLessonId, session?.access_token]);

  // Submit a new top-level comment
  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!comment.trim()) {
      setError('Comment is required.');
      return;
    }

    setSubmitting(true);
    try {
      await submitComment({ commentText: comment });
      setComment('');
      await fetchComments();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplyToggle = (commentId) => {
    setReplyError('');
    setReplyText('');
    setReplyingTo((currentReplyTarget) => (currentReplyTarget === commentId ? null : commentId));
  };

  const handleReplyCancel = () => {
    setReplyingTo(null);
    setReplyText('');
    setReplyError('');
  };

  const handleReplySubmit = async (event, parentId) => {
    event.preventDefault();
    setReplyError('');

    if (!replyText.trim()) {
      setReplyError('Reply is required.');
      return;
    }

    setReplySubmitting(true);
    try {
      await submitComment({ commentText: replyText, parentId });
      setReplyText('');
      setReplyingTo(null);
      await fetchComments();
    } catch (err) {
      setReplyError(err.message);
    } finally {
      setReplySubmitting(false);
    }
  };

  return (
    <div className="comment-section">
      <div className="comment-section-header">
        <div>
          <p className="comment-section-eyebrow">Community Discussion</p>
          <h2>Comments</h2>
        </div>
        <p className="comment-section-subtitle">
          Ask questions, share takeaways, and reply to other learners in the thread below.
        </p>
      </div>

      {/* Comment form -- only shown to logged-in users */}
      {isLoggedIn ? (
        <div className="comment-composer">
          <form className="comment-form" onSubmit={onSubmit}>
            <textarea
              placeholder="Write a comment..."
              value={comment}
              maxLength={COMMENT_MAX_LENGTH}
              onChange={(e) => setComment(e.target.value)}
            />
            <div className="comment-form-footer">
              <div className="comment-form-meta">
                <span className={`comment-character-count${topLevelCharactersRemaining <= 50 ? ' comment-character-count-warning' : ''}`}>
                  {comment.length}/{COMMENT_MAX_LENGTH}
                </span>
              </div>
              <button type="submit" disabled={submitting}>
                <SendIcon />
                <span>{submitting ? 'Posting...' : 'Post Comment'}</span>
              </button>
            </div>
            {error && <div className="comment-form-error">{error}</div>}
          </form>
        </div>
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
            <CommentThread
              key={commentNode.id}
              comment={commentNode}
              isLoggedIn={isLoggedIn}
              replyingTo={replyingTo}
              replyText={replyText}
              replySubmitting={replySubmitting}
              replyError={replyError}
              onReplyToggle={handleReplyToggle}
              onReplyChange={setReplyText}
              onReplySubmit={handleReplySubmit}
              onReplyCancel={handleReplyCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
