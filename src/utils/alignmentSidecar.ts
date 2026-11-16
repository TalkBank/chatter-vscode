import { Segment } from './bulletParser';
import { AlignmentSidecarDocument } from '../lsp/executeCommandPayloads';

/**
 * Convert an LSP alignment sidecar payload to media playback segments.
 *
 * Returns `null` when no sidecar payload is available so callers can safely
 * select its existing timing-text fallback.
 */
export function segmentsFromAlignmentSidecar(payload: AlignmentSidecarDocument | null): Segment[] | null {
    if (payload === null) {
        return null;
    }

    const segments: Segment[] = [];
    for (const utterance of payload.utterances) {
        const line = utterance.range?.start.line;
        const timing = utterance.timing;
        if (line === undefined || timing === null) {
            continue;
        }

        segments.push({
            line,
            beg: timing.start_ms,
            end: timing.end_ms,
        });
    }

    return segments;
}
