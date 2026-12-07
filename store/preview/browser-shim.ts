// Stand-in for `wxt/browser` in the store-image harness: fake storage and messaging.
const notebooks = [
  { id: 'q3', title: 'Q3 planning', emoji: '📈', sourceCount: 4 },
  { id: 'research', title: 'Product research', emoji: '🔬', sourceCount: 12 },
  { id: 'interviews', title: 'Customer interviews', emoji: '🎙️', sourceCount: 31 },
  { id: 'reading', title: 'Reading list', emoji: '📚', sourceCount: 9 },
  { id: 'hiring', title: 'Hiring 2027', emoji: '🧑‍💼', sourceCount: 7 },
  { id: 'launch', title: 'Launch retro', emoji: '🚀', sourceCount: 5 },
];
const store: Record<string, unknown> = { recentNotebookIds: ['q3'] };

export const browser = {
  runtime: {
    id: 'store-preview',
    sendMessage: async (m: { type: string }) => ({ ok: true, data: m.type === 'listNotebooks' ? notebooks : true }),
  },
  storage: {
    local: {
      get: async (k: string) => ({ [k]: store[k] }),
      set: async (o: Record<string, unknown>) => Object.assign(store, o),
    },
  },
};
