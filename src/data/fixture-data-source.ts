import type { DataSource } from "./data-source";

export const fixtureDataSource: DataSource = {
  async getSnapshot() {
    return {
      people: [],
      debts: [],
      debtGroups: [],
      agreements: [],
      installments: [],
      receipts: [],
      payables: [],
      payments: [],
      events: [],
      participants: [],
      expenses: [],
      splits: [],
      settlements: [],
      history: [],
    };
  },
};
