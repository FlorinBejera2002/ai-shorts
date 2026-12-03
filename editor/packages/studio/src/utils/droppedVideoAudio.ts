import { t } from "../i18n/translate";
import { buildProjectApiPath } from "./projectRouting";

/** Probe the actual streams; an unavailable probe must not silently mute the import. */
export async function resolveDroppedVideoAudio(
  projectId: string,
  assetPath: string,
): Promise<boolean> {
  try {
    const response = await fetch(
      buildProjectApiPath(projectId, `/media/metadata?path=${encodeURIComponent(assetPath)}`),
      { signal: AbortSignal.timeout(20_000) },
    );
    if (response.ok) {
      const body: unknown = await response.json();
      if (body && typeof body === "object" && "metadata" in body) {
        const metadata = body.metadata;
        if (
          metadata &&
          typeof metadata === "object" &&
          "hasAudio" in metadata &&
          typeof metadata.hasAudio === "boolean"
        ) {
          return metadata.hasAudio;
        }
      }
    }
  } catch {
    // Keep a single actionable message for HTTP, probe, timeout and network failures.
  }
  throw new Error(t("media.audioProbeFailed"));
}
