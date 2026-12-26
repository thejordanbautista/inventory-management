/* global document, location */
import React from 'react';
import {createRoot} from 'react-dom/client';
import App from '../app.js';
import {ledger} from '../src/ledger';
import inventory from '../../../../examples/rack.csv';
import memory from './memory';

async function start() {
  const demo = ledger(memory);
  for (const [sku, name, price, cost, payment] of [
    ['A1', 'Corduroy Cap', '25', '8', 'Cash'],
    ['A2', 'Varsity Jacket', '95', '35', 'Venmo'],
    ['A3', 'Ringer Tee', '30', '10', 'Card'],
  ]) {
    await demo.commit({type: 'add', sku, name, price, cost});
    await demo.commit({
      type: 'sell',
      lines: [{sku, price}],
      payment,
      bundle: '',
      cash: '',
    });
  }
  await demo.commit({type: 'import', text: inventory});
  createRoot(document.getElementById('root')).render(<App />);
  document.getElementById('reset').onclick = () => location.reload();
}
start();
