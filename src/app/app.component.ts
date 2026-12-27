import {
  Component,
  Injector,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { OidcSecurityService } from 'angular-auth-oidc-client';

/**
 * The app shell — and it is deliberately almost nothing.
 *
 * THIS IS A SCAFFOLD, NOT A PRODUCT. It renders the brand, one Sign in / Sign out
 * control and `<router-outlet/>`. There is no navigation, no demo screen, and no token
 * dump: the shape of every screen this app ships comes from the DESIGN ARTEFACT its Plan
 * cites, and the product's shell is that design's shell, not this one's. If a screen is
 * in the design, it replaces the landing route and the placeholder below it.
 *
 * `data-testid="authenticated-page"` is put on the shell WHILE a session is active — it is
 * the marker the shared end2end-ui helpers (`support/auth.ts`) wait for. It is a state
 * attribute, not a screen: a spec can prove the OIDC round-trip completed without this
 * template shipping an "authenticated" page.
 *
 * SSR / prerender safety:
 *   - `OidcSecurityService` is NOT provided in the server config (see
 *     `app.config.server.ts` — auth is browser-only), so it is never injected at
 *     field-init time. It is resolved lazily inside `ngOnInit` via the parent
 *     `Injector`, guarded by `isPlatformBrowser(...)`.
 *   - `isAuthenticated()` stays `false` on the server, so the prerendered HTML carries
 *     the anonymous shell (brand + Sign in) — which is the correct crawler-visible view.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <main class="shell" [attr.data-testid]="isAuthenticated() ? 'authenticated-page' : null">
      <header>
        <span class="brand">{{ title }}</span>
        @if (isAuthenticated()) {
          <button
            type="button"
            class="link-button"
            data-testid="sign-out-button"
            (click)="logout()"
          >
            Sign out
          </button>
        } @else {
          <button
            type="button"
            class="link-button"
            data-testid="sign-in-button"
            (click)="login()"
          >
            Sign in
          </button>
        }
      </header>
      <router-outlet />
    </main>
  `,
  styles: [`
    .shell { padding: 0 1rem 2rem; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.75rem 0; }
    .brand { font-weight: 600; }
    /* 48px minimum touch target: every leartech front end ships as a phone app. */
    .link-button {
      min-height: 48px;
      padding: 0 1rem;
      color: #06c;
      background: none;
      border: 1px solid #06c;
      border-radius: 4px;
      font: inherit;
      cursor: pointer;
    }
    .link-button:hover { text-decoration: underline; }
  `],
})
export class AppComponent implements OnInit {
  private readonly injector = inject(Injector);
  private readonly platformId = inject(PLATFORM_ID);
  private oidc: OidcSecurityService | null = null;
  title = 'leartech-angular-service-template';

  isAuthenticated = signal(false);

  ngOnInit(): void {
    // SSR-safety: skip OIDC on the server. `OidcSecurityService` is NOT in the server DI
    // graph (auth is browser-only per `app.config.server.ts`), so resolve it lazily via
    // the parent `Injector` — only in the browser.
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.oidc = this.injector.get(OidcSecurityService);
    this.oidc.isAuthenticated$.subscribe(({ isAuthenticated }) => {
      this.isAuthenticated.set(isAuthenticated);
    });
  }

  login(): void {
    this.oidc?.authorize();
  }

  logout(): void {
    this.oidc?.logoff().subscribe();
  }
}
