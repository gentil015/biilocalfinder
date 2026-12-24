# Web redesign: progress

Direction: **Trusted local craft**. Branch: `redesign` (local only, never pushed).
Rules live in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). If work stops, continue from the first unticked box.

## Status

- [x] Phase 1: audit
- [ ] Phase 2: foundation
- [ ] Phase 3: landing, search, provider profile
- [ ] Phase 4: other client and provider screens
- [ ] Phase 5: admin and final consistency check

## The 10 biggest design problems (measured 24 December 2026)

1. **No point of view.** Cream page, dark green band, serif headings and identical white cards. It could be any template; nothing says Rwanda or skilled work.
2. **Prices show in dollars.** A visitor whose phone is set to US English sees "≈ $30" for a job priced at 45,000 RWF. Prices are the main thing people compare.
3. **Search asks half the question.** The home page has one box for the service and none for the place, although the search page already accepts a place.
4. **Trust is claimed, not explained.** Verification is the main promise, but the home page never says what is checked, by whom, or what the badges mean.
5. **Provider cards are slow to scan.** On a 360px phone one card is 280px tall. The name is cut off ("Muhoza Photograp…"), and the rating, reviews and years compete in five small styles.
6. **The profile hides the work.** Photos come third, after the services. On desktop the whole page is one 768px column with empty sides and no fixed request panel.
7. **Touch targets are too small.** On every phone screen checked, several controls are under 44px: "Sign up" 40px, sort 30px, compare 32px, filters 40px, "See all" 20px.
8. **Contrast misses AA.** The muted text colour reaches 4.4:1 (4.5:1 needed) on cream, in 11-12px text on every page. The login side panel reaches 4.1:1.
9. **Shape and type drift.** Seven corner sizes, 57 one-off font sizes, 78 uses of 11px text, 56 uppercase labels, 83 fixed colours, 27 blurred bars.
10. **Work screens waste space.** Admin tables force sideways scrolling on phones. Status is a coloured word that does not say what happens next. A setting on the account page breaks its label into one word per line at 360px.

## Routes

Tick a route only after it has been redesigned and checked at 360, 768 and 1440px.

### Phase 3

- [ ] `/`
- [ ] `/providers/[id]`
- [ ] `/search`

### Phase 4

- [ ] `/account`
- [ ] `/account/addresses`
- [ ] `/account/profile`
- [ ] `/account/reports`
- [ ] `/account/verification`
- [ ] `/assistant`
- [ ] `/auth/complete-google`
- [ ] `/become-a-provider`
- [ ] `/bookings`
- [ ] `/bookings/[id]`
- [ ] `/categories/[slug]`
- [ ] `/compare`
- [ ] `/dashboard`
- [ ] `/dashboard/[workspaceId]`
- [ ] `/dashboard/[workspaceId]/audit`
- [ ] `/dashboard/[workspaceId]/billing`
- [ ] `/dashboard/[workspaceId]/managed-providers`
- [ ] `/dashboard/[workspaceId]/members`
- [ ] `/disputes`
- [ ] `/disputes/[id]`
- [ ] `/disputes/new`
- [ ] `/favorites`
- [ ] `/find`
- [ ] `/forgot-password`
- [ ] `/global`
- [ ] `/invite/[token]`
- [ ] `/login`
- [ ] `/messages`
- [ ] `/messages/[id]`
- [ ] `/notifications`
- [ ] `/offline`
- [ ] `/payment-return`
- [ ] `/provider/ai`
- [ ] `/provider/analytics`
- [ ] `/provider/availability`
- [ ] `/provider/dashboard`
- [ ] `/provider/education`
- [ ] `/provider/experience`
- [ ] `/provider/offerings`
- [ ] `/provider/offerings/new`
- [ ] `/provider/onboarding`
- [ ] `/provider/onboarding/services`
- [ ] `/provider/portfolio`
- [ ] `/provider/profile`
- [ ] `/provider/requests`
- [ ] `/provider/requests/[id]`
- [ ] `/provider/reviews`
- [ ] `/provider/service-areas`
- [ ] `/provider/verification`
- [ ] `/register`
- [ ] `/requests`
- [ ] `/requests/[id]`
- [ ] `/requests/new`
- [ ] `/reset-password`
- [ ] `/saved`
- [ ] `/saved-searches`
- [ ] `/service-offerings/[id]`
- [ ] `/settings/languages`
- [ ] `/settings/notifications`
- [ ] `/settings/personalization`
- [ ] `/terms`
- [ ] `/verify-email`

### Phase 5

- [ ] `/admin`
- [ ] `/admin/ai`
- [ ] `/admin/audit-logs`
- [ ] `/admin/business`
- [ ] `/admin/categories`
- [ ] `/admin/categories/[id]`
- [ ] `/admin/disputes`
- [ ] `/admin/disputes/[id]`
- [ ] `/admin/growth`
- [ ] `/admin/notifications`
- [ ] `/admin/personalization`
- [ ] `/admin/plans`
- [ ] `/admin/provider-applications`
- [ ] `/admin/provider-applications/[id]`
- [ ] `/admin/reports`
- [ ] `/admin/subscriptions`
- [ ] `/admin/trust-safety`
- [ ] `/admin/users`
- [ ] `/admin/users/[id]`
- [ ] `/admin/verification-badges`
- [ ] `/admin/verifications`
- [ ] `/admin/verifications/[id]`

### System pages

- [ ] `app/error.tsx`
- [ ] `app/not-found.tsx`

## Shared components

- [ ] `app-chrome.tsx`
- [ ] `at-a-glance-row.tsx`
- [ ] `attributes/attribute-field.tsx`
- [ ] `attributes/attribute-fields.tsx`
- [ ] `attributes/dynamic-attribute-form.tsx`
- [ ] `auth-provider.tsx`
- [ ] `auth-shell.tsx`
- [ ] `availability-badge.tsx`
- [ ] `back-button.tsx`
- [ ] `booking-flow.tsx`
- [ ] `booking-path.tsx`
- [ ] `brand-mark.tsx`
- [ ] `chat/chat-sheet.tsx`
- [ ] `chat/composer.tsx`
- [ ] `chat/location-sheet.tsx`
- [ ] `chat/message-bubble.tsx`
- [ ] `chat/price-cards.tsx`
- [ ] `chat/voice.tsx`
- [ ] `compare-tray.tsx`
- [ ] `connected-accounts.tsx`
- [ ] `contact-verification-panel.tsx`
- [ ] `currency-provider.tsx`
- [ ] `customer-assist/customer-assist-widget.tsx`
- [ ] `favorite-button.tsx`
- [ ] `global-waitlist-form.tsx`
- [ ] `google-auth-button.tsx`
- [ ] `help-hint.tsx`
- [ ] `home/hero-search.tsx`
- [ ] `home/marketplace-home.tsx`
- [ ] `interest-section.tsx`
- [ ] `jobs-tabs.tsx`
- [ ] `leaflet-map.tsx`
- [ ] `locale-provider.tsx`
- [ ] `location-picker-map.tsx`
- [ ] `marketplace/marketplace-professional-card.tsx`
- [ ] `marketplace/provider-avatar.tsx`
- [ ] `message-provider-button.tsx`
- [ ] `mobile-tab-bar.tsx`
- [ ] `notification-bell.tsx`
- [ ] `onboarding-progress.tsx`
- [ ] `portfolio-gallery.tsx`
- [ ] `price-fields.tsx`
- [ ] `pricing.tsx`
- [ ] `provider-card-skeleton.tsx`
- [ ] `provider-card.tsx`
- [ ] `provider-contact.tsx`
- [ ] `provider-getting-started.tsx`
- [ ] `provider-location-map.tsx`
- [ ] `provider-profile-nav.tsx`
- [ ] `provider-profile-view.tsx`
- [ ] `provider-shell.tsx`
- [ ] `push-subscribe-button.tsx`
- [ ] `pwa-install-prompt.tsx`
- [ ] `quote-thread.tsx`
- [ ] `report-button.tsx`
- [ ] `request-journey.tsx`
- [ ] `require-admin.tsx`
- [ ] `require-provider.tsx`
- [ ] `review-form.tsx`
- [ ] `save-search-button.tsx`
- [ ] `search-results-map.tsx`
- [ ] `send-quote-form.tsx`
- [ ] `serves-your-area-check.tsx`
- [ ] `service-area-editor-map.tsx`
- [ ] `service-form.tsx`
- [ ] `sign-in-required.tsx`
- [ ] `site-footer.tsx`
- [ ] `site-header.tsx`
- [ ] `status-badge.tsx`
- [ ] `theme-provider.tsx`
- [ ] `theme-toggle.tsx`
- [ ] `ui/confirm-dialog.tsx`
- [ ] `ui/field-label.tsx`
- [ ] `ui/page.tsx`
- [ ] `ui/prompt-dialog.tsx`
- [ ] `ui/searchable-picker.tsx`
- [ ] `verification-badge.tsx`
- [ ] `workspace-assignment.tsx`
- [ ] `workspace-frame.tsx`
- [ ] `workspace-switcher.tsx`

## Reports

(One short entry per phase.)
