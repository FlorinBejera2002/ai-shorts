import { buildProjectApiPath } from "../utils/projectRouting";
import { studioFileContentVersion, studioWriteHeaders } from "../utils/studioFileVersion";

/** One file's optimistic version. A failed write never advances the base. */
export class CaptionOverrideFile {
  private version: string | null | undefined;
  private writable = false;
  private readonly url: string;

  constructor(projectId: string) {
    this.url = buildProjectApiPath(projectId, "/files/caption-overrides.json");
  }

  async read(): Promise<string | null> {
    this.writable = false;
    const response = await fetch(this.url);
    if (response.status === 404) {
      this.version = null;
      return null;
    }
    if (!response.ok) throw new Error(`Could not load caption overrides: HTTP ${response.status}`);
    const data: unknown = await response.json();
    if (
      typeof data !== "object" ||
      data === null ||
      !("content" in data) ||
      typeof data.content !== "string"
    ) {
      throw new Error("Invalid caption override response");
    }
    this.version = response.headers.get("ETag") ?? (await studioFileContentVersion(data.content));
    return data.content;
  }

  /** Only unlock writes after the caller validates and applies the read. */
  acceptRead(): void {
    this.writable = this.version !== undefined;
  }

  async write(content: string): Promise<void> {
    if (!this.writable || this.version === undefined)
      throw new Error("Load caption overrides before saving");
    const precondition: Record<string, string> =
      this.version === null ? { "If-None-Match": "*" } : { "If-Match": this.version };
    const response = await fetch(this.url, {
      method: "PUT",
      headers: { "Content-Type": "text/plain", ...precondition, ...studioWriteHeaders() },
      body: content,
    });
    if (!response.ok) throw new Error(`Could not save caption overrides: HTTP ${response.status}`);
    this.version = response.headers.get("ETag") ?? (await studioFileContentVersion(content));
  }
}
