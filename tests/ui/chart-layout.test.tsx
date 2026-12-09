import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MonthlyChart } from "../../src/features/dashboard/MonthlyChart";

describe("layout do gráfico (regressão de overflow a 320px)", () => {
  it("o contêiner dimensiona-se por CSS, encolhe e recorta; o gráfico não entra no fluxo", () => {
    const html = renderToString(
      <MonthlyChart
        rows={[]}
        labels={{ title: "t", planned: "p", received: "r", open: "o" }}
        formatValue={String}
        formatTick={String}
        formatMonthTick={String}
        formatMonthLabel={String}
      />,
    );
    const root = /<div role="img"[^>]*class="([^"]*)"/.exec(html)?.[1] ?? "";
    for (const cls of ["relative", "w-full", "min-w-0", "overflow-hidden"])
      expect(root.split(" ")).toContain(cls);
    expect(html).toContain('class="absolute inset-0"');
  });
});
