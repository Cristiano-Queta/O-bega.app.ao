# Security Summary

**Reviewed Files**: 15
**Issues Resolved**: 4

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unsanitized HTML | `index.html` | 32–52 | The boot error fallback built HTML with `root.innerHTML` and only escaped `<` and `>`, leaving `&`, `"`, and `'` unescaped alongside an inline `onclick` attribute. | Medium | Fixed | Replaced `innerHTML` with `document.createElement`, `textContent`, and `addEventListener('click', ...)`, so error messages can never be interpreted as HTML or scripts. |
| Outbound URL Validation | `src/components/DockerAlgoView.tsx`, `src/game/state.ts` | 123–222, 349–429 | External API connectors only checked `startsWith('https://')`, allowing loopback, private, link-local, or credentialed URLs (such as `https://localhost`, `https://127.0.0.1`, or `https://169.254.169.254`) to be stored or fetched. | Medium | Fixed | Added a shared `isSafeExternalHttpsUrl` validator blocking non-HTTPS schemes, embedded credentials, bare/local hostnames, private IPv4/IPv6 ranges, and link-local/metadata addresses across container creation, state sanitization, pre-fetch checks, and redirected response URLs, with a clear inline error message and bounded cache size. |
| Database Rule URL Validation | `firestore.rules` | 196–201 | `isValidDockerContainer` accepted any string up to 200 characters for `externalUrl`, allowing malformed or non-HTTPS values to be persisted in `config/docker`. | Low | Fixed | Tightened `isValidDockerContainer` to require a valid dotted `https://` URL format while rejecting literal loopback, private, and link-local hosts. |
| Invalid Balance Handling | `src/App.tsx` | 227–236 | `Math.max(0, Number(d.walletKz) ?? prev.profile.walletKz)` could pass `NaN` into live profile state when a field was missing or non-numeric, because `??` does not catch `NaN`. | Low | Fixed | Guarded `walletKz` and `begaCoins` updates with `Number.isFinite(...)` before clamping so invalid values safely preserve the previous balance. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Dependency Audit | `package.json`, `bun.lock` | Audited 446 installed packages with `bun audit` — 0 known vulnerabilities reported. |
| Secrets & API Keys | `firebase-applet-config.json`, `src/` | No hardcoded private keys, server tokens, or credentials exist in the codebase; the Firebase web config contains only public client identifiers protected by server-side rules. |
| Authentication & Admin Access | `src/game/firebaseRepo.ts`, `firestore.rules` | Uses Google Sign-In (`signInWithPopup`) with verified email enforcement (`email_verified == true`) for standard writes and administrator privileges. The admin route is hidden from public navigation and enforced on the server by `firestore.rules`. |
| Database Access Control & Validation | `firestore.rules`, `firebase-blueprint.json` | Default-deny catch-all at the root; strict field allowlists (`hasAll` / `hasOnly` / `affectedKeys().hasOnly`), ID format validation (`isValidId`), immutable ownership/timestamp fields, server timestamps (`request.time`), and zero ESLint findings from `@firebase/eslint-plugin-security-rules`. |
| Personal Data Isolation | `firestore.rules` | Player profiles (`/users/{userId}`), algorithm signals (`/users/{userId}/signals`), and orders (`/orders/{orderId}`) restrict reads and writes to the record owner or a verified administrator. |
| Order State Protection | `firestore.rules` | Once an order reaches `entregue`, non-administrators cannot reopen or alter its status. |
| Safe Rendering | `index.html`, `src/` | Zero occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval`, `new Function`, `window.alert`, `window.open`, or `window.prompt` across active code. |
| External Fetch Resilience | `src/components/DockerAlgoView.tsx` | External API test calls enforce a 3-second `AbortController` timeout, a 60-second in-memory TTL cache capped at 30 entries, and a 400-character preview cap. |
| Rules Note | `firestore.rules` | Cooperative game counters on `/items/{itemId}` (`salesCount` and `searchHits`) allow signed-in players to apply bounded positive increments (+20 / +5) directly because the app runs without a dedicated backend server; review if strict server-side accounting is needed in the future. |

### Housekeeping Notes
- Unused legacy storefront files from an earlier version (`Header.tsx`, `ProductCard.tsx`, `ProductModal.tsx`, `CartDrawer.tsx`, `OrdersView.tsx`, `Footer.tsx`, `ProductVisual.tsx`, `src/types.ts`, `src/utils/format.ts`, `src/data/catalog.ts`) are no longer imported anywhere in the active game and can be removed whenever desired.
- Legacy unused fields/helpers (`adminPassHash`, `sha256Hex` in `src/game/state.ts`) are no longer referenced because authentication now uses Firebase Google Sign-In.

## PoC Verification

### Unsanitized Boot Error HTML Injection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized HTML Rendering |
| Impact | Medium |
| Affected File | `index.html:32-52` |
| Test Scenario | `window.dispatchEvent(new ErrorEvent('error', { message: '<img src=x onerror=alert(1)>' }))` before React mounts |

#### How It Was Fixed
Replaced string-concatenated `root.innerHTML` assembly and inline `onclick` with DOM API construction (`document.createElement`), plain text assignment (`textContent`), and `addEventListener('click', ...)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | The error string `<img src=x onerror=alert(1)>` arrives at `showBootError(msg)` | Input captured as string `safe` |
| 2 | `para.textContent = safe` assigns the text directly to a text node at `index.html:42` | Browser renders literal characters without parsing HTML tags or attributes |
| 3 | Button click handler is attached via `btn.addEventListener('click', ...)` at `index.html:47` | No inline event handler attribute exists |

#### Conclusion
**Fix Verified** - Untrusted error strings can only render as plain text and cannot inject markup or run scripts during startup failures.

### Private & Loopback External API URLs

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted Outbound Request Target |
| Impact | Medium |
| Affected File | `src/game/state.ts:349-429`, `src/components/DockerAlgoView.tsx:123-222` |
| Test Scenario | Submitting `https://169.254.169.254/latest/meta-data/`, `https://127.0.0.1:8080/admin`, `https://localhost/api`, or `https://user:pass@example.com/data` in the Virtual Docker form or loading it from storage |

#### How It Was Fixed
Created a centralized `isSafeExternalHttpsUrl` helper that parses URLs with `new URL(...)`, requires `https:`, rejects embedded credentials, blocks local/private/link-local/metadata IPv4 and IPv6 hosts, and checks both outgoing requests and redirected `res.url`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Candidate URL enters `handleAddApp` at `src/components/DockerAlgoView.tsx:123` | Trimmed URL checked with `isSafeExternalHttpsUrl` |
| 2 | `parsed.hostname` matches blocked literal/range or `parsed.username` is non-empty at `src/game/state.ts:355-395` | Validator returns `false` |
| 3 | Form halts submission and sets `newExternalUrlError` at `src/components/DockerAlgoView.tsx:125-127` | Container is not added; inline Portuguese warning shown |
| 4 | Even if injected into `localStorage` or Firestore, `sanitizeDockerContainers` (`src/game/state.ts:424`) clears `externalUrl` and `handleTestApi` (`src/components/DockerAlgoView.tsx:177`) aborts before calling `fetch()` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Loopback, private, link-local, credentialed, and non-HTTPS URLs are blocked at form entry, state sanitization, fetch time, and redirect inspection.

### Malformed External URL in Firestore Rules

#### Summary
| Field | Value |
|---|---|
| Issue Type | Permissive Database Rule Field Validation |
| Impact | Low |
| Affected File | `firestore.rules:196-201` |
| Test Scenario | Writing a `config/docker` document where `containers[0].externalUrl` is `"javascript:alert(1)"`, `"http://example.com"`, or `"https://127.0.0.1/status"` |

#### How It Was Fixed
Updated `isValidDockerContainer` to require a dotted `https://` URL regex and explicitly reject `localhost`, `127.*`, `10.*`, `192.168.*`, `169.254.*`, `172.16-31.*`, `0.*`, and `[::1]`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Write request reaches `isValidDockerConfig(request.resource.data)` | Calls `isValidDockerContainer(data.containers[0])` |
| 2 | `externalUrl` fails `matches('^https://[^\\s/@]+(\\.[^\\s/@]+)+(/\\S*)?$')` or matches the private/loopback deny pattern at `firestore.rules:199-200` | Expression evaluates to `false` |
| 3 | Firestore rejects the write with permission denied | **Handled Safely** |

#### Conclusion
**Fix Verified** - Non-HTTPS, malformed, and literal local/private URLs are rejected server-side by `firestore.rules`.

### Non-Numeric Profile Balance Propagating as NaN

#### Summary
| Field | Value |
|---|---|
| Issue Type | Defensive Input Validation |
| Impact | Low |
| Affected File | `src/App.tsx:227-236` |
| Test Scenario | Firestore `users/{uid}` snapshot arrives with `walletKz: undefined` or `begaCoins: "invalid"` |

#### How It Was Fixed
Replaced `Number(d.walletKz) ?? prev.profile.walletKz` with explicit `Number.isFinite(...)` checks prior to clamping with `Math.max(0, ...)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Snapshot callback reads `const nextWallet = Number(d.walletKz)` at `src/App.tsx:227` | Produces `NaN` |
| 2 | `Number.isFinite(nextWallet)` evaluates to `false` at `src/App.tsx:233` | Fallback branch selects `prev.profile.walletKz` |
| 3 | Player balance remains intact instead of displaying `NaN Kz` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Missing or corrupted numeric fields in live profile snapshots can no longer poison wallet or coin balances with `NaN`.
