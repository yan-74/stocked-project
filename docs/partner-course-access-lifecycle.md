# Partner Course Access Lifecycle

## Purpose

Define the single source of truth for partner-course learner access so backend and frontend enforce the same behavior.

## Statuses

- `requested`: learner asked to join a partner course; waiting for partner decision.
- `approved`: partner granted access.
- `denied`: partner rejected request.
- `revoked`: partner removed access after prior approval.

## Allowed transitions

- `requested -> approved`
- `requested -> denied`
- `denied -> requested` (learner can re-request)
- `approved -> revoked`
- `revoked -> requested` (learner can re-request)

No other transition is valid.

## Ownership rules

- Learner creates the initial request in `requested` state.
- Partner (course owner) is the only actor who can move `requested` to `approved` or `denied`.
- Partner (course owner) is the only actor who can move `approved` to `revoked`.
- Learner can re-request by moving `denied` or `revoked` to `requested` (through API flow).

## Data model

Table: `course_access_requests`

- `course_id`: target course.
- `learner_id`: requesting learner.
- `partner_id`: owner of the course.
- `status`: one of `requested|approved|denied|revoked`.
- `requested_at`: first request timestamp.
- `reviewed_at`, `reviewed_by`, `decision_note`: partner decision metadata.

Uniqueness: one active row per `(course_id, learner_id)`.

## Course content gate

For partner-created community courses (`courses.source = 'community'`):

- Regular users without `approved` status can only access preview endpoints.
- Full lesson content + progress write endpoints require `approved` status.

## Relationship with progress tables

- `users_courses` and `users_exercises` remain progress tracking tables.
- `course_access_requests` is authorization state.
- On approval, API should upsert `users_courses(user_id, course_id)` if missing.
- On revoke, API should block further lesson/progress actions while preserving historical progress rows.

## API contract (to implement next)

- `POST /api/course-access/:courseId/request` -> create/update to `requested`
- `GET /api/course-access/my-requests` -> learner request statuses
- `GET /api/course-access/partner/courses/:courseId/requests` -> partner request queue
- `POST /api/course-access/:requestId/approve` -> set `approved`
- `POST /api/course-access/:requestId/deny` -> set `denied`
- `POST /api/course-access/:requestId/revoke` -> set `revoked`
