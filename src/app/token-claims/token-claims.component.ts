import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { decodeJwtPayload, EnvironmentService } from '@mikelear/leartech-common';
import { LeartechClaims, roleLabel } from '@mikelear/leartech-ui';

/**
 * Token-claims page — the audience-binding proof.
 *
 * Renders the decoded access_token so the login-flow Playwright spec can
 * verify the OIDC round-trip actually succeeded, and so a human can see
 * that `aud[]` carries every audience declared in api.conf.json (RFC 8707
 * resource indicators, forwarded as `audience=` on /oauth2/authorize by
 * provideLeartechAuth). Audience drift is otherwise invisible until a peer
 * starts 401ing.
 *
 * This is a DIAGNOSTIC. A real product cloning this template should delete
 * this route and its nav entry — it exists to prove the template's own auth
 * chain, not because every product needs a token dump.
 *
 * Note it decodes via `decodeJwtPayload` from @mikelear/leartech-common
 * rather than hand-rolling the base64url dance. That decode was
 * independently reimplemented in four repos; importing it is the point.
 */
@Component({
  selector: 'app-token-claims',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonPipe],
  template: `
    <div class="lt-wrap">
      <div class="lt-head">
        <div>
          <h1>Token claims</h1>
          <p>
            The decoded <code>access_token</code>. <code>aud</code> must list every
            audience declared in <code>api.conf.json</code> — that binding is what lets
            each peer's AuthLayer accept this bearer.
          </p>
        </div>
        <span class="lt-pill" [class.lt-pill--ok]="audienceOk()" [class.lt-pill--warn]="!audienceOk()">
          {{ audienceOk() ? 'Audiences bound' : 'Audience drift' }}
        </span>
      </div>

      <div class="lt-stats">
        <div class="lt-stat">
          <div class="lt-k">Subject</div>
          <div class="lt-v" style="font-size:14px" data-testid="user-id">{{ claims()?.sub ?? '—' }}</div>
        </div>
        <div class="lt-stat">
          <div class="lt-k">Email</div>
          <div class="lt-v" style="font-size:14px">{{ email() }}</div>
        </div>
        <div class="lt-stat">
          <div class="lt-k">Role</div>
          <div class="lt-v" style="font-size:14px">{{ role() }}</div>
        </div>
        <div class="lt-stat">
          <div class="lt-k">Expires</div>
          <div class="lt-v" style="font-size:14px">{{ expiry() }}</div>
        </div>
      </div>

      <div class="lt-card">
        <div class="lt-card-top">
          <span class="lt-eyebrow">Audiences</span>
          <span class="lt-count">{{ audiences().length }}</span>
        </div>
        <div style="padding:14px 18px">
          @if (audiences().length) {
            <div class="lt-chips" data-testid="token-audiences">
              @for (aud of audiences(); track aud) {
                <span class="lt-chip">{{ aud }}</span>
              }
            </div>
          } @else {
            <span class="lt-muted">No aud claim on the token.</span>
          }
          @if (!audienceOk()) {
            <p class="lt-error-note" style="margin-top:12px" data-testid="audience-drift">
              Missing required: {{ missingAudiences().join(', ') }}. The stored token predates
              a change to api.conf.json audiences[] — sign out and back in.
            </p>
          }
        </div>
      </div>

      <div class="lt-card" style="margin-top:16px">
        <div class="lt-card-top"><span class="lt-eyebrow">Raw payload</span></div>
        <div class="lt-tscroll" style="padding:14px 18px">
          <pre class="lt-code" style="display:block; padding:12px" data-testid="token-payload">{{
            claims() | json
          }}</pre>
        </div>
      </div>
    </div>
  `,
})
export class TokenClaimsComponent implements OnInit {
  private readonly oidc = inject(OidcSecurityService);
  private readonly env = inject(EnvironmentService);

  protected readonly claims = signal<LeartechClaims | null>(null);

  protected readonly email = computed(
    () => this.claims()?.ext?.email ?? this.claims()?.email ?? 'unknown',
  );
  protected readonly role = computed(() => roleLabel(this.claims()));

  protected readonly audiences = computed(() => {
    const aud = this.claims()?.aud;
    return Array.isArray(aud) ? aud : typeof aud === 'string' ? [aud] : [];
  });

  /** Audiences api.conf.json says we must hold but the token doesn't carry. */
  protected readonly missingAudiences = computed(() => {
    const required = this.env.auth?.audiences ?? [];
    const held = this.audiences();
    return required.filter((a) => !held.includes(a));
  });

  protected readonly audienceOk = computed(() => this.missingAudiences().length === 0);

  protected readonly expiry = computed(() => {
    const exp = this.claims()?.exp;
    return typeof exp === 'number' ? new Date(exp * 1000).toISOString().slice(11, 19) + 'Z' : '—';
  });

  ngOnInit(): void {
    this.oidc.getAccessToken().subscribe((token) => {
      this.claims.set(token ? (decodeJwtPayload(token) as LeartechClaims | null) : null);
    });
  }
}
