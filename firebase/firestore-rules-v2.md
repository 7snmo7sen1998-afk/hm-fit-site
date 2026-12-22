# Firestore rules for HMFit v2 (paste into the LIVE rules)

Get the live rules first (Firebase console > Firestore > Rules); the copy in the hm7-fit repo is older. Keep its `isAdmin()`, `isOwner(uid)`, `signedIn()` helpers.
After publishing, test in the Rules Playground with: a free user, a paid user, Hassan, and a staff email.

## 1. Helpers (add next to isAdmin)
```
function myEmail() { return request.auth.token.email.lower(); }
function isStaff() { return signedIn() && exists(/databases/$(database)/documents/staff/$(myEmail())); }
function can(p) { return isAdmin() || (isStaff() && p in get(/databases/$(database)/documents/staff/$(myEmail())).data.perms); }
function paid(uid) { let u = get(/databases/$(database)/documents/users/$(uid)).data;
  return u.get('subUntil', 0) > request.time.toMillis() && u.get('blocked', false) == false; }
```

## 2. Server-only subscription fields (users can't write them)
```
function subFields() {
  return ['subUntil', 'blocked', 'trialEnds', 'measUnlockUntil', 'actNote', 'plan', 'storeEvent', 'storeEventAt', 'storeStore', 'adminNote', 'actBy'];
}
```
In `match /users/{uid}`: change `isAdmin()` in get / update / list to `can('users')` (get also `can('chats')`), and allow `can('pay')` to update (payment approval).

## 3. Coach chat: paid subscribers only (either plan)
```
match /chats/{uid} {
  allow get: if isOwner(uid) || can('chats');
  allow list: if can('chats');
  allow create: if isOwner(uid) && paid(uid)
    && request.resource.data.keys().hasOnly(['name', 'email', 'lastAt', 'lastText', 'unreadAdmin', 'unreadUser']);
  allow update: if can('chats') || (isOwner(uid) && paid(uid)
    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['lastAt', 'lastText', 'unreadAdmin', 'unreadUser', 'name', 'email']));
  allow delete: if isAdmin();
  match /messages/{msgId} {
    allow read: if isOwner(uid) || can('chats');
    allow create: if (isOwner(uid) && paid(uid)
        && request.resource.data.from == 'user'
        && request.resource.data.text is string
        && request.resource.data.text.size() > 0 && request.resource.data.text.size() <= 1000
        && request.resource.data.keys().hasOnly(['from', 'text', 'at']))
      || (can('chats') && request.resource.data.from == 'admin');
    allow update, delete: if isAdmin();
  }
}
```
(The app also hides the chat from free users; the rule makes it hold even if someone edits the app.)

## 4. Admin team
```
match /staff/{email} {
  allow read: if isAdmin() || (signedIn() && myEmail() == email);
  allow write: if isAdmin();
}
```
Permissions are section keys: home, chats, users, pay, offers, content, texts, marketing. Settings and team stay owner-only.

## 5. Settings the app reads without sign-in
```
match /config/{doc} {
  allow read: if true;
  allow write: if isAdmin()
    || (doc == 'content' && can('content'))
    || ((doc == 'langs' || doc.matches('lang_.*') || doc.matches('exdesc_.*')) && can('texts'))
    || (doc == 'annc' && can('marketing'));
}
match /giftCodes/{code} { allow read, write: if can('offers'); }
match /payreq/{id}      { allow read, update: if can('pay') || isOwner(id); allow create: if isOwner(id); allow delete: if isAdmin(); }
match /reviews/{id}     { allow read: if true; allow write: if can('marketing'); }
match /feedback/{id}    { allow read: if can('marketing'); allow create: if signedIn(); allow update, delete: if can('marketing'); }
match /mail/{id}        { allow read, write: if false; }
```
If the live rules already have blocks for payreq / reviews / feedback, merge the `can(...)` parts into them instead of adding a second block.
