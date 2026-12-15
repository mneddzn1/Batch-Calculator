# PRODUCT.md: CR8 Batch Calculator

**1. One sentence:** For small-batch makers of CR8 (a sugar-free functional energy drink made in Egypt for gym-goers, gamers and students), this product helps turn "amount per bottle" into an exact, rounded-up shopping list for any batch size, so a production run never stops halfway because an ingredient ran out.

**2. Core loop:** Choose how many 500 ml bottles to make → type the amount of each ingredient per bottle → read the "Buy" column → buy the ingredients → make the batch → come back next time with a new bottle count (saved amounts load automatically).

**3. Must-have features:**
- Bottle count and per-bottle amounts (mg, g, kg, ml, L) turn into exact batch totals.
- Shopping-friendly rounding that always rounds **up**, plus an adjustable waste/spill % (overage).
- Private by design: no recipe ships in the code; amounts are saved only in the user's own browser (localStorage).
- One-click "Copy shopping list" to paste into WhatsApp or notes, plus print.

**4. Not now:**
- Ingredient prices and cost-per-bottle.
- Supplier links or ordering.
- User accounts, cloud sync or sharing recipes between devices.
- Nutrition labels, dosage advice or health claims.
- Arabic interface.

**5. Done when:** The calculator is live at a public URL (GitHub Pages or Vercel), the automated tests pass (`node --test`), and 3 real people (for example a gym friend, a gamer friend and a student friend who make or plan drinks) have used it to make a shopping list for a real batch size.
