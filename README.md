# More Than Jordans

A single-device checkout for a vintage resale booth. The app starts with empty local stock. No database, account or network connection is needed to record sales after installation.

## Run the app

Use a React Native 0.73 development environment with Node 18 or newer. From the repository root run

```sh
cd inventory-app/frontend/FleaMarketAppFrontend
npm ci --legacy-peer-deps
npm test -- --runInBand --watchman=false
npm start
```

In a second terminal in the same frontend directory, use `npm run android` with an Android SDK and emulator or device. For iOS, install Xcode and CocoaPods, run `(cd ios && NO_FLIPPER=1 pod install)`, then `npm run ios`. The optional Flipper debugger is unnecessary for checkout. The entry point is `index.js` and `app.js` connects the screens under `src/booth` to `src/ledger.js`. Earlier screens under `src/screens` and the experimental backend are separate prototypes.

## At the rack

Use **Add a piece** on the empty rack or **Add** above a stocked rack. Each physical piece has a unique tag, a name and an asking price. Enter the cost to calculate gross profit. A blank cost counts as zero. Optionally expand **Brand, size and type** to record those details. Search across fields with terms like `denim size:L`. The exact size filter keeps XL out of L results.

Tap a piece to edit it. The plus beside its price adds it to the cart. Tap the checkmark to remove it before editing. The app asks for confirmation before deleting a piece. A tag used on any receipt stays in inventory history. If a sale is voided, you can adjust the asking price and optional details while the tag, name and original cost remain locked.

## Add a rack from a spreadsheet

1. Start with the [eight-piece sample](examples/rack.csv) or copy a rectangular range from your spreadsheet, including the header row. Format tags as text to preserve leading zeros.
2. Open **Add a piece** (or **Add** if the rack is stocked), select **Spreadsheet**, then paste the cells or CSV. Include Tag, Name and Price. Cost, Brand, Size and Type are optional. Prices are in dollars. A blank cost counts as zero.
3. Tap **Review pieces** to check the asking total, costs and tags. The sample should show eight pieces totaling $500. Use **Edit rows** to fix a mistake, then confirm the batch.

The importer accepts up to 500 pieces and 262,144 characters at once. Duplicate tags, including sold tags and case variations, are rejected. An invalid row or failed write leaves the inventory unchanged. A spreadsheet adds stock only. Use a private backup to move receipts as well.

## Try a sale

1. Add a $20 shirt and a $40 jacket. Put both in the cart. Adjust individual prices if needed.
2. For a negotiated deal, enter $50 once in **Bundle total**. The preview shows $16.67 and $33.33. The calculation reserves one cent per piece, then distributes the discount proportionally with any leftover cents assigned by largest remainder. The stored receipt uses those same line prices.
3. Choose Cash, Card, Venmo or Other. For cash, entering $60 shows $10 change. A short amount blocks recording. Leaving cash received blank assumes exact payment. Changing the contents or a line price clears the bundle and tender amounts.
4. Collect payment separately. Record the sale once. This app tracks payment and never charges a card or sends money. If you entered a cash amount, the expanded receipt shows the amount received and the change. Customer copies omit those details.
5. In Sales, choose **Today** or **All time** to review receipts. Tap **Payment breakdown** for totals by method. Today follows the phone's local calendar. Gross profit is revenue minus item costs before fees and taxes. Voiding a receipt removes the entire sale from totals and restores its pieces. Handle the refund separately.
6. Tap a receipt to reveal **Share receipt** and **Void**. Use **Share receipt** to send the customer only the receipt number, date, items, negotiated prices, total and payment method. The separate JSON export contains private costs and the entire transaction history.

## Resume an interrupted sale

Once saved on this phone, the cart survives an app restart with its items, negotiated prices and bundle total. Check the payment method again and reenter any cash received. **Clear cart** asks for confirmation and leaves all items in stock.

The cart is separate from inventory backups. If an item is missing or a sale already advanced the receipt number, the app discards the whole stale cart to avoid charging the wrong bundle. When a cart write fails, keep the app open until the sale is complete.

## Back up and restore

In Sales, tap **Back up**, then **Export** and choose a private location you control. It contains stock, costs and receipts. On a fresh installation, tap **Restore a backup** before entering any stock, paste the complete JSON, review the counts and confirm. A restore cannot merge or replace existing records. Verify the totals on the new phone before retiring the old one.

The ledger stores integer cents in a versioned AsyncStorage snapshot. Writes run in sequence within one app instance. This is local storage without automatic backups or multi-device sync. Removing the app can erase its data. Keep payment credentials and customer details out of the ledger.

## Before a real event

Test adding, selling, voiding, restarting and restoring on the actual booth device while offline. Verify that a private export can be recovered. Review the remaining React Native dependency advisories and test large inventories against device storage limits before relying on the app for a full event.
