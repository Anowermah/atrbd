const SAFE_USERNAME_REGEX = /^[A-Za-z0-9._-]+$/;

/**
 * Resolve a guaranteed clickable public profile URL for any active user or creator.
 * Uses canonical /@{username} when ASCII-safe, otherwise falls back to /u/{id}.
 */
export function profileHref(user?: { id?: number | null; username?: string | null } | null): string | null {
    if (!user) return null;
    const clean = String(user.username || '').trim().replace(/^@+/, '');
    if (clean && SAFE_USERNAME_REGEX.test(clean)) {
        return `/@${clean}`;
    }
    if (typeof user.id === 'number' && user.id > 0) {
        return `/u/${user.id}`;
    }
    return null;
}
