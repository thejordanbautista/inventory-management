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

In a second terminal in the same frontend directory, use `npm run android` with an Android SDK and emulator or device. For iOS, install Xcode and CocoaPods, run `(cd ios && NO_FLIPPER=1 pod install)`, then `npm run ios`. The optional Flipper debugger is unnecessary for checkout. The entry point is `index.js` and the booth screen is `app.js`. Earlier screens under `src/screens` and the experimental backend are separate prototypes.

## Try a sale

1. Open Add. Give each individual piece a unique tag, name and asking price. Enter its cost for accurate gross profit. A blank cost counts as zero.
2. In Stock, search for a tag or name and add pieces to the cart. Adjust the sale price for each piece as needed.
3. Collect payment separately. Choose a method and record the sale once. The app records inventory and revenue together. It never charges a card or sends a payment.
4. Review Today or All time in Sales. Today follows the phone's local calendar. Gross profit is recorded revenue minus item costs, before fees and taxes. Voiding a full receipt returns its pieces to stock. Handle refunds separately.
5. Close and reopen the app. Stock and saved receipts persist. Unfinished carts are temporary.

## Back up and restore

In Sales, share the JSON export to a private location you control. It contains stock, costs and receipts. On a fresh installation, open Sales before entering any stock, paste the complete JSON, review the counts and confirm. A restore cannot merge or replace existing records. Verify the totals on the new phone before retiring the old one.

The ledger stores integer cents in a versioned AsyncStorage snapshot. Writes run in sequence within one app instance. This is local storage without automatic backups or multi-device sync. Removing the app can erase its data. Keep payment credentials and customer details out of the ledger.

## Before a real event

Test adding, selling, voiding, restarting and restoring on the actual booth device while offline. Verify that a private export can be recovered. Review the remaining React Native dependency advisories and test large inventories against device storage limits before relying on the app for a full event.
