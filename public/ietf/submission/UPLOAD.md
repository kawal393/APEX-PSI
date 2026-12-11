# `draft-singh-psi-agent-04` — filed and posted

**Status 11 December 2026. The registry has posted it.**
Submission **173934** passed the datatracker's submission checks — idnits
returned no errors — and its author approved it on 10 December 2026. The
registry's document record names revision **04**, 21 pages, expiring
13 June 2027, and it serves our bytes at
<https://www.ietf.org/archive/id/draft-singh-psi-agent-04.txt>.

## What the registry is holding

`submission/draft-singh-psi-agent-04.txt` and
`public/ietf/draft-singh-psi-agent-04.txt` are the same bytes, and they are
the bytes the registry posted.

```
sha256  fd5db7373bac3a401a7512008a57efe904f43eeb95335c14e77df18191d1a56c
bytes   50634      lines 1175      pages 21      LF endings
```

Read the served copy back:

```
curl -s https://www.ietf.org/archive/id/draft-singh-psi-agent-04.txt | sha256sum
```

It must print the digest above. The served copy is the file, byte for byte.
The registry's document record was read back on 11 December 2026: revision
04, this text, 21 pages, dated 10 December 2026 and expiring 13 June 2027.

Submission page:
<https://datatracker.ietf.org/submit/status/173934/>

The datatracker's landing page for the series is
<https://datatracker.ietf.org/doc/draft-singh-psi-agent/>. Its revision list is
a cached render and may still name the `-03` for a while; the API record and
the archive URL above are the surfaces that carry the current revision.

## The approval that landed

The approval email went to `kawaljeet.singh3008@gmail.com` — the Author's
Address in the document, the same inbox that approved the `-01`, the `-02`
and the `-03`. The click moved the submission from *Awaiting Approval from
Previous Version Authors* to posted, and the registry then announced it to
the `draft-singh-psi-agent` mailing list.

Do not edit the file now. The registry holds these bytes; a different file is a
different submission, and a new revision would need a new submission and a new
approval.

## Why there is a `-04` at all

The `-04` adds one section to the `-03` and corrects nothing in it, as its
own first section says. Section 7 maps the records of an agent audit trail —
agent identity, authorising principal, action class, and outcome — onto the
statements of the profile, and defines the sealing of such records into a
PSI ledger and their independent verification there. Appendix A profiles
one implementation of the statements as an agent run envelope behind a
gateway, from the public demonstration of 4 December 2026. The statements,
the envelope, and the verification procedure of the `-03` are unchanged,
and the `-03` stays in this repository, byte for byte, correctly recorded
in `public/ietf/draft-singh-psi-agent-03.identity.json`.

The `-04` was filed a day before its guards were. On 10 December 2026 the
filed bytes were placed in this repository; on 11 December the prose
source, the fingerprint file, and the draft's own layout rules followed,
so the bytes are now guarded the way the earlier revisions' are. The
prose is the source: `drafts/ietf/draft-singh-psi-agent-04.prose.txt` is
the text; the published `.txt` is the layout of it. This revision's pages
follow the flow of the filed copy — a page fills, and the break falls
where the full page ends — under rules the layout script records from the
filed bytes themselves, and one check stands over the flow: the Trust's
License Notice and the copyright line must each sit whole on one page,
and in these bytes both sit on page 2. The registry's checker ends a
paragraph at a form feed, so a License Notice across a page break would
stop being the Trust's paragraph — the failure that cancelled the first
`-03` (submission 172442) with *"there's a paragraph with a matching
beginning"*.

```
node scripts/ietf-plaintext-layout.mjs            rebuild the artifact
node scripts/ietf-plaintext-layout.mjs --check    fail if it is stale
node scripts/ietf-draft-audit.mjs                  the word-by-word audit
```

Both run on every push in CI (`npm run check:ietf-draft` and
`npm run check:ietf-audit`). The first asks whether the bytes are well
formed. The second asks whether the words are right — and now also reads the
copy that surrounds them: the public surfaces that carry this draft
must name this revision, must carry this digest, must not carry the digest of
a superseded one, and must not call a filed draft one that is not filed. That
is the check that would have caught the site serving the 6 November text on
the morning the `-03` was posted.

## The dates

The registry computed the expiry from the document date: dated 10 December
2026, expiring 13 June 2027 — 185 days, the same rule the filed `-01`,
`-02` and `-03` followed. One date in the draft is deliberately not its
own: the novelty statement in Section 1.1 is carried from the `-03`
unchanged and speaks as at 15 November 2026, the `-03`'s date. The
fingerprint file records that date and says why, and the audit holds the
statement in the draft against the record — a disagreement nobody
recorded fails the build, and so does a novelty date after the document
date.

## What a filed draft is, and is not

A filing shows that this text was submitted under the Author's Address on
that date. It is not an RFC standards-track document, not an approval, not a legal opinion, and
not a statement that anything the draft describes is true.
