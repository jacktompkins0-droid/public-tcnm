# Requests: what was asked for, word for word

One file per pull request. Each file holds the request that the pull request came from, copied exactly
as it was typed, so anyone can see what was asked for and when. The rule is in
[AGENTS.md](../../AGENTS.md) under "Record the request".

Name the file `YYYY-MM-DD-HHMM-short-title.md` in Central time, so the folder sorts by date. Get the
stamp with `TZ=America/Chicago date '+%Y-%m-%d-%H%M'`.

## Layout

```markdown
# Short title of what was asked for

- **When:** 2026-12-12 10:34 AM Central
- **Tool:** Claude Code project thread / Grok / session on Michael's Mac / other (name it)
- **Thread:** link to the thread, or "none"
- **Branch:** the branch this work is on
- **Writing check:** passed first time / sent back 2 times / skipped (`Michael:`) / not run (say why)

## Request, word for word

> The first message, exactly as typed. Keep the spelling, capitals and punctuation as they were.

Attached: 3 pictures (or "nothing")

## Earlier versions that were sent back

1. 10:21 AM
   > The first try, exactly as typed.

(Write "None" if the first try passed.)

## Follow-ups that changed the work

- 10:52 AM
  > A later message that changed what was built, exactly as typed.

(Write "None" if there were none.)
```

## Reminders

- Do not fix, shorten or summarize the request. The point is to see the real words.
- Do not guess who typed it. Copy the message as it is, including a `Michael:` at the start if it had one.
- Replace a password, key, phone number or home address with `[removed]`.
- Put the same "Request" words at the top of the pull request description.
