/**
 * Tests for the typed execute-command payload boundary and its shared fixtures.
 */

import { describe, expect, it } from 'vitest';
import { segmentsFromAlignmentSidecar } from '../utils/alignmentSidecar';

import { StructuredPayloadDecodeError } from '../effectBoundary';
import {
    decodeAvailableDatabaseList,
    decodeFormattedBulletLine,
    decodeParticipantEntryList,
    decodeScopedFindMatchList,
    decodeSpeakerInfoList,
    decodeUtteranceInfoList,
    parseAlignmentSidecarDocument,
} from '../lsp/executeCommandPayloads';

describe('execute-command payload decoders', () => {
    /**
     * Guards: speaker and participant JSON fields decode to their semantic records.
     * Kind: wire
     * Not a type: external arrays and participant field names enter as unknown JSON.
     * State: exact in-memory payload values, with no browser, disk or process state.
     * Concurrency: none, synchronous admission is local to each payload.
     */
    it('decodes structured speaker and participant payloads', () => {
        expect(decodeSpeakerInfoList([
            { code: 'CHI', name: 'Child', role: 'Target_Child' },
            { code: 'MOT', name: 'Mother', role: 'Mother' },
        ])).toEqual([
            { code: 'CHI', name: 'Child', role: 'Target_Child' },
            { code: 'MOT', name: 'Mother', role: 'Mother' },
        ]);

        expect(decodeParticipantEntryList([
            {
                line: 3,
                fields: {
                    language: 'eng',
                    corpus: 'Example',
                    speaker: 'CHI',
                    age: '2;03',
                    sex: 'male',
                    group: '',
                    ses: '',
                    role: 'Target_Child',
                    education: '',
                    custom: '',
                },
            },
        ])).toEqual([
            {
                line: 3,
                fields: {
                    language: 'eng',
                    corpus: 'Example',
                    speaker: 'CHI',
                    age: '2;03',
                    sex: 'male',
                    group: '',
                    ses: '',
                    role: 'Target_Child',
                    education: '',
                    custom: '',
                },
            },
        ]);
    });

    /**
     * Guards: chat operation and database JSON fields retain their wire mapping.
     * Kind: wire
     * Not a type: server payloads include control characters, null corpus types and numeric positions.
     * State: exact in-memory payload values, with no browser, disk or process state.
     * Concurrency: none, synchronous admission is local to each payload.
     */
    it('decodes structured chat-op payloads', () => {
        expect(decodeFormattedBulletLine({
            bullet: ' \u0015 100_200 \u0015',
            new_line: '*CHI:\t',
        })).toEqual({
            bullet: ' \u0015 100_200 \u0015',
            new_line: '*CHI:\t',
        });

        expect(decodeUtteranceInfoList([
            { line: 10, speaker: 'CHI', has_cod: false },
            { line: 12, speaker: 'MOT', has_cod: true },
        ])).toEqual([
            { line: 10, speaker: 'CHI', has_cod: false },
            { line: 12, speaker: 'MOT', has_cod: true },
        ]);

        expect(decodeScopedFindMatchList([
            {
                line: 4,
                character: 8,
                length: 6,
                tier: 'mor',
                speaker: 'CHI',
                line_text: '%mor:\tpro|I v|want n|cookie',
            },
        ])).toEqual([
            {
                line: 4,
                character: 8,
                length: 6,
                tier: 'mor',
                speaker: 'CHI',
                line_text: '%mor:\tpro|I v|want n|cookie',
            },
        ]);

        expect(decodeAvailableDatabaseList([
            {
                path: '/Users/Shared/CLAN/lib/kideval/eng_toyplay_db.cut',
                language: 'eng',
                corpus_type: 'toyplay',
                display_name: 'ENG (toyplay)',
            },
            {
                path: '/Users/Shared/CLAN/lib/kideval/jpn_db.cut',
                language: 'jpn',
                corpus_type: null,
                display_name: 'JPN',
            },
        ])).toEqual([
            {
                path: '/Users/Shared/CLAN/lib/kideval/eng_toyplay_db.cut',
                language: 'eng',
                corpus_type: 'toyplay',
                display_name: 'ENG (toyplay)',
            },
            {
                path: '/Users/Shared/CLAN/lib/kideval/jpn_db.cut',
                language: 'jpn',
                corpus_type: null,
                display_name: 'JPN',
            },
        ]);
    });

    /**
     * Guards: server string errors fail structured payload admission with their text.
     * Kind: wire
     * Not a type: a server error is an external string instead of the requested record array.
     * State: exact in-memory payload values, with no browser, disk or process state.
     * Concurrency: none, synchronous admission is local to each payload.
     */
    it('throws when a structured payload arrives as a string error', () => {
        expect(() => decodeSpeakerInfoList('Speaker error: Document not found')).toThrow(
            'Speaker error: Document not found',
        );
        expect(() => decodeParticipantEntryList('Participant error: Failed to parse document')).toThrow(
            'Participant error: Failed to parse document',
        );
    });

    /**
     * Guards: a numeric corpus type is rejected before database presentation.
     * Kind: wire
     * Not a type: external discovery JSON can violate the nullable string field.
     * State: exact in-memory payload values, with no browser, disk or process state.
     * Concurrency: none, synchronous admission is local to each payload.
     */
    it('wraps malformed structured objects in a tagged decode error', () => {
        expect(() => decodeAvailableDatabaseList([
            {
                path: '/Users/Shared/CLAN/lib/kideval/eng.cut',
                language: 'eng',
                corpus_type: 12,
                display_name: 'ENG',
            },
        ])).toThrow(StructuredPayloadDecodeError);
    });

    /**
     * Guards: Current sidecar bytes admit native start/end timing and refuse malformed ranges,
     *   unsupported versions, reversed intervals and nonrepresentable media offsets.
     * Kind: wire
     * Not a type: SidecarTiming privately carries ordered safe offsets after admission. Exact
     *   external JSON and the policy of dropping a malformed utterance still need observation.
     * State: Pure wire values exercise the real decoder and playback projection without I/O.
     * Concurrency: None. Each input and admitted response is privately owned.
     */
    it('admits current producer timing and refuses malformed utterances', () => {
        const utterance = {
            utterance_index: 0, speaker: 'CHI',
            range: { start: { line: 5, character: 0 }, end: { line: 5, character: 8 } },
            timing: { start_ms: 100, end_ms: 240 },
        };
        const wire = { schema_version: 2, uri: 'file:///sample.cha', utterances: [utterance] };
        expect(parseAlignmentSidecarDocument('Parse error')).toBeNull();
        expect(parseAlignmentSidecarDocument({ utterances: [] })).toBeNull();
        expect(parseAlignmentSidecarDocument({ ...wire, schema_version: 1 })).toBeNull();
        expect(segmentsFromAlignmentSidecar(parseAlignmentSidecarDocument(wire))).toEqual([
            { line: 5, beg: 100, end: 240 },
        ]);
        for (const malformed of [
            { ...utterance, range: { start: { line: 5, character: 0 } } },
            ...[
                { start_ms: 240, end_ms: 100 },
                { start_ms: -1, end_ms: 100 },
                { start_ms: 1.5, end_ms: 100 },
                { start_ms: 1, end_ms: Number.MAX_SAFE_INTEGER + 1 },
            ].map(timing => ({ ...utterance, timing })),
        ]) {
            const decoded = parseAlignmentSidecarDocument({ ...wire, utterances: [malformed, utterance] });
            expect(segmentsFromAlignmentSidecar(decoded)).toEqual([{ line: 5, beg: 100, end: 240 }]);
        }
    });
});
