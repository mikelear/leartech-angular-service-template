import { NavItem } from '@mikelear/leartech-ui';

/**
 * The navigation manifest — the single declaration of what this app's
 * shell shows. `<lt-shell>` renders it three ways off this one list
 * (bottom tab bar <840px, collapsed rail >=840px, expanded rail >=1200px).
 *
 * Adding a feature is: an entry here + a matching lazy route in
 * app.routes.ts. That's it — one file each, one repo.
 *
 * Gating, all optional and all AND-ed:
 *   permission — token ext.Permissions contains it
 *   flag       — api.conf.json featureFlags[flag] is true
 *   enabled    — () => boolean, for anything bespoke
 *
 * See hub/shared-rules/frontend-standard.md § Step 2.
 */
export const NAV: NavItem[] = [
  { group: 'Diagnostics' },
  { route: 'fleet-status', label: 'Fleet status', icon: 'activity' },
  { route: 'token-claims', label: 'Token claims', icon: 'key' },

  // The admin portal. Renders only for platform admins, and links OUT to
  // the central leartech-auth-admin-ui deployment rather than embedding
  // admin screens here — SSO makes the hop seamless, and one admin surface
  // beats N copies of it.
  //
  // 'adminPortal' is a KEY into api.conf.json's externalLinks, never a URL.
  // The same bundle ships to preview, staging and prod; only the value moves.
  { extern: 'adminPortal', label: 'Admin', icon: 'shield', permission: 'PlatformAdmin' },
];
