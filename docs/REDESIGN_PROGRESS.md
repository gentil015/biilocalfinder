# Web redesign: progress

Direction: **Trusted local craft**. Branch: `redesign` (local only, never pushed).
Rules live in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). If work stops, continue from the first unticked box.

## Status

- [x] Phase 1: audit
- [x] Phase 2: foundation
- [x] Phase 3: landing, search, provider profile
- [x] Phase 4: other client and provider screens
- [x] Phase 5: admin and final consistency check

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

- [x] `/`
- [x] `/providers/[id]`
- [x] `/search`

### Phase 4

- [x] `/account`
- [x] `/account/addresses`
- [x] `/account/profile`
- [x] `/account/reports`
- [x] `/account/verification`
- [x] `/assistant`
- [ ] `/auth/complete-google` (restyled; not opened in a browser, it needs a real Google sign-in)
- [x] `/become-a-provider`
- [x] `/bookings`
- [x] `/bookings/[id]`
- [x] `/categories/[slug]`
- [x] `/compare`
- [x] `/dashboard`
- [x] `/dashboard/[workspaceId]`
- [x] `/dashboard/[workspaceId]/audit`
- [x] `/dashboard/[workspaceId]/billing`
- [x] `/dashboard/[workspaceId]/managed-providers`
- [x] `/dashboard/[workspaceId]/members`
- [x] `/disputes`
- [x] `/disputes/[id]`
- [x] `/disputes/new`
- [x] `/favorites`
- [x] `/find`
- [x] `/forgot-password`
- [x] `/global`
- [x] `/invite/[token]`
- [x] `/login`
- [x] `/messages`
- [x] `/messages/[id]`
- [x] `/notifications`
- [x] `/offline`
- [x] `/payment-return`
- [x] `/provider/ai`
- [x] `/provider/analytics`
- [x] `/provider/availability`
- [x] `/provider/dashboard`
- [x] `/provider/education`
- [x] `/provider/experience`
- [x] `/provider/offerings`
- [x] `/provider/offerings/new`
- [x] `/provider/onboarding`
- [x] `/provider/onboarding/services`
- [x] `/provider/portfolio`
- [x] `/provider/profile`
- [x] `/provider/requests`
- [x] `/provider/requests/[id]`
- [x] `/provider/reviews`
- [x] `/provider/service-areas`
- [x] `/provider/verification`
- [x] `/register`
- [x] `/requests`
- [x] `/requests/[id]`
- [x] `/requests/new`
- [x] `/reset-password`
- [x] `/saved`
- [x] `/saved-searches`
- [x] `/service-offerings/[id]`
- [x] `/settings/languages`
- [x] `/settings/notifications`
- [x] `/settings/personalization`
- [x] `/terms`
- [x] `/verify-email`

### Phase 5

- [x] `/admin`
- [x] `/admin/ai`
- [x] `/admin/audit-logs`
- [x] `/admin/business`
- [x] `/admin/categories`
- [x] `/admin/categories/[id]`
- [x] `/admin/disputes`
- [x] `/admin/disputes/[id]`
- [x] `/admin/growth`
- [x] `/admin/notifications`
- [x] `/admin/personalization`
- [x] `/admin/plans`
- [x] `/admin/provider-applications`
- [x] `/admin/provider-applications/[id]`
- [x] `/admin/reports`
- [x] `/admin/subscriptions`
- [x] `/admin/trust-safety`
- [x] `/admin/users`
- [x] `/admin/users/[id]`
- [x] `/admin/verification-badges`
- [x] `/admin/verifications`
- [x] `/admin/verifications/[id]`

### System pages

- [x] `app/error.tsx`
- [x] `app/not-found.tsx`

## Shared components

- [x] `app-chrome.tsx`
- [x] `at-a-glance-row.tsx`
- [x] `attributes/attribute-field.tsx`
- [x] `attributes/attribute-fields.tsx`
- [x] `attributes/dynamic-attribute-form.tsx`
- [x] `auth-provider.tsx`
- [x] `auth-shell.tsx`
- [x] `availability-badge.tsx`
- [x] `back-button.tsx`
- [x] `booking-flow.tsx`
- [x] `booking-path.tsx`
- [x] `brand-mark.tsx`
- [x] `chat/chat-sheet.tsx`
- [x] `chat/composer.tsx`
- [x] `chat/location-sheet.tsx`
- [x] `chat/message-bubble.tsx`
- [x] `chat/price-cards.tsx`
- [x] `chat/voice.tsx`
- [x] `compare-tray.tsx`
- [x] `connected-accounts.tsx`
- [x] `contact-verification-panel.tsx`
- [x] `currency-provider.tsx`
- [x] `customer-assist/customer-assist-widget.tsx`
- [x] `favorite-button.tsx`
- [x] `global-waitlist-form.tsx`
- [x] `google-auth-button.tsx`
- [x] `home/hero-search.tsx`
- [x] `home/marketplace-home.tsx`
- [x] `interest-section.tsx`
- [x] `jobs-tabs.tsx`
- [x] `leaflet-map.tsx`
- [x] `locale-provider.tsx`
- [x] `location-picker-map.tsx`
- [x] `message-provider-button.tsx`
- [x] `mobile-tab-bar.tsx`
- [x] `notification-bell.tsx`
- [x] `onboarding-progress.tsx`
- [x] `portfolio-gallery.tsx`
- [x] `price-fields.tsx`
- [x] `pricing.tsx`
- [x] `provider-card-skeleton.tsx`
- [x] `provider-card.tsx`
- [x] `provider-contact.tsx`
- [x] `provider-getting-started.tsx`
- [x] `provider-location-map.tsx`
- [x] `provider-profile-nav.tsx`
- [x] `provider-profile-view.tsx`
- [x] `provider-shell.tsx`
- [x] `push-subscribe-button.tsx`
- [x] `pwa-install-prompt.tsx`
- [x] `quote-thread.tsx`
- [x] `report-button.tsx`
- [x] `request-journey.tsx`
- [x] `require-admin.tsx`
- [x] `require-provider.tsx`
- [x] `review-form.tsx`
- [x] `save-search-button.tsx`
- [x] `search-results-map.tsx`
- [x] `send-quote-form.tsx`
- [x] `serves-your-area-check.tsx`
- [x] `service-area-editor-map.tsx`
- [x] `service-form.tsx`
- [x] `sign-in-required.tsx`
- [x] `site-footer.tsx`
- [x] `site-header.tsx`
- [x] `status-badge.tsx`
- [x] `theme-provider.tsx`
- [x] `theme-toggle.tsx`
- [x] `ui/confirm-dialog.tsx`
- [x] `ui/field-label.tsx`
- [x] `ui/page.tsx`
- [x] `ui/prompt-dialog.tsx`
- [x] `ui/searchable-picker.tsx`
- [x] `verification-badge.tsx`
- [x] `workspace-assignment.tsx`
- [x] `workspace-frame.tsx`
- [x] `workspace-switcher.tsx`

## Reports

**Phase 2, foundation.** New colours, fonts (two small self-hosted files), shape rules and the imigongo pattern; dark mode
redone. Rebuilt: page frame, header, footer, workspace menu, login frame, sheet, dialogs, data table, status, provider card,
job timeline, map pins, error pages. Prices now show in RWF for visitors. Login pages use the new frame.
Checked: types, lint, production build; login, sign-up, not-found and provider home at 360 and 1440px.
No library added. Not done yet: translations for the new texts (added together at the end, before the final check).

**Phase 3, landing, search and provider profile.** Landing: service and place search, services as an index, how it works, what
is and is not checked; services and providers now come in the first HTML. Search: one-tap filters, all filters in a sheet,
list or map on phones (the map is only downloaded when opened), both on computers. Profile: photos first with a full-size
viewer, prices as a list, request button always in reach. Fixed after review: small headings, tall cards, cut pattern,
text over pattern, wrapping tablet header. Checked at 360, 768 and 1440px, including filters, map pins and the photo viewer.

**Phase 4, client and provider screens.** One "what happens next" panel now leads every request and booking; My jobs joins
requests and bookings; chat, notifications, account, settings, plans, onboarding and every provider page were rebuilt.
Five weakest parts found and fixed: tiles showing only zeros, repeated buttons, mixed English in other languages, tablet
header 37px too wide, small chat and assistant buttons. About 550 texts added in French, Kinyarwanda, Swahili and Spanish.

**Phase 5, admin and final check.** Tables become labelled rows below 1024px. Overview starts with what needs a decision.
AI tools and growth pages rebuilt; raw data replaced with readable lists. Five weakest parts fixed: cut tables on tablets,
meaningless tiles, unclear status filters, technical words, crowded plan cards. The disputes page now opens on "Open".

Checked: types, lint, production build; every route at 360, 768 and 1440px for overflow, contrast and labels; dark mode on 17
key screens; Kinyarwanda and French on 11 screens. Clicked through on a local copy: compare, save search, report a provider,
send a chat message, admin AI switch, admin people search.

## Not finished or not tested

- `/auth/complete-google` needs a real Google sign-in.
- Not tested on a real low-cost Android phone or a slow network, or with a screen reader.
- Kinyarwanda and Swahili texts need a native speaker to read them. Admin stays in English.
- Example sentences on Find someone for me and Help stay in English.
- Dark mode was not looked at on every page.
