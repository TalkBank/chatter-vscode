import { describe, expect, it } from 'vitest';
import { AlignmentSidecarDocument, SidecarTiming } from '../lsp/executeCommandPayloads';
import { segmentsFromAlignmentSidecar } from '../utils/alignmentSidecar';

function timing(bounds: { readonly start_ms: number; readonly end_ms: number }): SidecarTiming {
    const admitted = SidecarTiming.admit(bounds);
    if (admitted === null) {
        throw new Error('sidecar timing fixture admission failed');
    }
    return admitted;
}

describe('segmentsFromAlignmentSidecar', () => {
    /**
     * Guards: Unavailable sidecars preserve the caller fallback decision.
     * Kind: policy
     * Not a type: Null is a legal absence outcome. Playback must preserve that outcome at its consumer boundary.
     * State: Pure typed payloads carry admitted immutable timing and genuine optional metadata.
     * Concurrency: None. Each case owns its payload and segment array.
     */
    it('returns null when no sidecar payload is available', () => {
        expect(segmentsFromAlignmentSidecar(null)).toBeNull();
    });

    /**
     * Guards: Admitted sidecar timing selects the exact two playback lines and intervals.
     * Kind: policy
     * Not a type: SidecarTiming privately admits ordered representable bounds. Mapping those bounds and editor line numbers into playback segments remains presentation policy.
     * State: Pure typed payloads carry admitted immutable timing and genuine optional metadata.
     * Concurrency: None. Each case owns its payload and segment array.
     */
    it('builds segments from utterance timing and range lines', () => {
        const payload: AlignmentSidecarDocument = {
            schema_version: 2,
            uri: 'file:///tmp/sample.cha',
            utterances: [
                {
                    utterance_index: 0,
                    speaker: 'CHI',
                    range: { start: { line: 5, character: 0 }, end: { line: 5, character: 20 } },
                    timing: timing({ start_ms: 100, end_ms: 240 }),
                },
                {
                    utterance_index: 1,
                    speaker: 'MOT',
                    range: { start: { line: 7, character: 0 }, end: { line: 7, character: 18 } },
                    timing: timing({ start_ms: 260, end_ms: 410 }),
                },
            ],
        };

        expect(segmentsFromAlignmentSidecar(payload)).toEqual([
            { line: 5, beg: 100, end: 240 },
            { line: 7, beg: 260, end: 410 },
        ]);
    });

    /**
     * Guards: Missing editor ranges and genuinely absent timing withhold playback while complete rows survive.
     * Kind: policy
     * Not a type: Timing admission guarantees ordered bounds. Missing range or timing remains a legal source observation whose playback policy must be exercised.
     * State: Pure typed payloads carry admitted immutable timing and genuine optional metadata.
     * Concurrency: None. Each case owns its payload and segment array.
     */
    it('ignores incomplete timing rows but keeps valid rows', () => {
        const payload: AlignmentSidecarDocument = {
            schema_version: 2,
            uri: 'file:///tmp/incomplete.cha',
            utterances: [
                {
                    utterance_index: 0,
                    speaker: 'CHI',
                    range: null,
                    timing: timing({ start_ms: 0, end_ms: 10 }),
                },
                {
                    utterance_index: 1,
                    speaker: 'CHI',
                    range: { start: { line: 2, character: 0 }, end: { line: 2, character: 1 } },
                    timing: null,
                },
                {
                    utterance_index: 3,
                    speaker: 'CHI',
                    range: { start: { line: 4, character: 0 }, end: { line: 4, character: 1 } },
                    timing: timing({ start_ms: 60, end_ms: 90 }),
                },
            ],
        };

        expect(segmentsFromAlignmentSidecar(payload)).toEqual([
            { line: 4, beg: 60, end: 90 },
        ]);
    });

    /**
     * Guards: An admitted empty document yields an empty available playback list.
     * Kind: policy
     * Not a type: An empty document and unavailable sidecar are distinct legal outcomes. The consumer must preserve available emptiness.
     * State: Pure typed payloads carry admitted immutable timing and genuine optional metadata.
     * Concurrency: None. Each case owns its payload and segment array.
     */
    it('returns empty segment list for valid sidecar with no timing rows', () => {
        const payload: AlignmentSidecarDocument = {
            schema_version: 2,
            uri: 'file:///tmp/empty.cha',
            utterances: [],
        };

        expect(segmentsFromAlignmentSidecar(payload)).toEqual([]);
    });
});
