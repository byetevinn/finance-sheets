import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { base, accepted, totals } from "./model.mjs";

const issueLink = (i) =>
  "[#" +
  i.number +
  "](https://github.com/byetevinn/finance-sheets/issues/" +
  i.number +
  ")";
const escape = (s) => s.replaceAll("|", "\\|").replaceAll("\n", " ");
export function markdown(plan) {
  const t = totals(plan),
    map = new Map(plan.items.map((i) => [i.number, i]));
  const lines = [
    "# Roadmap — Finance Sheets",
    "",
    "Gerado pela configuração versionada. [Governança](governance/roadmap-governance.md) · [MVP histórico](governance/mvp-v1.0.md) · [Roadmap mestre #" +
      plan.config.master +
      "](https://github.com/byetevinn/finance-sheets/issues/" +
      plan.config.master +
      ").",
    "",
    "**v1.0.0 concluída em 08/12/2026:** 13/13 issues, 54/54 SP, [release MIT histórica](https://github.com/byetevinn/finance-sheets/releases/tag/v1.0.0).",
    "",
    "**Evolução:** " +
      t.acceptedIssues +
      "/" +
      t.issues +
      " entregas, " +
      t.acceptedSp +
      "/" +
      t.sp +
      " SP. **Histórico total:** " +
      t.done +
      "/" +
      t.scope +
      " SP (" +
      ((t.done / t.scope) * 100).toFixed(2).replace(".", ",") +
      "%). Escopo e estimativas revisáveis; sem prazo artificial.",
    "",
    "| Versão | Objetivo | Entregas | SP aceitos / total |",
    "| --- | --- | ---: | ---: |",
  ];
  for (const v of plan.config.versions) {
    const rows = v.issues.map((n) => map.get(n));
    lines.push(
      "| [v" +
        v.version +
        "](https://github.com/byetevinn/finance-sheets/milestone/" +
        v.milestone +
        ") | " +
        v.objective +
        " | " +
        rows.filter(accepted).length +
        "/" +
        rows.length +
        " | " +
        rows.filter(accepted).reduce((s, i) => s + i.sp, 0) +
        "/" +
        rows.reduce((s, i) => s + i.sp, 0) +
        " |",
    );
  }
  lines.push(
    "",
    "## Entregas e dependências",
    "",
    "| Issue | Entrega | Versão | SP | Prioridade | Status | Bloqueada por |",
    "| --- | --- | --- | ---: | --- | --- | --- |",
  );
  for (const i of plan.items.filter((r) => r.counted)) {
    lines.push(
      "| " +
        issueLink(i) +
        " | " +
        escape(i.title) +
        " | v" +
        i.version +
        " | " +
        i.sp +
        " | " +
        i.priority +
        " | " +
        i.status +
        " | " +
        (i.blockedBy.map((n) => "#" + n).join(", ") || "—") +
        " |",
    );
  }
  lines.push(
    "",
    "## Fora do denominador",
    "",
    "| Issue | Entrega | Status |",
    "| --- | --- | --- |",
  );
  for (const i of plan.items.filter((r) => !r.counted && !r.maintenance))
    lines.push(
      "| " + issueLink(i) + " | " + escape(i.title) + " | " + i.status + " |",
    );
  const maintenance = plan.config.maintenance ?? [];
  if (maintenance.length) {
    lines.push(
      "",
      "## Manutenção (fora do denominador)",
      "",
      "Correções sem peso e sem alteração do histórico, em patches próprios ou incorporadas à versão funcional (" +
        t.done +
        "/" +
        t.scope +
        " SP). A entrega original permanece registrada; o aceite funcional é registrado após homologação do proprietário.",
      "",
      "| Versão | Issue | Entrega | Status |",
      "| --- | --- | --- | --- |",
    );
    for (const v of maintenance)
      for (const n of v.issues) {
        const i = map.get(n);
        lines.push(
          "| [v" +
            v.version +
            "](https://github.com/byetevinn/finance-sheets/milestone/" +
            v.milestone +
            ")" +
            (v.incorporated ? " (incorporada)" : "") +
            " | " +
            issueLink(i) +
            " | " +
            escape(i.title) +
            " | " +
            i.status +
            " |",
        );
      }
  }
  lines.push(
    "",
    "## Indicadores",
    "",
    "![Burnup](governance/roadmap-burnup.svg)",
    "",
    "![Burndown](governance/roadmap-burndown.svg)",
    "",
    "Somente observações reais. Nenhuma linha ideal, previsão de velocidade ou histórico retroativo. Acompanhamento operacional #77 não bloqueia o roadmap.",
    "",
  );
  return lines.join("\n");
}
export function chart(plan, mode) {
  const points = plan.config.snapshots;
  const max = Math.max(...points.map((p) => p.scope)),
    x = (i) => 60 + (points.length === 1 ? 0 : (i / (points.length - 1)) * 600),
    y = (v) => 220 - (v / max) * 170;
  const series =
    mode === "burnup"
      ? [
          {
            label: "Escopo",
            color: "#64748b",
            values: points.map((p) => p.scope),
          },
          {
            label: "Aceitos",
            color: "#047857",
            values: points.map((p) => p.done),
          },
        ]
      : [
          {
            label: "Restantes",
            color: "#4338ca",
            values: points.map((p) => p.scope - p.done),
          },
        ];
  const lines = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 280" role="img" aria-label="Roadmap ' +
      mode +
      '">',
    '<rect width="720" height="280" fill="#f8fafc"/>',
    '<g font-family="system-ui, sans-serif" font-size="12" fill="#334155">',
    '<text x="60" y="25" font-size="16" font-weight="600">' +
      (mode === "burnup"
        ? "Burnup — SP aceitos e escopo"
        : "Burndown — SP restantes") +
      "</text>",
    '<path d="M60 50 V220 H660" fill="none" stroke="#94a3b8"/>',
  ];
  for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
    const value = Math.round(max * fraction);
    lines.push(
      '<path d="M60 ' + y(value) + ' H660" stroke="#e2e8f0"/>',
      '<text x="12" y="' + (y(value) + 4) + '">' + value + "</text>",
    );
  }
  for (const [k, s] of series.entries()) {
    if (points.length > 1)
      lines.push(
        '<polyline fill="none" stroke="' +
          s.color +
          '" stroke-width="2" points="' +
          s.values.map((v, i) => x(i) + "," + y(v)).join(" ") +
          '"/>',
      );
    for (const [i, v] of s.values.entries())
      lines.push(
        '<circle cx="' +
          x(i) +
          '" cy="' +
          y(v) +
          '" r="4" fill="' +
          s.color +
          '"/>',
      );
    lines.push(
      '<text x="' +
        (340 + k * 160) +
        '" y="43" fill="' +
        s.color +
        '">' +
        s.label +
        ": " +
        s.values.at(-1) +
        " SP</text>",
    );
  }
  lines.push('<text x="60" y="242">' + points[0].date + "</text>");
  if (points.length > 1)
    lines.push('<text x="585" y="242">' + points.at(-1).date + "</text>");
  lines.push(
    '<text x="60" y="265">' +
      (points.length === 1
        ? "Baseline observada; série insuficiente para tendência."
        : "Observações registradas; sem projeção de prazo.") +
      "</text>",
    "</g>",
    "</svg>",
    "",
  );
  return lines.join("\n");
}
export function render(plan) {
  writeFileSync(resolve(base, "../roadmap.md"), markdown(plan));
  for (const mode of ["burnup", "burndown"])
    writeFileSync(resolve(base, "roadmap-" + mode + ".svg"), chart(plan, mode));
}
export function checkCharts(plan) {
  for (const mode of ["burnup", "burndown"]) {
    if (
      readFileSync(resolve(base, "roadmap-" + mode + ".svg"), "utf8") !==
      chart(plan, mode)
    )
      throw new Error("Gráfico desatualizado: " + mode);
  }
}
