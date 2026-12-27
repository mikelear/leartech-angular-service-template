import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of } from 'rxjs';
import { AppComponent } from './app.component';

/**
 * The app shell is a SCAFFOLD and these tests are what keeps it one.
 *
 * What it must do: show the brand, one Sign in / Sign out control, the router outlet, and — while
 * a session is active — the `authenticated-page` marker the shared end2end-ui helpers wait for.
 *
 * What it must NOT do: ship a product. No navigation, no demo screens, no token dump. Those are
 * the design artefact's business: a screen this template invented is a screen every design-driven
 * service has to argue with (and, measured on a real Plan, the one whose tests win).
 *
 * OidcSecurityService is resolved LAZILY via `Injector.get(...)` in `ngOnInit` (only in the
 * browser) so the server bundle (which does NOT provide OidcSecurityService — see
 * `app.config.server.ts`) doesn't crash. In Karma the platform IS browser, so the injector lookup
 * hits the stub below exactly like a real bootstrap.
 */
describe('AppComponent', () => {
  function oidcStub(authenticated: boolean): Partial<OidcSecurityService> {
    return {
      isAuthenticated$: of({ isAuthenticated: authenticated, allConfigsAuthenticated: [] }) as never,
      getAccessToken: () => of('') as never,
      authorize: () => undefined,
      logoff: () => of(null) as never,
    };
  }

  async function render(authenticated: boolean): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: OidcSecurityService, useValue: oidcStub(authenticated) },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the brand in the header', async () => {
    const root = await render(false);
    expect(root.querySelector('header .brand')?.textContent).toContain(
      'leartech-angular-service-template',
    );
  });

  it('renders a router outlet and no navigation of its own', async () => {
    const root = await render(false);
    expect(root.querySelector('router-outlet')).not.toBeNull();
    expect(root.querySelectorAll('nav a').length).toBe(0);
  });

  it('ships no token dump and no demo screens', async () => {
    const root = await render(true);
    expect(root.querySelector('[data-testid="token-payload"]')).toBeNull();
    expect(root.querySelector('[data-testid="authenticated-card"]')).toBeNull();
  });

  it('shows Sign in and no signed-in marker when unauthenticated', async () => {
    const root = await render(false);
    expect(root.querySelector('[data-testid="sign-in-button"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="sign-out-button"]')).toBeNull();
    expect(root.querySelector('[data-testid="authenticated-page"]')).toBeNull();
  });

  it('shows Sign out and the signed-in marker when a session is active', async () => {
    const root = await render(true);
    expect(root.querySelector('[data-testid="sign-out-button"]')).not.toBeNull();
    expect(root.querySelector('[data-testid="sign-in-button"]')).toBeNull();
    expect(root.querySelector('[data-testid="authenticated-page"]')).not.toBeNull();
  });
});
