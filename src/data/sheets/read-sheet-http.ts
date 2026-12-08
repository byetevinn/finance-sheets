export class SheetsReadError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "SheetsReadError";
  }
}

export async function readJson(
  url: string,
  token: string,
  maxBytes: number,
): Promise<unknown> {
  let response: Response | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
    } catch {
      throw new SheetsReadError("Sheets network request failed");
    }
    if (
      response.ok ||
      ![429, 500, 502, 503, 504].includes(response.status) ||
      attempt === 2
    )
      break;
    if (response.body) await response.body.cancel();
    await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
  }
  if (!response?.ok)
    throw new SheetsReadError(
      `Sheets request failed (${response?.status ?? "network"})`,
      response?.status,
    );
  const length = response.headers.get("content-length");
  if (length && Number(length) > maxBytes)
    throw new SheetsReadError("Sheets response exceeds byte limit");
  if (!response.body) throw new SheetsReadError("Invalid Sheets response");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new SheetsReadError("Sheets response exceeds byte limit");
      }
      text += decoder.decode(next.value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof SheetsReadError) throw error;
    throw new SheetsReadError("Invalid Sheets response");
  }
}
