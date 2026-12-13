<!-- shortcut-drift/1 -->
# Search shortcuts

before.html → after.html · chromium 153.0.8010.12

**8 regressions · 0 fixed · 0 existing · 0 errors · 0 unmapped · 20 passed**

| Case | Layout | Key | Position | Before | After | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Open search | Italian | "/" | Shift + Digit7 | Pass · #search · canceled | Fail (focus, prevented) · #home | regression |
| Open search (other key) | Italian | "-" | Slash | Pass · #home | Fail (focus, prevented) · #search · canceled | regression |
| Open search | German | "/" | Shift + Digit7 | Pass · #search · canceled | Fail (focus, prevented) · #home | regression |
| Open search (other key) | German | "-" | Slash | Pass · #home | Fail (focus, prevented) · #search · canceled | regression |
| Open search | French (Legacy, AZERTY) | "/" | Shift + Period | Pass · #search · canceled | Fail (focus, prevented) · #home | regression |
| Open search (other key) | French (Legacy, AZERTY) | "!" | Slash | Pass · #home | Fail (focus, prevented) · #search · canceled | regression |
| Open search | Spanish (Spain) | "/" | Shift + Digit7 | Pass · #search · canceled | Fail (focus, prevented) · #home | regression |
| Open search (other key) | Spanish (Spain) | "-" | Slash | Pass · #home | Fail (focus, prevented) · #search · canceled | regression |

Synthetic DOM events only. Physical keyboard behavior, native text insertion and system shortcuts remain unverified.
