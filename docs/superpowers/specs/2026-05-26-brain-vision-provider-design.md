# 2026-05-26 Brain Vision Provider Design

## Status

Approved for specification.

## Context

SPA already accepts image and screenshot Leads from capture sources such as Telegram and Clipboard. The current AI Compile path can pass an image as OpenAI-compatible `image_url` content, but provider configuration is still centered on one active text-oriented Brain provider. This creates a product gap:

- DeepSeek and local coding-agent runtimes may be strong text/reasoning paths, but they should not be assumed to understand images.
- Image Leads need OCR, screenshot/UI reading, and visual grounding before normal artifact routing.
- A missing vision capability should be a recoverable configuration state, not a silent low-quality text compile.

The user approved Option A: add an independent Vision Provider. Vision performs image understanding first, then the existing text Brain provider continues SPA reasoning and artifact compilation.

The reference implementation to borrow from is the local Hanmeimei project, which uses SiliconFlow-hosted Qwen vision models through an OpenAI-compatible chat completions API.

## Decision

SPA should add a dedicated `Vision API Provider` configuration and route image understanding through it before text compile.

This provider is separate from the active main `Model API Provider`.

- Main text provider remains responsible for normal text compile, chat, suggestions, and artifact transformation.
- Vision provider is used only for image/screenshot understanding skills.
- Saving the Vision Provider must not disable or replace the active text provider.
- Text-only providers such as DeepSeek should remain valid for the second-stage compile after vision output exists.

## Default Provider And Models

Default provider:

- Provider id: `siliconflow`
- Display name: `SiliconFlow`
- Base URL: `https://api.siliconflow.cn/v1`
- Endpoint shape: OpenAI-compatible `/chat/completions`

Default model:

- `Qwen/Qwen3.6-35B-A3B`

Optional model presets:

- `Qwen/Qwen3-VL-8B-Instruct` for faster/lighter image understanding.
- `Qwen/Qwen3-VL-32B-Instruct` as an alternate higher-capacity candidate.

Default request behavior:

- `temperature: 0`
- `max_tokens: 5000`
- `enable_thinking: false`
- User message content contains an `image_url` part and a text prompt part.
- The model must return JSON only.

## Runtime Flow

### Image Lead Compile

1. Normalize source.
   SPA preserves source, provenance, capture placeholder text, local image asset metadata, and optional user target hint.

2. Vision understand.
   If the Lead has a local image asset, SPA calls the configured Vision Provider. The output is a structured visual packet.

3. Route and transform.
   SPA passes the structured visual packet plus original Lead metadata to the active text Brain provider. This provider decides `follow_up`, `badcase`, `goodcase`, `idea`, or `verification` and creates the lightweight artifact body.

4. Materialize.
   SPA stores the artifact and trace, including both the vision model and text model involved.

### Text Lead Compile

Text-only Leads continue to use the existing active text Brain provider directly. They do not call the Vision Provider.

## Vision Output Contract

The V0 vision packet should be stable and compact:

```json
{
  "schema_version": "spa_vision_understanding.v1",
  "source_modality": "image",
  "visual_description": "",
  "ocr_text": [],
  "ui_or_scene_type": "",
  "visible_entities": [],
  "visible_evidence": [],
  "work_relevance": "",
  "uncertainty": [],
  "recommended_target_hint": "follow_up|badcase|goodcase|idea|verification|null"
}
```

Rules:

- `visual_description` only describes visible content.
- `ocr_text` contains exact readable text only; uncertain OCR should go to `uncertainty`.
- `visible_evidence` should list the visual facts that support downstream interpretation.
- `work_relevance` may explain why the image matters for SPA work memory, but must stay grounded in the visible evidence.
- `recommended_target_hint` is advisory only. The text compile stage makes the final artifact decision.

## Prompt Requirements

The vision prompt should:

- Treat the image as primary evidence.
- Ignore capture placeholders such as `Captured photo`, `Captured image`, `Clipboard screenshot`, or `Image lead` as content.
- Avoid identity guesses and unsupported business claims.
- Separate visible facts, OCR, interpretation, and uncertainty.
- Return valid JSON only.

The downstream text compile prompt should:

- Consume the vision packet as source evidence.
- Preserve original capture provenance.
- Use the active text Brain provider for artifact routing and writing.
- Record whether the final answer is based on vision output, raw text, user target hint, or all of them.

## Settings UX

Brain Settings should expose two separate provider areas:

- `Model API Provider`
  - Existing text/reasoning provider.
  - Examples: OpenAI, DeepSeek, GLM, custom endpoint.
  - One active provider at a time may remain as the compatibility model.

- `Vision API Provider`
  - Independent image understanding provider.
  - Default: SiliconFlow.
  - Fields: base URL, API key, model, optional preset selector, max tokens, test button.
  - Saving this provider does not change the active Model API Provider.

The Vision Provider test should send a small deterministic image fixture or a dry-run request shape check when live credentials are unavailable.

## Failure Behavior

If an image Lead needs vision but the Vision Provider is not configured:

- Keep the source Lead retryable.
- Set compile failure reason to `missing_vision_provider`.
- Show a compact trace message: image understanding needs a configured Vision API Provider.
- Offer a Settings shortcut to configure SiliconFlow.

If the Vision Provider call fails:

- Keep the source Lead retryable.
- Record provider, model, stage, timeout/error, and whether an image asset existed.
- Do not fall back to interpreting placeholder text as image content.

If vision succeeds but text compile fails:

- Preserve the vision packet in trace diagnostics so retrying the text stage does not require re-reading the image unless the user asks to rerun vision.

## Privacy And Data Boundary

- Image bytes are sent to the Vision Provider only when the user triggers an image compile or an explicitly enabled compile automation does so.
- The Vision Provider should receive the minimum context needed for image understanding.
- Raw screenshots, IM bodies, and private Leads are not uploaded to Admin Portal or cloud defaults by this feature.
- Run trace stores provider/model metadata and structured outputs locally.

## Acceptance Criteria

- Users can configure SiliconFlow as an independent Vision Provider without changing the active text Brain provider.
- Image Leads use the Vision Provider first and then pass structured visual understanding to the text compile provider.
- Text-only Leads do not call the Vision Provider.
- DeepSeek remains usable as the active text provider for second-stage compile even though it is not a direct image model.
- Missing or failing vision configuration creates a retryable Lead with clear `missing_vision_provider` or provider-stage diagnostics.
- Tests cover the SiliconFlow request shape: `Bearer` auth, `/chat/completions`, selected Qwen model, `enable_thinking: false`, and `image_url` content.

## Out Of Scope

- Replacing all Brain providers with a multimodal primary provider.
- Building a broad model-governance workbench for every provider.
- Auto-uploading images to cloud evaluation or Admin Portal.
- Making Q&A over images a current V0 requirement.
