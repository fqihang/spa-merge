# Opportunity Solution Tree: Personal Assistance Group Communication

Created: 2026-05-16
Status: draft; Cloud Group Portal V0 preparation started on 2026-05-16

## Desired Outcome

Outcome statement:

- Help small high-frequency work groups turn fragmented individual work signals into shared group knowledge, weekly evidence, and coordinated action with less recall cost and less manual整理.

Candidate metrics:

- Reduce weekly-report recall/editing time per person.
- Increase number of captured ideas, cases, badcases, decisions, and follow-ups that are reused in group discussion.
- Increase ratio of group action items that have source evidence, owner, and reminder loop.
- Increase number of useful personal fragments that are merged into the group portal with user approval.

## Visual Tree

```mermaid
flowchart TD
  Outcome["Small group communication becomes traceable, low-friction, and action-producing"]
  O1["O1: Personal fragments are captured before context is lost"]
  O2["O2: Individual ideas/results are safely promoted into group discussion"]
  O3["O3: Weekly reporting becomes evidence-backed compilation, not memory reconstruction"]
  O4["O4: Group contracts become personal reminders and follow-through"]
  O5["O5: Agent/tool ecosystem becomes capture surface, not another silo"]
  O6["O6: Group PIC can synthesize ideas/reports into coordinated action quickly"]

  Outcome --> O1
  Outcome --> O2
  Outcome --> O3
  Outcome --> O4
  Outcome --> O5
  Outcome --> O6

  O1 --> S11["Quick lead capture from Mac, IM, browser, file, meeting, agent"]
  O1 --> S12["Assistant asks lightweight follow-up before filing"]
  O1 --> S13["Later-read / assistant-read queue"]

  O2 --> S21["Personal-to-group merge proposal with approval"]
  O2 --> S22["Group portal inbox for merged ideas/cases/badcases"]
  O2 --> S23["Contribution credit and provenance"]

  O3 --> S31["Daily/weekly compile from leads, artifacts, chats, agent cases"]
  O3 --> S32["Idea/case/badcase taxonomy and review queue"]
  O3 --> S33["Project-scoped weekly reports"]

  O4 --> S41["Group contract/task model"]
  O4 --> S42["Personal reminders and nudges"]
  O4 --> S43["Escalation into group action when blocked"]

  O5 --> S51["MCP/CLI/API capture adapters"]
  O5 --> S52["Agent-surface plugins/skills/rules commands"]
  O5 --> S53["Integration capability matrix"]

  O6 --> S61["PIC synthesis workspace"]
  O6 --> S62["Action proposal generator"]
  O6 --> S63["Group weekly/action digest"]
```

## Opportunity Branches

### O1: Personal fragments are captured before context is lost

Description:

- Users work in fragmented contexts: IM, coding agents, meetings, browser, documents, local files, and mobile messages. They do not reliably stop to organize knowledge.

Evidence from input:

- Weekly report writing requires reconstructing work, ideas, cases, and badcases.
- Personal knowledge products often expect formed knowledge, but actual work fragments are messy and lazy/human.
- Fragments appear in office IM, Codex/Claude Code discussions, meetings, webpages, and mobile messages.

Solutions:

- Quick lead capture from Mac app/menu/CLI/API/MCP.
- Telegram/mobile remote drop to personal assistant.
- Browser/webpage "read later / assistant read" capture.
- Meeting-gap capture: "I heard a concept I don't understand" becomes a gap/question thread.
- Coding-agent badcase capture from Codex/Claude Code/Cursor/GitHub Copilot sessions.

Riskiest assumptions:

- Users will capture fragments if the interaction is lower-friction than writing notes.
- Fragments can be classified enough to be useful without demanding manual整理 immediately.

Fast tests:

- Instrument 1-week personal capture diary: count captured fragments per surface and weekly reuse rate.
- Prototype three capture routes first: Mac quick capture, Telegram `/lead`, and agent CLI/MCP capture.

### O2: Individual ideas/results are safely promoted into group discussion

Description:

- A small group needs a mechanism for personal thoughts and work results to become group material without spamming IM or exposing raw/private notes.

Evidence from input:

- Need to incentivize personal ideas/work成果 being merged into group discussion.
- Group communication currently happens in IM, but IM is optimized for fast sync, not traceable merge.

Solutions:

- Personal assistant generates "merge candidates" from reviewed personal leads/artifacts.
- User approves which candidates go to the cloud group portal.
- Group portal keeps provenance: source user, source artifact type, confidence, related project, and discussion state.
- Contribution credit: make useful ideas/cases visible as authored contributions.

Riskiest assumptions:

- Users will trust the assistant to suggest merge candidates if approval remains explicit.
- Group members value surfaced artifacts more than raw IM chatter.

Fast tests:

- Weekly manual wizard: assistant proposes 5 merge candidates; user marks approve/reject/rewrite.
- Group PIC reviews merged candidates and scores usefulness.

### O3: Weekly reporting becomes evidence-backed compilation

Description:

- The pain is not writing prose; it is reconstructing what happened and why it mattered after the context is gone.

Evidence from input:

- Daily work feels smooth, but weekly report writing takes time because idea/case/badcase/context was not recorded.
- Existing personal knowledge tools emphasize finished knowledge, not work-in-progress compilation.

Solutions:

- Project-scoped weekly report generator from leads, memory entries, threads, chat, agent badcases, and group actions.
- "Reason preserved" fields: what was the original idea, why it mattered, what evidence supports it.
- Daily micro-review: 2-minute end-of-day assistant prompt to confirm important fragments.

Riskiest assumptions:

- Weekly reports need structured source evidence more than polished writing.
- A small daily review is acceptable if it reduces Friday recall cost.

Fast tests:

- Compare one week's manually written report vs assistant compiled report for recall completeness and editing time.

### O4: Group contracts become personal reminders and follow-through

Description:

- Group commitments need to land back into each person's personal assistant as reminders, not remain as chat memory.

Evidence from input:

- Group has internal contracts to complete certain things; personal assistant should remind the user.

Solutions:

- Group contract object: owner, due date, source discussion, expected artifact, reminder rule.
- Local SPA mirrors assigned group contracts into personal reminders and Inbox follow-up.
- Blocked contract flow: assistant asks for status, captures blocker, and proposes group escalation.

Riskiest assumptions:

- Users accept assistant reminders if they are source-backed and not noisy.

Fast tests:

- Start with manually entered contracts and weekly reminder check-in before building full portal automation.

### O5: Agent/tool ecosystem becomes capture surface, not another silo

Description:

- Coding agents and AI tools are now places where work reasoning and badcases happen. SPA should integrate with their extension models instead of forcing copy-paste.

Initial ecosystem notes:

- Codex supports local CLI/app/IDE workflows, AGENTS.md instructions, and MCP servers; OpenAI's docs MCP can be connected to Codex/Cursor/VS Code for documentation lookup.
- Claude Code supports MCP, custom slash commands, subagents, hooks, and memory/settings files.
- Cursor supports MCP, project/global rules, AGENTS.md, and CLI/IDE MCP reuse.
- GitHub Copilot CLI/agent customization includes custom instructions, skills, custom agents, MCP servers, hooks, and plugins.

Sources:

- OpenAI Codex CLI overview and approval modes: https://help.openai.com/en/articles/11096431-openai-codex-ci-getting-started
- OpenAI Docs MCP quickstart for Codex/Cursor/VS Code: https://platform.openai.com/docs/docs-mcp
- Claude Code MCP: https://docs.anthropic.com/en/docs/claude-code/mcp
- Claude Code slash commands/subagents/hooks: https://docs.anthropic.com/en/docs/claude-code/slash-commands, https://docs.anthropic.com/en/docs/claude-code/sub-agents, https://docs.anthropic.com/en/docs/claude-code/hooks
- Cursor MCP/rules: https://docs.cursor.com/context/model-context-protocol, https://docs.cursor.com/en/context
- GitHub Copilot CLI customization/custom agents/MCP/plugins: https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/quickstart-for-customizing, https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/invoke-custom-agents

Solutions:

- SPA MCP server/tools for `capture_lead`, `capture_badcase`, `capture_gap`, `capture_later_read`, `query_project_context`.
- Agent-specific prompts/rules/skills that tell Codex/Claude/Cursor/Copilot when to offer capture.
- CLI commands for explicit capture from terminal sessions.
- Browser capture route for pages and reading requests.

Riskiest assumptions:

- Agent tools can be made available at the right moment without overwhelming the agent/user.
- A common SPA API/MCP layer can cover enough surfaces before writing many vendor-specific integrations.

Fast tests:

- Build capability matrix and test two adapters first: Codex MCP and Claude Code slash command/MCP.

### O6: Group PIC can synthesize ideas/reports into coordinated action quickly

Description:

- The group PIC needs to convert distributed individual signals into action, not just read everyone's weekly reports.

Evidence from input:

- Group PIC should quickly produce collaborative action based on everyone's ideas and weekly reports.

Solutions:

- Group portal synthesis view: merged ideas, badcases, weekly deltas, open gaps, contracts.
- Action proposal generator: suggests action items with owner, rationale, source evidence, and unresolved questions.
- Discussion-ready digest: what changed, what matters, what needs decision.

Riskiest assumptions:

- PIC workflow centers on source-backed synthesis rather than a chat summary.
- Group members will accept action proposals if provenance and approval are clear.

Fast tests:

- Simulated portal: merge 3 people's weekly fragments into a PIC digest and evaluate action quality.

## Prioritization

Current focus:

- Priority opportunity: O1 personal fragment capture and O3 weekly compilation.
- Why: These validate the core "Personal Assistance" value before the cloud group portal becomes expensive.
- Secondary: O2 personal-to-group merge proposal, because it connects personal value to group value.

Opportunity ranking:

| Rank | Opportunity | Impact | Confidence | Effort | Note |
| --- | --- | --- | --- | --- | --- |
| 1 | O1 Fragment capture | High | High | Medium | Core data supply |
| 2 | O3 Weekly compilation | High | High | Medium | Immediate painkiller |
| 3 | O2 Personal-to-group merge | High | Medium | Large | Differentiates group mode |
| 4 | O5 Agent/tool ecosystem | Medium | Medium | Medium | Enables elegant capture |
| 5 | O4 Group contracts/reminders | Medium | Medium | Medium | Useful once group portal exists |
| 6 | O6 PIC action synthesis | High | Low | Large | Needs enough group data first |

## Open Questions

- What is the first target group type: product team, engineering project group, research group, or founder/team leads?
- What is the first "group contract" object: action item, weekly commitment, decision follow-up, or project deliverable?
- What privacy boundary is required before personal fragments can be suggested for group merge?
- Should cloud portal store full artifacts or only group-approved summaries with links back to local personal provenance?
- Which capture surfaces matter first: Mac quick capture, Telegram, office IM, browser, Codex/Claude Code, or meetings?
- Is "group PIC" a formal role in the product model, or just a user permission/capability in a group portal?

## Next Steps

- Start Cloud Group Portal V0 preparation as a product/architecture track, not production cloud implementation.
- Review `prd/group-portal-opportunity-review.md` and decide whether to make `Merge Workbench` the first prototype surface before the full page inventory.
- Run a one-week diary experiment using current SPA as personal capture and weekly compilation tool.
- Define the Group Portal V0 object model: Group, Member, MergeProposal, GroupArtifact, GroupContract, ActionProposal.
- Define V0 roles and permissions: member, group PIC, and admin/setup owner.
- Define the approved-merge sync contract from local SPA to cloud, including redaction, provenance, contribution credit, and rejection/withdrawal behavior.
- Create a simulated group dataset for PIC synthesis before any private local artifact leaves the user's machine.
- Build an agent integration capability matrix for Codex, Claude Code, Cursor, and GitHub Copilot.
- Prototype personal-to-group merge review before building automatic sync.
- Use `prd/group-portal-user-stories.md` as the draft story map for discussing page-level V0 scope, personas, and first vertical slice.

## Group Portal V0 Preparation Brief

Kickoff decision:

- Begin preparation for Cloud Group Portal V0 now.
- Keep local-first SPA as the source of truth for personal capture, review, redaction, and approval.
- Treat the cloud portal as a group-facing synthesis surface, not a realtime chat replacement.

V0 objects to define:

| Object | Purpose | Minimum lifecycle |
| --- | --- | --- |
| `Group` | Shared workspace for a small high-frequency work group | draft, active, archived |
| `GroupMember` | Person or assistant identity participating in a Group | invited, active, disabled |
| `MergeProposal` | Approved or pending candidate promoted from local SPA | draft, approved_local, synced, rejected, withdrawn |
| `MergeFeedback` | Structured PIC feedback on a merge proposal or artifact | draft, sent, acknowledged, resolved, archived |
| `GroupArtifact` | Group-visible item created from an approved merge proposal or member report summary | new, in_review, accepted, archived |
| `GroupContract` | Source-backed commitment assigned to a member | proposed, accepted, in_progress, blocked, done, cancelled |
| `ActionProposal` | PIC-facing coordinated action synthesized from artifacts, contracts, reports, gaps, and evidence | draft, proposed, accepted, rejected, done |

V0 product boundary:

- In scope: approved merge inbox, PIC merge decisions, structured merge feedback, group artifact review, member report summaries, group contracts, unresolved questions, and PIC action proposal synthesis.
- 2026-05-16 update: V0 merge inputs are anchored on two lanes: member weekly report pushes with visible push status, and default-shared PIC-managed signals such as badcases and ideas.
- Out of scope: realtime chat replacement, raw personal notebook browsing, automatic personal artifact upload, and broad social-feed behavior.
- Privacy gate: every real cloud-visible personal artifact must pass local review, redaction, and approval, or be covered by an explicit user-configured rule.
- MVP posture: PIC-first. Members can contribute approved material and receive feedback/commitments, but the first portal workflow is optimized around the PIC's merge responsibility.

V0 page inventory:

| Page | Primary user job | Core content |
| --- | --- | --- |
| `Group Home` | See what the PIC needs to merge, feedback, unblock, or turn into action | Weekly push status, pending merge proposals, feedback awaiting response, action proposals, recent approved artifacts, blocked contracts, unresolved questions |
| `Merge Workbench` | Review weekly report pushes and default-shared signals | Weekly report lane, badcase/idea lane, redaction status, source summary, contributor, project, merge/reject/request-change actions |
| `Feedback` | Send and track PIC feedback conveniently | Feedback templates, requests for clarification/evidence, rejection reasons, redaction suggestions, contributor response status |
| `Artifacts` | Browse group-visible knowledge and evidence | Accepted ideas, evidence, badcases, decisions, report excerpts, provenance, discussion state |
| `Weekly / Reports` | Track member report pushes and compare group progress | Pushed/not pushed/late status, member report summaries, project/week filters, deltas, risks, evidence gaps, exportable group digest |
| `Contracts` | Track commitments and follow-through | Owner, due date, expected artifact, source discussion/artifact, reminder state, blocked/done lifecycle |
| `Action Proposals` | Let the PIC turn signals into coordinated action | Proposed actions, owner suggestions, rationale, evidence links, unresolved questions, accept/reject/edit flow |
| `Members` | Understand participation and permissions | Member list, role, contribution summary, contract load, portal permissions |
| `Settings` | Configure group boundary and sync rules | Group profile, roles, approved source types, privacy defaults, local-SPA sync contract, integration status |

V0 navigation recommendation:

- Primary nav: `Home`, `Merge Workbench`, `Feedback`, `Artifacts`, `Reports`, `Contracts`, `Actions`, `Members`, `Settings`.
- Default landing page should be `Group Home`.
- `Action Proposals` can be labeled `Actions` in navigation to keep the UI concise.
- V0 should avoid separate pages for chat, social feed, full personal notebook browsing, raw lead browsing, or generic file storage.

PIC feedback design notes:

- Feedback should be a first-class structured action, not an untyped comment thread.
- Default feedback actions: `accept_with_rationale`, `reject_with_reason`, `request_clarification`, `request_evidence`, `suggest_redaction`, `suggest_rewrite`, `convert_to_action`, and `assign_contract`.
- The feedback composer should offer quick templates and evidence chips so the PIC can respond quickly without writing a long message each time.
- Each feedback item should declare visibility and routing: private to contributor, group-visible, PIC-local note, or sync-back to the contributor's personal SPA.
