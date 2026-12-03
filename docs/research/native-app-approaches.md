# Native iPhone and Mac apps: approaches and what they need from today's backend

Research for ticket [#6](https://github.com/jnsklck/task-management-system/issues/6) on the map [#2](https://github.com/jnsklck/task-management-system/issues/2), done on 2026-12-03.
Terms (Owner, Agent, Action, List, Context, Due date, Defer date) follow `GLOSSARY.md`.
Source ids in square brackets resolve to the list under [Sources](#sources).

## Answer

None of the approaches below is blocked if today's backend and frontend respect these constraints.
Each is cheap to build in now and expensive to retrofit later.
None of them requires building offline support now; they only keep the shapes that offline clients will need.

**API style**

- One HTTPS + JSON API, described in an OpenAPI document, used by the Vue web app as well; never a TypeScript-only RPC layer as the only interface [P4] [P5].
- Writes are small, named commands that match the Owner's intents (capture to Inbox, move to a List, set the Context, complete, restore), never "save the whole state" as today [R2].
- Every write is idempotent through a client-generated mutation id, so an app can retry after a dropped connection [P6].
- The API changes additively, because app builds lag behind the server (a TestFlight build runs for up to 90 days) [A5].

**Id format**

- Ids are UUIDs that any client can generate offline, preferably UUIDv7; the server accepts client-supplied ids, never exposes auto-increment integers, and maps today's ids once at import [P7] [R1].
- The manual sort order is stored as sortable keys between neighbors (fractional indexing), not as array positions as today [P8] [R3].
- Due dates and Defer dates stay calendar dates (`YYYY-MM-DD`, as today); timestamps are UTC [R1].

**Sync**

- The server is the only source of truth, because Agents write there through the MCP server; SwiftData's built-in iCloud sync cannot fill that role [A10].
- Every accepted change gets a server-assigned, increasing sequence number in a change log, and clients catch up with "all changes since N", tombstones included.
  Live push (WebSocket or SSE) is only a fast path on top, because a suspended iPhone app has no open connection and background pushes are throttled [A14] [A15].
- Each command carries the version of the record it was based on, so the server can detect concurrent edits and apply one documented rule (ticket #10 picks the rule).
- A sync engine, if one is chosen (ticket #7), must have both a Swift and a JavaScript client, or a documented HTTP protocol [P1] [P3].

**Authentication**

- A standard OAuth 2.1 authorization server, which the MCP specification needs anyway, also serves the native apps as public clients with PKCE through the system browser [P9] [P10] [A18].
- The API accepts `Authorization: Bearer` access tokens with refresh tokens, not only browser cookies [P9]; each app is its own client, so its changes are attributed and its access can be revoked alone (ticket #15).
- The API and sign-in live on a domain the Owner controls from day one and can serve `/.well-known/apple-app-site-association`, because passkeys in apps need it and are bound to that domain [A19] [A20] [P11].
- The Owner signs in with ProductivityPad's own sign-in (passkey or password), not "Sign in with Google", which would force an extra login option in an App Store app [A1].

**Verdict per approach**

- **Native SwiftUI (one target for iPhone and Mac):** the best native fit, with offline storage, widgets and Siri at hand; the price is a second UI in Swift that must copy the web app's locked look by hand.
- **Vue inside Capacitor:** the cheapest iPhone app, reusing the Vue UI and its TypeScript sync code; Capacitor has no macOS target of its own.
- **Vue inside Tauri 2:** one Vue codebase for Mac and iPhone; strong on the Mac, younger on iOS (no official push plugin), and native work needs Rust and Swift.
- **Flutter:** mature on iOS and macOS but reuses none of the Vue UI; it would only pay off by also replacing the web frontend, which risks the locked look.
- **Kotlin Multiplatform with Compose Multiplatform:** stable on iOS, but the Mac app is a JVM desktop app; it pays off mainly when an Android app is also planned, which it is not.
- **Not a fit:** NativeScript-Vue (no macOS target) and .NET MAUI (C#, reuses nothing).

## Constraints in detail

### API style

The Vue web app should talk to the same public API that the native apps will use.
Apple maintains a Swift package that generates client code from an OpenAPI 3.0 or 3.1 document at build time [P4].
tRPC, by contrast, gives type safety "by leveraging TypeScript's type inference directly, with no code generation step", and its clients run where JavaScript runs [P5]; a Swift app would have to reverse-engineer its wire format.

Today the app writes its whole state to `localStorage` as one JSON blob on every change [R2].
A whole-state save cannot be merged when an offline iPhone and an Agent each changed a different Action in the meantime.
Small intent commands can be merged, replayed from an offline outbox, recorded in the change history (ticket #11) and reused as MCP tools (ticket #14).

An app retrying a command after a timeout must not create a second Action.
The IETF draft for the `Idempotency-Key` header describes exactly this for POST and PATCH; it is an active Internet-Draft (version 09), not yet an RFC [P6].

Native builds do not update when the server does.
A TestFlight build stays testable for up to 90 days [A5], so the server should accept older request shapes for at least that long and add fields rather than rename or remove them.

### Id format

RFC 9562 says UUIDs can be created "in distributed systems without requiring coordination", that UUIDv7 carries a Unix-epoch timestamp, and that time-ordered UUIDs "benefit from greater database-index locality" [P7].
An offline app must create an Action and refer to it (for example assign it to a new Project) before the server has seen either, so the id must come from the client.
Today's ids look like `i_` plus a base-36 time and five random characters [R1]; they only matter for the one-time import (ticket #13).

Today the manual order is the position in an array that drag and drop splices [R3].
Figma's fractional indexing gives each object an index between its neighbors, so "reordering an object only involves editing a single value" and the server can avoid two objects ever sharing a position [P8].
That keeps reorders from different devices mergeable.

Today's dates are local calendar dates in `YYYY-MM-DD` form [R1].
Keeping them as plain dates avoids a Due date shifting by a day between devices in different time zones.

### Sync

Agents change data on the server through the MCP server, so the server must stay the source of truth.
SwiftData's automatic sync uses Core Data's CloudKit integration and the iCloud servers [A10]; it would sync the Owner's devices with iCloud, not with ProductivityPad's backend.
A native app therefore keeps a local store and runs its own sync against the API, or uses a sync engine with a Swift SDK.

On iOS, a suspended app runs no code and the system may reclaim its sockets, closing the connection [A15] (an archived 2011 technote, still the clearest Apple statement found).
Background notifications are low priority, are not guaranteed, may be throttled, and Apple advises sending no more than two or three per hour [A14].
So every client must be able to ask "what changed since sequence N" when it returns to the foreground; live push only shortens the wait while the app is open.
Foundation supports both push channels natively: `URLSessionWebSocketTask` for WebSockets [A16] and `URLSession.bytes(for:delegate:)` for reading a stream line by line, which fits SSE [A17].

Sync engines differ in client support.
PowerSync lists SDKs for JavaScript Web, Dart/Flutter, Kotlin, Swift and .NET, with Capacitor in beta and Tauri in alpha [P1].
Automerge has maintained Swift bindings [P2].
Zero describes itself as "a query-driven sync engine for TypeScript apps" [P3], so choosing it would push native apps into a web view.
Ticket #7 compares the engines in depth.

Domain rules (an Action restored from Done returns to the List it came from; Agents may not delete permanently) should live on the server.
An offline client still has to apply them to its local copy until the server confirms.
Writing the rules down as language-neutral examples (a command in, the expected state out) lets a Swift or TypeScript client test against the same cases; this is a recommendation of this research, not a claim from a source.

### Authentication

The MCP specification requires an OAuth 2.1 authorization server "for both confidential and public clients", with PKCE, bearer tokens in the `Authorization` header and optional refresh tokens [P9].
RFC 8252 says native apps "MUST use an external user-agent" for OAuth, must use PKCE, and that authorization servers must offer private-use URI scheme, claimed `https` and loopback redirects [P10].
RFC 8252's iOS appendix names the in-app browser tab `SFAuthenticationSession` as conforming and prefers claimed `https` redirects (Universal Links) on iOS [P10]; Apple deprecated that class in favor of `ASWebAuthenticationSession` [A26], which on macOS opens the default browser [A18].
So one authorization server can serve the MCP clients and the native apps, as long as it supports public clients with native redirect URIs.

Wrapped web apps run on their own origin: Capacitor's iOS scheme defaults to `capacitor` and its hostname to `localhost` [C5], and Tauri uses `<scheme>://localhost` on macOS [T3].
Calls from there to the API are cross-origin and fail unless the API speaks the CORS protocol [P12]; Capacitor can alternatively route `fetch` through native HTTP, which is off by default [C7].
Bearer tokens sidestep cookie handling across these origins (judgment).

Passkeys in an app need an associated domain with the `webcredentials` service [A20].
The association file must be served at `/.well-known/apple-app-site-association` over HTTPS "with no redirects", one per subdomain [A19].
A passkey can only be used by the relying party "as identified by its RP ID" [P11], so moving to a different domain later would invalidate the Owner's passkeys.
App Transport Security requires TLS with valid certificates for all `URLSession` traffic [A25].

App Review guideline 4.8 requires an extra privacy-friendly login option (such as Sign in with Apple) when an app uses a third-party login such as Google, but not when it "exclusively uses your company's own account setup and sign-in systems" [A1].

## Comparison

### Summary

| | Native SwiftUI | Vue + Capacitor | Vue + Tauri 2 | Flutter | KMP + Compose Multiplatform |
|---|---|---|---|---|---|
| Local offline store | SwiftData (iOS 17, macOS 14) or SQLite [A11] | SQLite plugin; not localStorage or IndexedDB [C6] | SQL plugin with SQLite [T5] | Local SQL database [F2] | Room for KMP over SQLite [K3] |
| Sync logic written in | Swift | TypeScript, shared with the web app | TypeScript, shared with the web app | Dart | Kotlin |
| Vue UI reused | None | Nearly all | Nearly all | None | None |
| iPhone | Yes [A12] | Yes, iOS 16+ [C2] | Yes, iOS 15+ by default [T3] | Yes, iOS 15+ [F1] | Yes, stable [K1] |
| Mac | Same target as iPhone [A12] | No own target (see below) | Yes, WebKit [T2] | Yes, macOS 12+ [F1] | JVM desktop app [K1] [K2] |
| Wake on server change | APNs directly [A14] | Push plugin, no silent push [C8] | No official push plugin [T5] [T6] | Push via a messaging service [F2] | Not checked |
| Languages to maintain | Swift | TypeScript, some Swift | TypeScript, Rust, some Swift | Dart | Kotlin, some Swift |
| Effort for one person (judgment) | High | Low | Medium | High | High |

### Native SwiftUI

**Offline:** SwiftData gives a local store on iOS 17 and macOS 14 and later [A11]; its built-in sync only targets CloudKit [A10], so it is used purely as the local database.
A sync engine with a Swift SDK, such as PowerSync's, is the alternative [P1].

**Sync:** a Swift client generated from the OpenAPI document [P4] pushes queued commands and pulls changes since the last sequence number.
While the app is open it listens on a WebSocket [A16] or SSE stream [A17]; in the background it relies on catch-up at the next launch, optionally nudged by a background push [A14].

**Reuse of the web frontend:** none of the UI.
It reuses the API, the domain rules as written examples and the design (colors, spacing, click paths), which must be rebuilt by hand to match the locked look.

**App Store and distribution:** no special constraints beyond those under [What applies to every approach](#what-applies-to-every-approach).
iPhone and Mac can share one multiplatform target [A12].
Widgets are built with SwiftUI [A21] and Siri or Shortcuts actions with App Intents [A22], so a quick-capture widget and a Siri action that captures to the Inbox fit naturally.

**Maintenance for one person:** one Swift codebase for both devices, but every UI change has to be made twice (Vue and SwiftUI) to keep them alike.
Apple's yearly SDK requirement applies [A9].

### Vue inside Capacitor

**Offline:** Capacitor warns that the OS may reclaim `localStorage` and, on iOS, IndexedDB in web views when space runs low, and recommends SQLite for larger data [C6].
The Vue app would gain a data layer with a SQLite store and an outbox that the browser version does not need today.

**Sync:** the same TypeScript sync code as a future offline web app; PowerSync's Capacitor SDK exists in beta [P1].
Capacitor's push plugin delivers APNs tokens but "does not support iOS Silent Push" [C8], so waking the app in the background needs custom Swift code.

**Reuse of the web frontend:** nearly all of it: Capacitor copies the built web assets into the native project [C4], and the app runs the same Vue code in a WKWebView [C5].
The current UI has a phone breakpoint at 560 px [R1], but it uses HTML drag and drop for manual sorting [R1], which has not been verified on iPhone (see [Not verified](#not-verified)).

**App Store and distribution:** guideline 4.2 asks for "features, content, and UI that elevate it beyond a repackaged website" [A1].
Shipping the UI inside the app with offline storage helps; loading the live site through `server.url` is "not intended for use in production" anyway [C5].
Over-the-air updates of the web bundle are allowed only for interpreted code that "does not change the primary purpose of the Application" [A2], while guideline 2.5.2 forbids downloaded code that "introduces or changes features" [A1].

**Mac:** Capacitor's documentation speaks of iOS, Android "and more" [C1], and its support policy lists minimum versions only for iOS and Android [C3].
Options: run the iPhone app unmodified on Apple silicon Macs [A13] (TestFlight supports this per tester group [A6]); a third-party Electron platform (the community one is marked unmaintained [C9]), which bundles Chromium [O4]; or the plain web app saved to the Dock in Safari on macOS Sonoma or later [A24].

**Maintenance for one person:** lowest of all; one UI, plus an Xcode project and plugin upgrades with each Capacitor major (v9 was released on 2026-11-30, and v8 receives only critical fixes until 2027-05-30) [C3].

### Vue inside Tauri 2

**Offline:** the official SQL plugin (SQLite) and Store plugin are marked as (at least partially) supported on iOS and macOS [T5].

**Sync:** the same TypeScript sync code as the Capacitor variant; PowerSync's Tauri SDK is in alpha [P1].
There is no official push notification plugin: the notification plugin sends local notifications, and a push plugin is an open draft pull request since 2024 [T5] [T6].

**Reuse of the web frontend:** nearly all; Tauri accepts "any frontend framework that compiles to HTML, JavaScript, and CSS" and uses the system WebKit on Apple platforms [T1] [T2].
On the Mac the desktop layout fits as it is.

**App Store and distribution:** Tauri documents App Store builds for macOS and iOS; the macOS build needs the App Sandbox entitlement [T4].
The same guideline 4.2 judgment as for Capacitor applies on iOS [A1].

**Maintenance for one person:** a Rust core plus Swift for any iOS-native plugin [T7].
The 2.0 release post (2024-10-02) said the team was "not completely happy about the developer experience" on mobile and that not all plugins support mobile [T8]; the current plugin table still marks several as unknown on iOS [T5].
Medium effort overall; Tauri for the Mac and Capacitor for the iPhone could also share one Vue build, at the cost of two storage adapters (judgment).

### Flutter

**Offline:** Flutter's own architecture guide describes an offline-first repository over a local SQL database with a "synchronized" flag, periodic or background sync, and server pushes through a messaging service [F2].

**Sync:** written again in Dart; PowerSync has a Dart/Flutter SDK [P1].

**Reuse of the web frontend:** none.
Flutter for the web renders "through its CanvasKit and Skwasm renderers" using WebGL and WebGPU [F3], so replacing the Vue frontend with Flutter would redraw the locked UI on a canvas (judgment: high risk for pixel parity).

**App Store and distribution:** ordinary native apps; supported on iOS 15 and later and macOS 12 and later [F1].

**Maintenance for one person:** one Dart codebase for iPhone and Mac next to the Vue web app, so the same "every change twice" cost as SwiftUI, with a less native feel on Apple platforms (judgment).

### Kotlin Multiplatform with Compose Multiplatform

**Offline:** Room supports Kotlin Multiplatform with SQLite on iOS and the JVM desktop [K3].

**Sync:** written in Kotlin and shared across targets; PowerSync has a Kotlin SDK [P1].

**Reuse of the web frontend:** none; Compose for the web exists only on Kotlin/Wasm in beta [K1].

**App Store and distribution:** Compose Multiplatform is stable on iOS, but its desktop target is "Desktop (JVM)" [K1]; the Mac app bundles a trimmed Java runtime and needs extra entitlements for the Mac App Store [K2].

**Maintenance for one person:** Kotlin plus Gradle plus Xcode; worth it mainly when Android is also a target, which is not planned (judgment).
Sharing Kotlin logic under SwiftUI screens is possible but adds a language without removing one.

### Other toolkits checked

- **NativeScript-Vue** renders Vue templates to native views in an embedded JavaScript runtime, not a web view [O1]; NativeScript lists Android, iOS and visionOS runtimes but no macOS [O2].
  It reuses Vue knowledge but not the DOM templates or CSS.
- **.NET MAUI** targets iOS 12.2+ and macOS 12+ through Mac Catalyst in C# [O3]; it reuses nothing from the web app.
- **Electron** embeds Chromium and Node.js and runs on Windows, macOS and Linux [O4]; here it could only add a Mac app to a Capacitor plan, not an iPhone app.

### What applies to every approach

**Membership and toolchain:** the Apple Developer Program costs 99 USD per year [A4].
Without it, a free Personal Team can install on the Owner's own devices, but provisioning profiles "expire 7 days from issuance" and a device holds at most 3 such apps [A3].
Since 2026-04-28, uploads must be built with Xcode 26 or later and the iOS 26 SDK [A9], so every approach needs a current Mac and a yearly toolchain update.

**Distribution for a one-person app:**

- Public App Store: App Review asks for "demo account info (and turn on your back-end service!)" when an app has a login [A1], so the reviewer would need an account on the Owner's single-Owner backend, or a demo mode approved in advance.
  Account deletion in the app is only required if the app supports account creation [A1].
- TestFlight internal testing: up to 100 App Store Connect users, Beta App Review is tied to external testers, and builds expire after 90 days [A5], so the Owner re-uploads at least every 90 days.
- Ad Hoc: up to 100 registered devices per product family per membership year [A7].
- Mac outside the Mac App Store: Developer ID signing plus notarization; the page describes no App Review step [A8].

**System features:** widgets are built with SwiftUI [A21] and Siri or Shortcuts actions with App Intents [A22], so every approach needs some Swift for them.
An extension shares the sign-in token with its app through a keychain access group [A23] and only needs one small capture endpoint on the API.

## Not verified

- Whether HTML drag and drop, which the current UI uses for manual sorting [R1], works on an iPhone inside WKWebView; test this before choosing a wrapper.
- Whether App Review would accept a Capacitor or Tauri build of ProductivityPad under guideline 4.2; only the guideline wording was checked.
- Whether the "iPhone apps on Apple silicon Macs" setting is available for internal TestFlight groups; Apple's page describes it per tester group without saying [A6].
- The exact origin of a Tauri app on iOS; the docs give `<scheme>://localhost` for macOS and Linux and say iOS serves from the `localhost` domain [T3].
- How Kotlin Multiplatform apps receive APNs pushes, and how long Ad Hoc provisioning profiles stay valid; neither was checked.
- The effort ratings are judgment, not measured.

## Sources

Apple:

- [A1] App Store Review Guidelines, sections 2.1, 2.5.2, 4.2, 4.8, 5.1.1(v): https://developer.apple.com/app-store/review/guidelines/
- [A2] Apple Developer Program License Agreement, section 3.3.1(B) Executable Code: https://developer.apple.com/support/terms/apple-developer-program-license-agreement/
- [A3] Choosing a Membership: https://developer.apple.com/support/compare-memberships/
- [A4] Apple Developer Program, what's included: https://developer.apple.com/programs/whats-included/
- [A5] TestFlight overview: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/
- [A6] Test iPhone and iPad apps on Macs with Apple silicon: https://developer.apple.com/help/app-store-connect/test-a-beta-version/test-iphone-and-ipad-apps-on-macs-with-apple-silicon/
- [A7] Devices overview: https://developer.apple.com/help/account/devices/devices-overview/
- [A8] Signing Mac software with Developer ID: https://developer.apple.com/developer-id/
- [A9] Upcoming requirements: https://developer.apple.com/news/upcoming-requirements/
- [A10] Syncing model data across a person's devices (SwiftData): https://developer.apple.com/documentation/swiftdata/syncing-model-data-across-a-persons-devices
- [A11] SwiftData: https://developer.apple.com/documentation/swiftdata
- [A12] Configuring a multiplatform app: https://developer.apple.com/documentation/xcode/configuring-a-multiplatform-app-target
- [A13] Running your iOS apps in macOS: https://developer.apple.com/documentation/apple-silicon/running-your-ios-apps-in-macos
- [A14] Pushing background updates to your App: https://developer.apple.com/documentation/usernotifications/pushing-background-updates-to-your-app
- [A15] Technical Note TN2277, Networking and Multitasking (archived): https://developer.apple.com/library/archive/technotes/tn2277/_index.html
- [A16] URLSessionWebSocketTask: https://developer.apple.com/documentation/foundation/urlsessionwebsockettask
- [A17] URLSession bytes(for:delegate:): https://developer.apple.com/documentation/foundation/urlsession/bytes(for:delegate:)
- [A18] ASWebAuthenticationSession: https://developer.apple.com/documentation/authenticationservices/aswebauthenticationsession
- [A19] Supporting associated domains: https://developer.apple.com/documentation/xcode/supporting-associated-domains
- [A20] Supporting passkeys: https://developer.apple.com/documentation/authenticationservices/supporting-passkeys
- [A21] Creating a widget extension: https://developer.apple.com/documentation/widgetkit/creating-a-widget-extension
- [A22] App Intents: https://developer.apple.com/documentation/appintents
- [A23] Configuring keychain sharing: https://developer.apple.com/documentation/xcode/configuring-keychain-sharing
- [A24] Use Safari web apps on Mac: https://support.apple.com/en-us/104996
- [A25] Preventing insecure network connections: https://developer.apple.com/documentation/security/preventing-insecure-network-connections
- [A26] SFAuthenticationSession (deprecated, "Use ASWebAuthenticationSession instead"): https://developer.apple.com/documentation/safariservices/sfauthenticationsession

Capacitor:

- [C1] Capacitor documentation (v9): https://capacitorjs.com/docs
- [C2] Capacitor iOS documentation: https://capacitorjs.com/docs/ios
- [C3] Capacitor support policy: https://capacitorjs.com/docs/main/reference/support-policy
- [C4] Capacitor for Vue: https://capacitorjs.com/solution/vue
- [C5] Capacitor configuration: https://capacitorjs.com/docs/config
- [C6] Capacitor storage guide: https://capacitorjs.com/docs/guides/storage
- [C7] CapacitorHttp: https://capacitorjs.com/docs/apis/http
- [C8] Capacitor push notifications: https://capacitorjs.com/docs/apis/push-notifications
- [C9] capacitor-community/electron README: https://github.com/capacitor-community/electron

Tauri:

- [T1] What is Tauri: https://v2.tauri.app/start/
- [T2] Webview versions: https://v2.tauri.app/reference/webview-versions/
- [T3] Configuration reference (`useHttpsScheme`, iOS and macOS `minimumSystemVersion`): https://v2.tauri.app/reference/config/
- [T4] App Store distribution: https://v2.tauri.app/distribute/app-store/
- [T5] Official plugins and platform table: https://github.com/tauri-apps/plugins-workspace
- [T6] Draft pull request "feat(push): push notifications plugin": https://github.com/tauri-apps/plugins-workspace/pull/2066
- [T7] Mobile plugin development: https://v2.tauri.app/develop/plugins/develop-mobile/
- [T8] Tauri 2.0 stable release: https://v2.tauri.app/blog/tauri-20/

Flutter and Kotlin:

- [F1] Flutter supported deployment platforms: https://docs.flutter.dev/reference/supported-platforms
- [F2] Flutter offline-first support: https://docs.flutter.dev/app-architecture/design-patterns/offline-first
- [F3] Flutter web renderers: https://docs.flutter.dev/platform-integration/web/renderers
- [K1] Kotlin Multiplatform and Compose Multiplatform supported platforms: https://kotlinlang.org/docs/multiplatform/supported-platforms.html
- [K2] Compose Multiplatform native distributions: https://kotlinlang.org/docs/multiplatform/compose-native-distribution.html
- [K3] Room for Kotlin Multiplatform: https://developer.android.com/kotlin/multiplatform/room

Other toolkits:

- [O1] NativeScript-Vue: https://nativescript-vue.org/
- [O2] NativeScript documentation: https://docs.nativescript.org/
- [O3] .NET MAUI supported platforms: https://learn.microsoft.com/en-us/dotnet/maui/supported-platforms
- [O4] Electron documentation: https://www.electronjs.org/docs/latest/

Protocols, standards and sync:

- [P1] PowerSync client SDKs: https://docs.powersync.com/client-sdks/overview
- [P2] automerge-swift: https://github.com/automerge/automerge-swift
- [P3] Zero documentation index: https://zero.rocicorp.dev/llms.txt
- [P4] Swift OpenAPI Generator: https://github.com/apple/swift-openapi-generator
- [P5] tRPC documentation: https://trpc.io/docs/
- [P6] The Idempotency-Key HTTP Header Field (Internet-Draft): https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
- [P7] RFC 9562, Universally Unique IDentifiers: https://www.rfc-editor.org/rfc/rfc9562
- [P8] Figma, Realtime editing of ordered sequences: https://www.figma.com/blog/realtime-editing-of-ordered-sequences/
- [P9] MCP specification 2026-07-28, Authorization: https://modelcontextprotocol.io/specification/latest/basic/authorization
- [P10] RFC 8252, OAuth 2.0 for Native Apps: https://www.rfc-editor.org/rfc/rfc8252
- [P11] W3C Web Authentication Level 3: https://www.w3.org/TR/webauthn-3/
- [P12] WHATWG Fetch Standard, CORS protocol: https://fetch.spec.whatwg.org/#http-cors-protocol

This repository:

- [R1] `ProductivityPad_v3_redesign.html`: dates and ids (lines 399 to 402), phone breakpoint (line 295), drag and drop (lines 715 to 717): https://github.com/jnsklck/task-management-system/blob/494012034e3d3d8b82b50c0e4ba8c72629bba33e1b4ddfa0e1b5cd29ef19cd22/ProductivityPad_v3_redesign.html#L399-L402
- [R2] Same file, whole-state save to `localStorage` (lines 429 and 433): https://github.com/jnsklck/task-management-system/blob/494012034e3d3d8b82b50c0e4ba8c72629bba33e1b4ddfa0e1b5cd29ef19cd22/ProductivityPad_v3_redesign.html#L429-L433
- [R3] Same file, manual order by array splice (line 730): https://github.com/jnsklck/task-management-system/blob/494012034e3d3d8b82b50c0e4ba8c72629bba33e1b4ddfa0e1b5cd29ef19cd22/ProductivityPad_v3_redesign.html#L730

[A1]: https://developer.apple.com/app-store/review/guidelines/
[A2]: https://developer.apple.com/support/terms/apple-developer-program-license-agreement/
[A3]: https://developer.apple.com/support/compare-memberships/
[A4]: https://developer.apple.com/programs/whats-included/
[A5]: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/
[A6]: https://developer.apple.com/help/app-store-connect/test-a-beta-version/test-iphone-and-ipad-apps-on-macs-with-apple-silicon/
[A7]: https://developer.apple.com/help/account/devices/devices-overview/
[A8]: https://developer.apple.com/developer-id/
[A9]: https://developer.apple.com/news/upcoming-requirements/
[A10]: https://developer.apple.com/documentation/swiftdata/syncing-model-data-across-a-persons-devices
[A11]: https://developer.apple.com/documentation/swiftdata
[A12]: https://developer.apple.com/documentation/xcode/configuring-a-multiplatform-app-target
[A13]: https://developer.apple.com/documentation/apple-silicon/running-your-ios-apps-in-macos
[A14]: https://developer.apple.com/documentation/usernotifications/pushing-background-updates-to-your-app
[A15]: https://developer.apple.com/library/archive/technotes/tn2277/_index.html
[A16]: https://developer.apple.com/documentation/foundation/urlsessionwebsockettask
[A17]: https://developer.apple.com/documentation/foundation/urlsession/bytes(for:delegate:)
[A18]: https://developer.apple.com/documentation/authenticationservices/aswebauthenticationsession
[A19]: https://developer.apple.com/documentation/xcode/supporting-associated-domains
[A20]: https://developer.apple.com/documentation/authenticationservices/supporting-passkeys
[A21]: https://developer.apple.com/documentation/widgetkit/creating-a-widget-extension
[A22]: https://developer.apple.com/documentation/appintents
[A23]: https://developer.apple.com/documentation/xcode/configuring-keychain-sharing
[A24]: https://support.apple.com/en-us/104996
[A25]: https://developer.apple.com/documentation/security/preventing-insecure-network-connections
[A26]: https://developer.apple.com/documentation/safariservices/sfauthenticationsession
[C1]: https://capacitorjs.com/docs
[C2]: https://capacitorjs.com/docs/ios
[C3]: https://capacitorjs.com/docs/main/reference/support-policy
[C4]: https://capacitorjs.com/solution/vue
[C5]: https://capacitorjs.com/docs/config
[C6]: https://capacitorjs.com/docs/guides/storage
[C7]: https://capacitorjs.com/docs/apis/http
[C8]: https://capacitorjs.com/docs/apis/push-notifications
[C9]: https://github.com/capacitor-community/electron
[T1]: https://v2.tauri.app/start/
[T2]: https://v2.tauri.app/reference/webview-versions/
[T3]: https://v2.tauri.app/reference/config/
[T4]: https://v2.tauri.app/distribute/app-store/
[T5]: https://github.com/tauri-apps/plugins-workspace
[T6]: https://github.com/tauri-apps/plugins-workspace/pull/2066
[T7]: https://v2.tauri.app/develop/plugins/develop-mobile/
[T8]: https://v2.tauri.app/blog/tauri-20/
[F1]: https://docs.flutter.dev/reference/supported-platforms
[F2]: https://docs.flutter.dev/app-architecture/design-patterns/offline-first
[F3]: https://docs.flutter.dev/platform-integration/web/renderers
[K1]: https://kotlinlang.org/docs/multiplatform/supported-platforms.html
[K2]: https://kotlinlang.org/docs/multiplatform/compose-native-distribution.html
[K3]: https://developer.android.com/kotlin/multiplatform/room
[O1]: https://nativescript-vue.org/
[O2]: https://docs.nativescript.org/
[O3]: https://learn.microsoft.com/en-us/dotnet/maui/supported-platforms
[O4]: https://www.electronjs.org/docs/latest/
[P1]: https://docs.powersync.com/client-sdks/overview
[P2]: https://github.com/automerge/automerge-swift
[P3]: https://zero.rocicorp.dev/llms.txt
[P4]: https://github.com/apple/swift-openapi-generator
[P5]: https://trpc.io/docs/
[P6]: https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
[P7]: https://www.rfc-editor.org/rfc/rfc9562
[P8]: https://www.figma.com/blog/realtime-editing-of-ordered-sequences/
[P9]: https://modelcontextprotocol.io/specification/latest/basic/authorization
[P10]: https://www.rfc-editor.org/rfc/rfc8252
[P11]: https://www.w3.org/TR/webauthn-3/
[P12]: https://fetch.spec.whatwg.org/#http-cors-protocol
[R1]: https://github.com/jnsklck/task-management-system/blob/494012034e3d3d8b82b50c0e4ba8c72629bba33e1b4ddfa0e1b5cd29ef19cd22/ProductivityPad_v3_redesign.html#L399-L402
[R2]: https://github.com/jnsklck/task-management-system/blob/494012034e3d3d8b82b50c0e4ba8c72629bba33e1b4ddfa0e1b5cd29ef19cd22/ProductivityPad_v3_redesign.html#L429-L433
[R3]: https://github.com/jnsklck/task-management-system/blob/494012034e3d3d8b82b50c0e4ba8c72629bba33e1b4ddfa0e1b5cd29ef19cd22/ProductivityPad_v3_redesign.html#L730
