# Stage 4.7A — AI Market Opportunities: data foundation

Pure calculation module `lib/market-opportunities.mjs` (methodology 4.7A.1).
No migrations, UI, production data or deployment in this stage. Input must be
agency-scoped records (RLS/server filtering stays with existing architecture);
the module never fetches data and never invents metrics. AI may explain
results in later stages; it must not change the numbers.

## Founder decisions applied
- Revenue category renamed **Pipeline Opportunities**; figures labelled
  **Recorded Budget at Risk** — customer-stated budgets only, never actual or
  forecast revenue/commission. Rental (monthly) and sales (total) separate.
- Detection cadence (Stage B): on page load, idempotent by `dedupeKey`,
  manual refresh; no cron.
- Lifecycle permissions (Stage B): owner/manager review/assign/dismiss/resolve;
  agents manage assigned opportunities in permitted scope. Human-set status
  and assignment preserved on re-detection (dedupe key has no period bucket).
- **Evidence Strength** = Strong (sample ≥10) / Moderate (≥5) / Limited (<5).
  Describes evidence quality, not predictive probability.

## Categories, formulas, thresholds
Percentages hidden below denominator 5. Minimum segment demand 2.
Shortage = demand >0 with 0 available, or demand ≥3× available and gap ≥3.

1. **Supply shortages** — town × intent (explicit area normalised to the
   agency's single operating market + explicit rent/buy intent) vs available
   published inventory of matching listing type in that town.
2. **Budget gaps** — intent × budget band (existing `budgetBands`, agency
   currency, mismatched-currency budgets excluded, no FX invention) vs priced
   available inventory in band.
3. **Property type demand** — inferred from linked property only (leads have
   no property_type column); labelled inference, "type not recorded" count
   kept in evidence; never stated preference.
4. **Buyer/rental demand** — intent share shift vs previous period, only when
   both denominators ≥5 and shift ≥15 percentage points.
5. **Inventory performance** — available properties ≥30 days old with zero
   linked enquiries and zero viewings in period.
6. **Pipeline Opportunities** — open (new/contacted) leads, recorded budget,
   waiting ≥48h, no open follow-up; Recorded Budget at Risk summed per intent.

Priority score = category base (30–55) + min(40, signal×2), capped 100;
urgent ≥75, high ≥55, else normal. Every opportunity carries explicit /
inferred / missing evidence split, counts, recommended action, linked
lead/property ids and a stable `dedupeKey`.

## Limitations
Free-text area (unrecognised bucket excluded, counted in `missing`); no lead
property_type; no revenue/commission/closed-value fields; interest outside
ViewingDesk is unrecorded; VD-01 cross-agency isolation still unverified live
(Stage D). Zero/low data returns empty/insufficient states — no sample fallback.
