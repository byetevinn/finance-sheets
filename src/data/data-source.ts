import type { FinancialSnapshot } from "../domain/financial-snapshot";

export interface DataSource {
  getSnapshot(): Promise<FinancialSnapshot>;
}
