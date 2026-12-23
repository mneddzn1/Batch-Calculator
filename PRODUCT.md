# PRODUCT.md: Batch Calculator

**1. One sentence:** For people who make and sell drinks in small batches, this tool helps them know exactly what to buy for any number of bottles, what the shop trip will cost, and what each bottle really costs to make.

**2. Core loop:** Enter how many bottles to make and the bottle size → type the amount of each ingredient and packaging item per bottle, plus how the shop sells it (pack size and price) → get a shopping list in whole packs with the total cost and cost per bottle → buy and make the batch → next time, just change the bottle count (everything else is remembered).

**3. Must-have features:**
- Any bottle size (250 ml, 330 ml, 1 L…); bottle count × amount per bottle = exact total for every ingredient and packaging item (mg, g, kg, ml, L, pieces), plus a % extra for spills and breakage.
- Tells you how many **whole packs** to buy (e.g. 3 × 250 g bags) and how much will be left over; without a pack size it rounds **up** to easy shopping amounts.
- Shows **money spent at the shop** and **cost per bottle**, so you can set a price that makes a profit.
- Remembers your items, amounts and prices automatically, so next time you only change the bottle count. No sign-up needed for the calculator.
- One click to copy the shopping list (for WhatsApp or notes), or print it.

**Added in version 2:**
- Selling price, profit per bottle, margin and break-even.
- One button that loads realistic demo data.
- Accounts, saved recipes, a price book and batch history.
- Suggested price, other costs, stock, real sales.
- Uploading and downloading recipes, sharing by username, notifications.
- Arabic version.

**4. Not now:**
- Supplier links or online ordering.
- Nutrition labels or health advice.

**5. Done when:** The calculator is live at a public URL, the automated tests pass (`npm test`), and 3 real people who make drinks, juices or smoothies to sell have used it to plan a real batch and found their cost per bottle.
