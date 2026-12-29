# A guest confirms their email with a code before an account is opened

## Context
A guest checking out was signed in to a new account under whatever email they typed, so someone
could open an account under another person's address.

## Choice
Checkout emails a 6-digit code, and the account is opened only once it is typed back
(`src/lib/email-code.ts`, table `email_codes`).

## Why a code, not a link
The guest's cart lives in their browser or app. A code is typed where the cart is, so it works
the same on the website and in the app, with no cart to store and no link that a mail scanner
could open. The limits (five tries, a few codes an hour) make guessing impractical.

Guest checkout now needs working email (`SMTP_URL`, or `SMTP_HOST` and the parts that go with it).
