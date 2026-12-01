import Event from "../models/Event.js";

/**
 * Record a business event for the owner console. Fire-and-forget: it never throws
 * and never slows the request down.
 *
 * Event types in use (keep this list in sync with BACKEND_RULES.md):
 *   signup, login, collection_created, collection_deleted, set_created,
 *   session_completed, collection_completed, role_changed, user_disabled, user_enabled
 */
export function track(type, userId = null, meta = {}) {
  Event.create({ type, user: userId, meta }).catch((err) =>
    console.error("track failed:", err.message),
  );
}
