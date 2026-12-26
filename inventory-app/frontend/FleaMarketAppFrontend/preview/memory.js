// Each preview tab starts fresh. Never connect to the phone's ledger.
const rows = new Map();
export default {
  getItem: async key => rows.get(key) ?? null,
  setItem: async (key, value) => {
    rows.set(key, value);
  },
  removeItem: async key => {
    rows.delete(key);
  },
};
