# Security Specification — O Bega Firestore Rules

## 1. Data Invariants
1. **User Isolation (`users/{userId}`)**: A player can only read, create, and update their own profile document (`userId == request.auth.uid`). Listing `/users` is restricted exclusively to `isAdmin()`.
2. **Algorithm Individuality (`users/{userId}/signals/{signalId}`)**: Signals belong strictly to their parent user (`userId == request.auth.uid && ownerUid == request.auth.uid`), and the parent `/users/{userId}` document must exist.
3. **Marketplace Integrity (`items/{itemId}`)**: Only admins can create/modify/delete official store items (`isPlayerItem == false`). Verified players can only create stall items with `isPlayerItem == true`, `shopId == 'banca'`, and `sellerUid == request.auth.uid`, and can only delete their own items.
4. **Order Privacy & Terminal State (`orders/{orderId}`)**: Orders can only be read/listed by `resource.data.buyerUid == request.auth.uid` or `isAdmin()`. Once an order reaches `status == 'entregue'`, non-admins cannot mutate it.
5. **Admin Configuration (`config/*`, `admins/*`)**: `config/world` and `config/algo` are readable by authenticated users and writable exclusively by `isAdmin()`. The bootstrapped owner email check strictly requires `request.auth.token.email_verified == true`.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and never change on update. `updatedAt` must equal `request.time` on update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on User Create**: User A tries to create `/users/userB` with `uid: "userB"`. -> DENIED.
2. **Shadow Field Injection on User Create**: User A includes `isAdmin: true` in `/users/userA`. -> DENIED (`hasOnly` rejects unknown key).
3. **Wallet Jackpot on Signup**: User A creates `/users/userA` with `walletKz: 999999999`. -> DENIED (`walletKz <= 120000` on create).
4. **Cross-User Signal Read/Write**: User A tries to list `/users/userB/signals` or write `ownerUid: "userB"` inside `/users/userA/signals`. -> DENIED.
5. **Unverified Admin Email Spoof**: Caller with `email: "gildoqueta4@gmail.com"` and `email_verified: false` tries to write `/config/algo`. -> DENIED.
6. **Official Store Item Hijack**: Normal player creates item with `isPlayerItem: false` and `shopId: "burger"`. -> DENIED.
7. **Other Player Stall Delete**: User A attempts to delete `/items/userB-item` (`sellerUid != userA`). -> DENIED.
8. **Invalid Array / Value Poisoning**: Caller passes `keywords` with 50 items or `keywords[0]` as a number or > 40 chars. -> DENIED.
9. **Cross-User Order Scraping**: User A lists `/orders` without `where('buyerUid', '==', userA)` or reads `/orders/userB-order`. -> DENIED.
10. **Terminal Order Reopen**: User A updates `/orders/ord1` from `status: "entregue"` back to `status: "a-caminho"`. -> DENIED.
11. **ID Poisoning Attack**: Caller writes to `/items/` with a 500-char ID or invalid characters (`$bad!id`). -> DENIED (`isValidId`).
12. **Fake Client Timestamp**: Caller creates order with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`. -> DENIED (`createdAt == request.time`).

## 3. Relationship Map
- `users/{userId}` is the Master Source of Truth for player ownership and wallet stats.
- `users/{userId}/signals/{signalId}` derives ownership from parent `users/{userId}` (Master Gate `exists()`).
- `orders/{orderId}` references buyer `users/{buyerUid}` (must exist on create).
- `items/{itemId}` records `sellerUid` (`'admin'` or owner `uid`).
- `admins/{adminUid}` + verified owner email (`gildoqueta4@gmail.com`, `email_verified == true`) is the Master Source of Truth for `isAdmin()`.
