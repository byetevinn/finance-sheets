import { sheetSchemas } from "../sheets/schema";

export function syntheticResponse(
  url: string,
  tables: { values: unknown[][] }[],
  spreadsheetId = "synthetic-id",
) {
  const request = new URL(url);
  if (!request.pathname.endsWith("/values:batchGet")) {
    return {
      sheets: sheetSchemas.map((schema) => ({
        properties: {
          title: schema.name,
          sheetType: "GRID",
          gridProperties: { rowCount: 2000, columnCount: 32 },
        },
      })),
    };
  }
  const ranges = request.searchParams.getAll("ranges");
  return {
    spreadsheetId,
    valueRanges: ranges.map((range) => {
      const index = sheetSchemas.findIndex((schema) =>
        range.startsWith(`'${schema.name.replaceAll("'", "''")}'!`),
      );
      return { ...tables[index], range };
    }),
  };
}
