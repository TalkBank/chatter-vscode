# Custom LSP RPC Contracts

**Status:** Current
**Last modified:** 2026-11-16

The active client consumes nine custom `workspace/executeCommand` endpoints
from Chatter's standalone `talkbank-lsp`. `src/lsp/executeCommandClient.ts`
owns their closed command list and typed facade. Runtime responses are decoded
by `src/lsp/executeCommandPayloads.ts` before feature code consumes them.

## Request and response ownership

```mermaid
sequenceDiagram
    participant Feature as Editor feature
    participant Client as Typed command client
    participant Server as talkbank-lsp
    participant Model as Chatter model
    Feature->>Client: showDependencyGraph(uri, position)
    Client->>Server: workspace/executeCommand
    Server->>Model: current document analysis
    Model-->>Server: tiers and alignment evidence
    Server-->>Client: dot or unavailable response
    Client-->>Feature: decoded discriminated result
```

The graph response is `{kind: "dot", source: string}` or
`{kind: "unavailable", reason: string}`. The feature handles these variants
before opening Graphviz presentation.

## Current endpoint surface

| Command | Arguments | Consumed result |
| --- | --- | --- |
| `talkbank/showDependencyGraph` | URI, LSP position | `dot` or `unavailable` union |
| `talkbank/getAlignmentSidecar` | URI | Alignment envelope and utterance timing subset |
| `talkbank/getParticipants` | URI | Participant-entry list |
| `talkbank/formatIdLine` | `IdLineFields` | Formatted header string |
| `talkbank/getSpeakers` | URI | Speaker-info list |
| `talkbank/filterDocument` | `{uri, speakers}` | Filtered transcript string |
| `talkbank/getUtterances` | URI | Utterance-info list |
| `talkbank/formatBulletLine` | `{prev_ms, current_ms, speaker}` | Formatted line and cursor data |
| `talkbank/scopedFind` | `ScopedFindRequest` | Match list |

The current server registers the same names from its closed
`ExecuteCommandName` enum. The real VS Code host journey checks their
registration through `vscode-languageclient` and consumes graph and sidecar
responses from the selected executable. A fixture comparison within the
TypeScript suite checks the client declaration independently.

## Sidecar playback admission

The current sidecar envelope has `schema_version` 2. Playback consumes each
utterance's index, speaker, optional editor range and optional timing. The timing
wire object contains `start_ms` and `end_ms`. Its admitted `SidecarTiming` owner
retains ordered, nonnegative offsets within JavaScript's safe integer range and
exposes branded millisecond values. Private construction closes the typed route
from a raw or reversed interval into playback.

```mermaid
flowchart TD
    wire[Unknown sidecar RPC bytes] --> envelope[Admit schema 2 and utterance fields]
    envelope --> timing{Timing present?}
    timing -->|yes| admit[Admit ordered safe millisecond bounds]
    admit --> ready[Immutable SidecarTiming]
    admit -->|refused| discard[Drop malformed utterance]
    timing -->|absent| unavailable[Retain unavailable timing]
    ready --> range{Editor range present?}
    range -->|yes| segment[Create playback segment]
    range -->|absent| omit[Withhold playback segment]
    unavailable --> omit
```

Native producer/consumer qualification feeds the actual media-reference response
from Chatter's framed stdio server through this decoder and requires both exact
playback segments. The earlier decoder required a `skip` member that the server
never emitted, dropping every timed utterance. That obsolete field and its
consumer branch are retired. Reversed and malformed timing are refused at
admission, so playback uses the retained bounds directly. Malformed rows are
excluded while valid neighboring rows survive, and a null timing remains genuine
absence. Unsupported envelope versions are refused.

The sidecar's `main_units` sequence belongs to MOR positions. Other relationship
arrays retain their own domain indices. This playback adapter consumes ranges
and terminal timing. Media loading, audio output and graphical editor playback
retain their own qualification journeys.

## Document and edit boundaries

URI-only requests operate on the server's current synchronized buffer. Standard
positions use UTF-16 coordinates. Graphs and sidecars describe a document
snapshot, and callers must account for edits while their requests are pending.
The current graph/media UI has no explicit response revision identity, so
stale presentation during such edits remains a qualification question.

The speaker filter opens a separate document containing the returned text.
Formatting, quick fixes and rename use the standard LSP editing interfaces.
The server admits writer operations against its document and parse-health
contracts. Review returned edits before saving.

## Composed analysis methods

`ClanClient` consumes typed custom methods on `chatter-clan-lsp`.

| Method | Request | Response |
| --- | --- | --- |
| `clan/capabilities` | No parameters | Command names and required prompt kinds |
| `clan/analyze` | `{target, analysis}` | `{data, sources}` |
| `clan/databases` | `{directory}` | Available database metadata |

A document target is `{kind: "document", uri, version}`. A directory target is
`{kind: "directory", uri}`. Each analysis variant owns its required input, such
as `second_file` for RELY and `template_file` for SCRIPT. The server rejects
unknown commands and fields. Normative variants carry an optional `comparison`
with a path and filter.

Each source identity carries its URI, editor version or explicit disk origin,
and BLAKE3 source digest. The server consumes revision completion before
responding. `ClanResult` binds editor sources to their dispatch-time document
objects and versions and checks them at presentation. Cancellation uses the
standard LSP request token. The bounded worker retains its permit until it exits.

## Errors and qualification

Transport and decoding failures have tagged error types. The shared presenter
shows analysis transport, admission and decoding failures explicitly. A server-side unavailable graph
is represented by the response union.

Run the [host journey](../developer/testing.md) with an explicit server binary.
Record the server hash/source identity and editor version. The journey covers
client synchronization, a versioned repair and custom RPC consumption. Webview
rendering, playback and multi-document responsiveness have their own observable
acceptance boundaries.


## Diagram theme ownership

The book observes mdBook's resulting root CSS class and initializes Mermaid for
that light or dark theme. A change in color polarity reloads the rendered diagram
owner. Sidebar changes and same-polarity theme choices reuse it. This shares
Chatter's class-observer implementation and avoids assumptions about menu IDs.
The book workflows pin mdBook 0.5.4 and mdbook-mermaid 0.17.1 to the qualified
Chatter toolchain. Native browser qualification checks both diagram themes and
runtime exceptions separately from the link build.
