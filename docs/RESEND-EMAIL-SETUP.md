# ViewingDesk — Resend email invites (founder setup)

Status checked 16 Dec 2026: code sends via Resend only when BOTH
`RESEND_API_KEY` and `ALERT_FROM_EMAIL` are set server-side. Neither exists
in the Vercel `viewingdesk` project yet, so production invites are manual
copy-link only. Manual **Copy invite link** always remains as fallback,
including when email is configured but the provider rejects/fails.

Do NOT paste the API key in chat, GitHub, or any `NEXT_PUBLIC_` variable.

## 1. Resend account + sending domain (blocker: domain)

1. Create/sign in at https://resend.com with your own email.
2. Domains → Add domain. Use a domain you own. Recommended once purchased:
   `mail.northstaystudio.com` (subdomain keeps main-domain mail separate).
   - No domain yet = production email cannot be verified. Resend's
     `onboarding@resend.dev` sender only delivers to the Resend account
     owner's own email — fine for a smoke test, NOT for inviting teammates.
3. Add the DNS records Resend shows (DKIM TXT/CNAME, SPF TXT/MX, optional
   DMARC) at the registrar/DNS host exactly as shown. Wait until Resend
   shows the domain **Verified** (minutes to a few hours).

## 2. API key

Resend → API Keys → Create: name `viewingdesk-production`, permission
**Sending access**, restricted to the verified domain if offered.
Copy it once into Vercel (next step) — never into chat or code.

## 3. Vercel environment variables

Vercel → team → project **viewingdesk** → Settings → Environment Variables.
Add for **Production** (and Preview only if you want preview invites emailed):

- `RESEND_API_KEY` = the key from step 2 (mark Sensitive)
- `ALERT_FROM_EMAIL` = `ViewingDesk <invites@mail.northstaystudio.com>`
  (address must be on the verified domain; adjust to your domain)

Then Deployments → latest production → Redeploy (env changes need a new
deployment). No code change or migration is needed.

## 4. Verify honestly (do not claim before this passes)

1. Dashboard → Team → invite your own second email as Agent.
2. Success = UI note "Invitation email sent." AND email arrives (check spam)
   AND Resend → Logs shows Delivered.
3. Open link signed in as the invited email → accept → member appears with
   correct role/agency.
4. Resend (new link) → new email arrives, old link rejected.
5. Revoke a pending invite → link rejected.
6. Fallback check: Copy invite link still works regardless of email state.

If UI says "Email provider did not accept the message", check Resend Logs
(common: unverified domain, from-address not on verified domain, key
restricted to another domain), fix, then use Resend (new link).

## Behaviour in code

- Both env vars missing/partial → `manual_copy_link`, nothing emailed,
  invite still created, copy-link shown.
- Provider accepts → `email_sent`. Provider rejects/errors → invite still
  created, `email_failed_copy_link`, copy-link shown. Email failure never
  breaks invitation creation.
- Invite links: 14-day expiry, single-use, email-matched acceptance.
- Email bodies/tokens are never logged server-side.
