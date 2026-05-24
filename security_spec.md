# Security Specification for Jobhikarwalo Portal

This security specification details the access control constraints and data validation logic enforced on the Firestore database of **Jobhikarwalo**. These rules prevent identity hijacking, resource poisoning, state shortcuts, and privilege escalation vulnerabilities.

## 1. Data Invariants

- **A Job Posting (`/jobs/{jobId}`)** can only be created by an authenticated and verified user. The `postedBy` field must match the creator's UID. The status is initialized to `"open"`.
- **An Application (`/jobs/{jobId}/applications/{applicationId}`)** can only be submitted by an authenticated, verified worker.
- **A Client cannot apply to their own job.** The poster's UID and worker's UID must be distinct.
- **Writers cannot edit immutable history.** Field `createdAt` is set strictly via `request.time` and cannot be mutated by updates.
- **Once a state is closed, it cannot be reverted.** Job statuses transitions are forward-only (`open` -> `assigned` -> `completed`).

---

## 2. The "Dirty Dozen" Poison Payloads

Here are twelve vectors of attack designed to break the security constraints, and how the rules block them:

1. **The Ghost Creator Attempt:**
   - *Attack*: Creating a job posting with `postedBy` set to a victim's UID.
   - *Result*: Rejected. The rule checks `incoming().postedBy == request.auth.uid`.

2. **The Shadow Field Injection:**
   - *Attack*: Adding unapproved properties (e.g. `isAdmin: true` or `vipBadge: true`) inside a job document map.
   - *Result*: Rejected. Enforced by `data.keys().size() == 9 && data.keys().hasAll([...])`.

3. **Status Hijacking (State Shortcut):**
   - *Attack*: Forging a job creation payload with status preset to `"completed"` or `"assigned"`.
   - *Result*: Rejected. Creation requires custom status constraints or schema validation on update.

4. **Self-Service Application:**
   - *Attack*: An employer applying to their own job posting in order to manipulate bid history or fees.
   - *Result*: Rejected. Handled by verifying `get(/jobs/{jobId}).data.postedBy != request.auth.uid`.

5. **Resource Exhaustion (Denial-of-Wallet IDs):**
   - *Attack*: Creating a document with a 10MB string as the ID to bloat index sizes.
   - *Result*: Rejected. Enforced by `isValidId(jobId)` which checks `.size() <= 128` and regex matching.

6. **Malicious Budget Inflation:**
   - *Attack*: Injecting a budget value of `-100` or `100,000,000` to break UI integer renderings.
   - *Result*: Rejected. Enforced by `data.budget is int && data.budget >= 0 && data.budget <= 500000`.

7. **The Retroactive Timestamp Alteration:**
   - *Attack*: Forging `createdAt` with a timestamp from 2 weeks ago to bypass chronological sort order.
   - *Result*: Rejected. Validation requires `incoming().createdAt == request.time`.

8. **Unverified Bid Spoofing:**
   - *Attack*: Submitting an application without an active verification flag (`email_verified == false`).
   - *Result*: Rejected. Requires `isUserVerified()`.

9. **Bid Interception Read:**
   - *Attack*: A third-party competitor listing bids from `/jobs/{jobId}/applications` to copy proposals or undercut pricing.
   - *Result*: Rejected. Read allows access only to the worker who submitted it, or the employer who posted the job.

10. **The Impersonator Status Swap:**
    - *Attack*: A random customer changing a bid's status to `"accepted"`.
    - *Result*: Rejected. Only the parent Job owner may modify application status (`get(/jobs/{jobId}).data.postedBy == request.auth.uid`).

11. **Withdrawal of Settled Bids:**
    - *Attack*: A worker deleting an application that is already `"accepted"` or `"rejected"`.
    - *Result*: Rejected. Workers can only delete if `existing().status == 'pending'`.

12. **The Complete Wipe Attack:**
    - *Attack*: Attempting write operations on arbitrary, unregistered collections.
    - *Result*: Rejected. Defended by the top-level default-deny global matching rule.
