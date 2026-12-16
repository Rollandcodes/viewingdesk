# Greek (Ελληνικά) Native-Review Pack — Stage 3.9
Status: **pending native review — not reviewed.** Reviewer: native Greek speaker, ideally Cyprus-based, familiar with real-estate terms (Republic of Cyprus market).
Scope found in code (16 Dec 2026): Greek UI copy is minimal — language labels + one WhatsApp reply template. The dashboard/enquiry form UI itself is English; selecting Ελληνικά sets lead language and the reply template, it does not translate the interface. Do not market a "Greek interface" until translated + reviewed.

## Strings to review
| # | Location | Current Greek | English intent | Reviewer correction | OK? |
|---|---|---|---|---|---|
|1|lib/agency.mjs, Dashboard, enquire form, homepage|Ελληνικά|Greek (language name)|||
|2|lib/core.mjs reply template|Γεια σας {name}, ευχαριστούμε για το αίτημά σας για {area}. Ο προϋπολογισμός σας είναι €{budget}/μήνα. Θέλετε να κλείσετε προβολή;|Hello {name}, thank you for your enquiry about {area}. Your budget is €{budget}/month. Would you like to book a viewing?|||

## Reviewer questions
1. Is "προβολή" the correct Cyprus term for a property viewing, or is "επίσκεψη/ξενάγηση" preferred?
2. Formality: is Γεια σας + plural verbs right for an agency-to-tenant WhatsApp message?
3. "αίτημά σας για {area}" — natural when {area} is a place name (e.g. Λεμεσός/Limassol, possibly Latin script)?
4. Budget phrasing for sale enquiries (template says /μήνα = per month; sale variant needed?).
5. Any wording that reads as machine-translated or mainland-only?

## Sign-off (fill after review)
Reviewer name/qualification: ____  Date: ____  Strings approved/corrected: ____
Until signed: homepage/FAQ must keep "flagged for native-speaker review" wording (already present).
