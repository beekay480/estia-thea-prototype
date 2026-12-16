# Updating the tracker from a new debtors ageing

Agreed with Brian, 16 Dec 2026. Follow this every time a new Shockproof debtors ageing PDF arrives.

1. Back up the current `debtors` collection (db_list as_file) before changing anything.
2. Read the ageing and extract every account: account code, name, bucket amounts (180, 150, 120, 90, 60, 30, Current) and Balance. Check the bucket totals and the grand total against the ageing's Totals line.
3. Replace the debtors list in full: delete every existing record and load every account from the new ageing. The new ageing is the only source of accounts and amounts. Accounts no longer on the ageing are not kept and are not marked Paid.
4. Keep the category and the responsible person (owner) of each account, matched by account code. Nothing else is carried over.
5. New accounts (account code not seen before) get no owner. List them for Brian so he can give each one a category and a responsible person. Every account needs both.
6. Check to the cent: the total owing, and the totals by category, by person and by country, must all equal the ageing's grand total.
7. Report back: the new grand total, short term (Current to 90 days), older than 90 days, accounts added, accounts dropped, and new accounts that need an owner.

Leave Brian's own spellings alone: Bevan, Uppington FC, FECOFA.
