# Metrics Management Guide

Date: 2026-05-24
Status: V0 user guide and HTML source

## Goal

Help new users understand why Metrics Management exists, where to start, and how to operate Metric Sets, Metric definitions, Metric View, Access Keys, permissions, and Audit Log without treating metrics as a Topic appendix.

## Target Readers

- Product line super admins who create Metric Sets and assign admins.
- Metric Set admins who maintain hierarchy and definitions.
- Product owners, PICs, and report authors who read metrics.
- Agent/API builders who need `/metricsync` or direct Metrics API access.

## User Reading Path

1. Read the mental model: Metrics is the operating-truth module.
2. Create or open a Metric Set.
3. Define metrics in the table, including hierarchy,口径, Domain, and ACL.
4. Use Metric View for current values.
5. Use Access Keys for agent/API access.
6. Use Audit Log to understand who changed what and when.

## Consolidated Functional Changes

- Metrics is a first-class product module with a first-level `Metrics` entry in the Product line workspace.
- Metric Set and Metric definition are maintained on the same page. Adding a row defines a Metric.
- Metric Set hierarchy shows business direction and L1/L2/L3 as set context. The expanded Metric meta card should focus on Metric-owned fields only: metric name/key, value type, Domain, read-only ACL, read/write ACL, definition, SQL, update time, and row actions.
- Business direction should not be copied into Metric definition text. It belongs to Metric Set placement context.
- Metric Set definition tables do not show or edit current value.
- Current values are separated into `Metric View` / `指标查看`.
- Merge Portal Metrics workbench actions are backed by the Metrics API, not local-only state: row save/delete, hierarchy save, Metric Set create/delete, Metric View value update, Access Key create/revoke, and Audit Log loading must round-trip through the API before showing success.
- Each metric row has save and delete actions.
- Row save validates required fields:
  - Metric name is required.
  - Read/write ACL must contain at least one email.
  - L2 or L3 cannot exist without L1.
  - L3 cannot exist without L2.
  - At least one Domain is required.
  - Domain must come from configured Merge Portal Domains.
- Metric delete and Metric Set delete require a risk confirmation.
- Access Keys use an email-bound SSH-key-like model. The key resolves to an email principal and scopes, then still passes Metric ACL checks.
- MCP integrations can use `metrics_query`, `metric_set_read`, and `metric_value_update`; these tools follow the same access-key scope and Metric ACL policy as HTTP APIs.
- Audit Log records create, definition save, hierarchy save, value update, access-key action, and delete actions. User-facing Audit Log must not display before/after values by default.

## Product Model

- Metric: one operating fact with name, natural-language口径, SQL口径, value type, optional display/raw value, Domain list, read-only ACL, and read/write ACL.
- Metric Set: table-first operating hierarchy that organizes Metrics into business direction plus L1/L2/L3.
- Metric View: the value-reading and value-editing surface. It filters readable metrics and allows direct editing only for users with write permission.
- MetricUpdate: audit record for a write action. It records actor, source, reason, affected metric, timestamp, key fingerprint when used, and before/after values for audit storage.
- Access Key: email-bound credential for API/agent access. Scope never bypasses Metric ACL.

## Operating Rules

- Use Product line and Domain configuration as the source for ownership boundaries.
- Keep Metric definitions in Metrics Management. Topic and Merge Portal should reference metric ids/keys instead of copying口径 or values.
- Store multiple Domains as structured JSON in the database, not as a display string.
- Keep Metric value updates separate from Metric definition edits.
- Every write path, including manual UI, API, MCP, and future skills, must share the same permission logic.
- Anonymous API reads can see only public-readable metrics. Merge Portal UI calls pass the logged-in email as the session principal; access keys pass their bound email principal.
- When permission policy changes, update `prd/metrics-permission-rules.md`, API enforcement, UI validation, and docs together.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/metrics-management-guide.html`
- `public/docs/en/metrics-management-guide.html`
- `public/docs/id/metrics-management-guide.html`
- `public/docs/metrics-management-guide.html` as the English compatibility path.

The HTML should read like a user guide, not an implementation note. It should answer:

- Why Metrics exists.
- What each surface does.
- What a new admin should click first.
- Which validations protect metric quality.
- How permissions and audit work.
- Why Metric values are separated from Metric Set definition.

Required visual structure:

- Hero: Metrics Management as the operating-truth module.
- Cards: Metric Set Table, Metric View, Access Keys, Audit Log.
- Flow: create set -> define rows -> save hierarchy -> update values -> audit/access.
- Table: key validation and permission rules.
- Callout: Topic can reference metrics but does not own definitions or values.

Generation rules:

- Generate Chinese, English, and Bahasa Indonesia variants together.
- Keep product terms stable: Metrics Management, Metric, Metric Set, Metric View, MetricUpdate, Product line, Domain, ACL, access key.
- Do not expose before/after metric values in user-facing Audit Log copy.
- Do not imply that SQL has executed unless an authorized data connector exists.
- Keep the copy operational and concise.

## Localized Visual HTML Content

```json visual-doc
{
  "className": "metrics-guide-page",
  "content": {
    "zh": {
      "title": "指标管理指南",
      "eyebrow": "Metrics Management / Operating Truth",
      "lead": "指标管理是独立的一等产品模块。它负责指标定义、指标集层级、指标值查看、权限、Access Keys 和审计记录，让组织先运转指标驱动模式，再和 Topic、Merge Portal、agent skill 整合。",
      "chips": ["Metric Set", "Metric definition", "Metric View", "Access Keys", "Audit Log"],
      "sections": [
        {
          "type": "cards",
          "title": "先理解四个工作面",
          "body": "新用户不需要先理解数据库。先知道每个页面要完成什么工作。",
          "cards": [
            ["Metric Set Table", "定义层级和指标", "树形结构表达业务方向与 L1/L2/L3；展开后的 Metric meta 卡只维护指标名称、key、值类型、口径、Domain、只读权限和读写权限。"],
            ["Metric View", "查看和更新当前值", "当前值不放在指标集定义表里。用户只能看到自己有读取权限的指标，只有读写权限用户可以保存新值。"],
            ["Access Keys", "给 agent/API/MCP 一个 email 身份", "Access Key 绑定 email 和 scopes，类似 SSH key。HTTP API 与 MCP 工具都会先解析 email principal，再检查 scope 和指标 ACL。"],
            ["Audit Log", "知道谁改了什么", "记录创建、保存、删除、值更新和 key 动作。页面默认不展示 before/after 值，避免泄露敏感指标。"]
          ]
        },
        {
          "type": "flow",
          "title": "管理员的日常操作",
          "steps": [
            ["Create set", "Product line super admin 新建 Metric Set，设置名字、Owner 和 Admin。"],
            ["Define rows", "Admin 先通过 Metric Set 树理解层级，再在展开的 Metric meta 卡里编辑指标名、key、值类型、Domain、只读名单、读写名单、口径和 SQL。"],
            ["Save safely", "每行保存时校验必填项和层级规则；删除指标或指标集需要二次确认。"],
            ["Update values", "在 Metric View 查看当前值；有写权限的人可以直接更新值。"],
            ["Audit and integrate", "Audit Log 记录写入动作；agent 或 API 通过 Access Key 读取或写入授权指标。"]
          ]
        },
        {
          "type": "table",
          "title": "保存指标时的质量门禁",
          "headers": ["规则", "用户看到的含义"],
          "rows": [
            ["读写权限至少一个 email", "任何指标都必须有人可以负责维护。"],
            ["L3 不能缺 L2，L2 不能缺 L1", "层级只能从上到下留空，不能出现断层。"],
            ["Domain 必须来自配置", "指标归属要跟 Merge Portal 的 Domain 体系一致，不能随手输入。"],
            ["多个 Domain 用结构化数据保存", "未来 Domain 改名或清洗时可以被工具识别。"],
            ["值更新进入 Audit Log", "人工、API、MCP、skill 写入都要留下动作记录。"],
            ["成功提示必须来自 API 成功", "Merge Portal 保存、删除、更新值、创建 key 后，必须等 Metrics API 成功再显示成功。"]
          ]
        },
        {
          "type": "callout",
          "title": "边界",
          "body": "Topic 和 Merge Portal 可以引用 metric ids/keys，但不要复制指标定义、SQL 口径或当前值。Metrics Management 才是指标真实来源。"
        }
      ]
    },
    "en": {
      "title": "Metrics Management Guide",
      "eyebrow": "Metrics Management / Operating Truth",
      "lead": "Metrics Management is an independent first-class product module. It owns metric definitions, Metric Set hierarchy, value viewing, permissions, Access Keys, and audit records so the organization can run a metric-driven mode before integrating with Topic, Merge Portal, and agent skills.",
      "chips": ["Metric Set", "Metric definition", "Metric View", "Access Keys", "Audit Log"],
      "sections": [
        {
          "type": "cards",
          "title": "Start with the four work surfaces",
          "body": "A new user does not need to understand the database first. Start with what each page is for.",
          "cards": [
            ["Metric Set Table", "Define hierarchy and metrics", "Use the tree to show business direction and L1/L2/L3; use the expanded Metric meta card for metric name, key, value type, definition, Domain, read-only ACL, and read/write ACL."],
            ["Metric View", "View and update current values", "Current value does not belong in the Metric Set definition table. Users see only readable metrics, and only writers can save new values."],
            ["Access Keys", "Give agents/APIs/MCP an email identity", "An Access Key binds an email and scopes, similar to an SSH key. HTTP APIs and MCP tools resolve the email principal first, then check scope and Metric ACL."],
            ["Audit Log", "Know who changed what", "Records create, save, delete, value update, and key actions. The page does not show before/after values by default to avoid leaking sensitive metrics."]
          ]
        },
        {
          "type": "flow",
          "title": "Daily admin operation",
          "steps": [
            ["Create set", "A Product line super admin creates a Metric Set and sets name, Owner, and Admin."],
            ["Define rows", "The admin reads hierarchy in the Metric Set tree, then edits metric name, key, value type, Domain, read-only list, read/write list, definition, and SQL in the Metric meta card."],
            ["Save safely", "Each row save validates required fields and hierarchy rules; deleting a Metric or Metric Set requires confirmation."],
            ["Update values", "Use Metric View to inspect current values; people with write permission can update values directly."],
            ["Audit and integrate", "Audit Log records write actions; agents or APIs read/write authorized metrics through Access Keys."]
          ]
        },
        {
          "type": "table",
          "title": "Quality gates when saving a Metric",
          "headers": ["Rule", "What it means for users"],
          "rows": [
            ["At least one read/write email", "Every Metric must have someone responsible for maintenance."],
            ["L3 requires L2; L2 requires L1", "Hierarchy may be blank only from lower levels upward; gaps are blocked."],
            ["Domain must come from configuration", "Metric ownership follows Merge Portal Domain configuration, not free text."],
            ["Multiple Domains are stored structurally", "Future Domain rename or cleanup tools can identify affected records."],
            ["Value updates enter Audit Log", "Manual, API, MCP, and skill writes leave an action record."],
            ["Success must follow API success", "Merge Portal save, delete, value update, and key actions show success only after the Metrics API succeeds."]
          ]
        },
        {
          "type": "callout",
          "title": "Boundary",
          "body": "Topic and Merge Portal may reference metric ids/keys, but they should not copy metric definitions, SQL definitions, or current values. Metrics Management is the source of truth."
        }
      ]
    },
    "id": {
      "title": "Panduan Metrics Management",
      "eyebrow": "Metrics Management / Operating Truth",
      "lead": "Metrics Management adalah modul first-class yang independen. Modul ini memiliki definisi metrik, hierarchy Metric Set, value view, permissions, Access Keys, dan audit record agar organisasi bisa menjalankan mode metric-driven sebelum terintegrasi dengan Topic, Merge Portal, dan agent skill.",
      "chips": ["Metric Set", "Metric definition", "Metric View", "Access Keys", "Audit Log"],
      "sections": [
        {
          "type": "cards",
          "title": "Mulai dari empat surface kerja",
          "body": "User baru tidak perlu memahami database dulu. Mulai dari fungsi setiap halaman.",
          "cards": [
            ["Metric Set Table", "Definisikan hierarchy dan metrik", "Tree menampilkan arah bisnis dan L1/L2/L3; kartu Metric meta yang dibuka hanya mengelola nama metrik, key, value type, definition, Domain, ACL read-only, dan ACL read/write."],
            ["Metric View", "Lihat dan update nilai saat ini", "Current value tidak berada di tabel definisi Metric Set. User hanya melihat metrik yang dapat dibaca, dan hanya writer yang bisa menyimpan nilai baru."],
            ["Access Keys", "Berikan identitas email ke agent/API/MCP", "Access Key mengikat email dan scopes, mirip SSH key. HTTP API dan tool MCP resolve email principal dulu, lalu memeriksa scope dan Metric ACL."],
            ["Audit Log", "Tahu siapa mengubah apa", "Merekam create, save, delete, value update, dan aksi key. Halaman tidak menampilkan before/after value secara default untuk mencegah kebocoran metrik sensitif."]
          ]
        },
        {
          "type": "flow",
          "title": "Operasi harian admin",
          "steps": [
            ["Create set", "Product line super admin membuat Metric Set dan mengisi name, Owner, dan Admin."],
            ["Define rows", "Admin membaca hierarchy di tree Metric Set, lalu mengedit nama metrik, key, value type, Domain, daftar read-only, daftar read/write, definition, dan SQL di kartu Metric meta."],
            ["Save safely", "Setiap save baris memvalidasi field wajib dan aturan hierarchy; delete Metric atau Metric Set perlu konfirmasi."],
            ["Update values", "Gunakan Metric View untuk melihat current value; user dengan write permission dapat update value langsung."],
            ["Audit and integrate", "Audit Log merekam aksi write; agent atau API membaca/menulis metrik yang diizinkan melalui Access Keys."]
          ]
        },
        {
          "type": "table",
          "title": "Quality gate saat menyimpan Metric",
          "headers": ["Aturan", "Makna untuk user"],
          "rows": [
            ["Minimal satu email read/write", "Setiap Metric harus memiliki penanggung jawab maintenance."],
            ["L3 butuh L2; L2 butuh L1", "Hierarchy hanya boleh kosong dari level bawah; gap diblokir."],
            ["Domain harus dari konfigurasi", "Ownership metrik mengikuti konfigurasi Domain Merge Portal, bukan free text."],
            ["Beberapa Domain disimpan secara struktural", "Tool rename atau cleanup Domain di masa depan dapat mengenali record terdampak."],
            ["Value update masuk Audit Log", "Write manual, API, MCP, dan skill meninggalkan action record."],
            ["Success harus setelah API sukses", "Save, delete, value update, dan aksi key di Merge Portal menampilkan sukses hanya setelah Metrics API sukses."]
          ]
        },
        {
          "type": "callout",
          "title": "Boundary",
          "body": "Topic dan Merge Portal boleh mereferensikan metric ids/keys, tetapi tidak menyalin metric definitions, SQL definitions, atau current values. Metrics Management adalah source of truth."
        }
      ]
    }
  }
}
```
