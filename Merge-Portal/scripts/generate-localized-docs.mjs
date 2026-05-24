import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.resolve(__dirname, "../public/docs");

const locales = {
  zh: { htmlLang: "zh-CN" },
  en: { htmlLang: "en" },
  id: { htmlLang: "id" }
};

const operatingModel = {
  zh: [
    ["SPA", "个人侧", "Capture、AI Compile、Human Review、本地 Artifact、明确 Push。"],
    ["Merge Portal", "组织协作侧", "Product line、Domain、Topic、Reports、Signals、Feedback、Merge Up。"],
    ["Metrics Management", "运营真实侧", "Metric definition、value、Metric Set、ACL、access key、MetricUpdate。"],
    ["Organization / Permission", "治理侧", "Super admin、PIC、contributor、email principal、scope、audit。"]
  ],
  en: [
    ["SPA", "Personal side", "Capture, AI Compile, Human Review, local Artifact, explicit Push."],
    ["Merge Portal", "Organizational collaboration", "Product line, Domain, Topic, Reports, Signals, Feedback, Merge Up."],
    ["Metrics Management", "Operating truth", "Metric definition, value, Metric Set, ACL, access key, MetricUpdate."],
    ["Organization / Permission", "Governance", "Super admin, PIC, contributor, email principal, scope, audit."]
  ],
  id: [
    ["SPA", "Sisi personal", "Capture, AI Compile, Human Review, Artifact lokal, Push eksplisit."],
    ["Merge Portal", "Kolaborasi organisasi", "Product line, Domain, Topic, Reports, Signals, Feedback, Merge Up."],
    ["Metrics Management", "Operating truth", "Metric definition, value, Metric Set, ACL, access key, MetricUpdate."],
    ["Organization / Permission", "Tata kelola", "Super admin, PIC, contributor, email principal, scope, audit."]
  ]
};

const docs = [
  {
    file: "product-manifesto.html",
    className: "manifesto-page",
    content: {
      zh: {
        title: "产品宣言",
        eyebrow: "Product Manifesto",
        h1: "让个人信号变成可治理的组织行动",
        lead: "SPA 不是另一个重型知识库，Merge Portal 也不是一个周报收件箱。它们共同解决一个问题：个人每天产生的思想、badcase、idea、指标异常和 agent finding，如何低摩擦地进入 Topic 网络，被反馈、被合并、被继续使用。",
        chips: ["SPA captures", "Merge Portal merges", "Metrics operates", "Permissions govern", "Agents extend"],
        sections: [
          soulSection("zh"),
          topicShiftSection("zh"),
          modelSection("zh"),
          laneSection("zh"),
          feedbackSection("zh"),
          principleSection("zh")
        ],
        close: "North Star: SPA captures. Merge Portal merges. Metrics operates. Permissions govern. Agents extend."
      },
      en: {
        title: "Product Manifesto",
        eyebrow: "Product Manifesto",
        h1: "Turn Personal Signals Into Governed Organizational Action",
        lead: "SPA is not another heavy knowledge base, and Merge Portal is not a weekly-report inbox. Together they answer one question: how do everyday ideas, badcases, metric anomalies, and agent findings move into the Topic network with low friction, then become feedback, merged knowledge, and reusable organizational action?",
        chips: ["SPA captures", "Merge Portal merges", "Metrics operates", "Permissions govern", "Agents extend"],
        sections: [
          soulSection("en"),
          topicShiftSection("en"),
          modelSection("en"),
          laneSection("en"),
          feedbackSection("en"),
          principleSection("en")
        ],
        close: "North Star: SPA captures. Merge Portal merges. Metrics operates. Permissions govern. Agents extend."
      },
      id: {
        title: "Manifesto Produk",
        eyebrow: "Product Manifesto",
        h1: "Ubah Sinyal Personal Menjadi Aksi Organisasi Yang Terkelola",
        lead: "SPA bukan knowledge base berat lain, dan Merge Portal bukan kotak masuk laporan mingguan. Keduanya menjawab satu pertanyaan: bagaimana idea, badcase, anomali metrik, dan temuan agent sehari-hari masuk ke jaringan Topic dengan low friction, lalu menjadi feedback, knowledge yang di-merge, dan aksi organisasi?",
        chips: ["SPA captures", "Merge Portal merges", "Metrics operates", "Permissions govern", "Agents extend"],
        sections: [
          soulSection("id"),
          topicShiftSection("id"),
          modelSection("id"),
          laneSection("id"),
          feedbackSection("id"),
          principleSection("id")
        ],
        close: "North Star: SPA captures. Merge Portal merges. Metrics operates. Permissions govern. Agents extend."
      }
    }
  },
  {
    file: "spa-function-guide.html",
    content: {
      zh: guideDoc("SPA 功能指南", "SPA / Personal Workbench", "SPA 的工作是帮助个人把碎片输入变成可 review、可复用、可选择分享的本地 artifact。它默认保护个人上下文，只有用户明确批准后才向外 push。", ["Capture", "AI Compile", "Human Review", "Local Artifact", "Explicit Push"], [
        flowSection("SPA 的工作流", [["Capture", "从 UI、API、MCP、IM、browser、clipboard、images 或 skill 接住 Lead。"], ["Preserve", "先保存 source metadata、origin、provenance，避免 AI 转换后丢来源。"], ["Compile", "把 raw material 编译成 idea、badcase、goodcase、insight、report draft 或 follow-up。"], ["Review", "让用户修正判断、确认分类、补充 context，或拒绝无价值输出。"], ["Share", "只有明确 approval 后，才通过 route key push 到 Merge Portal 或其它系统。"]]),
        cardsSection("新手要记住的边界", [["Owns", "本地 source truth", "SPA 拥有 Inbox Leads、reviewed artifacts、local memory 和 private context。"], ["Does not own", "外部组织结构", "SPA 不从 free text 发明 Product line、Domain、Topic、Metric 或 owner。"], ["Agent access", "通过正式工具进入", "Codex/Claude/Cursor 等 agent 只能通过 MCP、HTTP API 或 skill 调用，并保留 provenance。"]]),
        calloutSection("为什么这很重要", "个人不应该为了让一个想法有价值，就先学会维护复杂知识库。SPA 负责让 capture 和 compile 足够低摩擦，同时把是否分享的决定留给人。")
      ]),
      en: guideDoc("SPA Function Guide", "SPA / Personal Workbench", "SPA helps one person turn fragmented input into local artifacts that can be reviewed, reused, and optionally shared. It protects personal context by default and pushes outward only after explicit approval.", ["Capture", "AI Compile", "Human Review", "Local Artifact", "Explicit Push"], [
        flowSection("SPA workflow", [["Capture", "Receive Leads from UI, API, MCP, IM, browser, clipboard, images, or skills."], ["Preserve", "Store source metadata, origin, and provenance before AI transformation."], ["Compile", "Turn raw material into ideas, badcases, goodcases, insights, report drafts, or follow-ups."], ["Review", "Let the user correct judgment, confirm type, add context, or reject low-value output."], ["Share", "Push to Merge Portal or another system only after explicit approval."]]),
        cardsSection("Boundaries for beginners", [["Owns", "Local source truth", "SPA owns Inbox Leads, reviewed artifacts, local memory, and private context."], ["Does not own", "External organization structure", "SPA does not invent Product line, Domain, Topic, Metric, or owner from free text."], ["Agent access", "Use official surfaces", "Codex, Claude, Cursor-style agents enter through MCP, HTTP APIs, or skills with provenance."]]),
        calloutSection("Why this matters", "People should not need to maintain a complex knowledge base before their signals can matter. SPA makes capture and compile low-friction while keeping the sharing decision human-owned.")
      ]),
      id: guideDoc("Panduan Fungsi SPA", "SPA / Personal Workbench", "SPA membantu seseorang mengubah input fragmentaris menjadi artifact lokal yang bisa direview, digunakan ulang, dan dibagikan bila disetujui. Konteks personal terlindungi secara default.", ["Capture", "AI Compile", "Human Review", "Local Artifact", "Explicit Push"], [
        flowSection("Workflow SPA", [["Capture", "Terima Leads dari UI, API, MCP, IM, browser, clipboard, gambar, atau skill."], ["Preserve", "Simpan metadata sumber, origin, dan provenance sebelum transformasi AI."], ["Compile", "Ubah raw material menjadi idea, badcase, goodcase, insight, report draft, atau follow-up."], ["Review", "Biarkan user memperbaiki judgment, konfirmasi tipe, menambah context, atau menolak output."], ["Share", "Push ke Merge Portal atau sistem lain hanya setelah approval eksplisit."]]),
        cardsSection("Batasan untuk pemula", [["Owns", "Local source truth", "SPA memiliki Inbox Leads, reviewed artifacts, local memory, dan private context."], ["Does not own", "Struktur organisasi eksternal", "SPA tidak menciptakan Product line, Domain, Topic, Metric, atau owner dari free text."], ["Agent access", "Gunakan surface resmi", "Agent seperti Codex/Claude/Cursor masuk melalui MCP, HTTP API, atau skill dengan provenance."]]),
        calloutSection("Mengapa penting", "Orang tidak perlu memelihara knowledge base kompleks agar sinyalnya bernilai. SPA membuat capture dan compile ringan, sementara keputusan sharing tetap pada manusia.")
      ])
    }
  },
  {
    file: "merge-portal-function-guide.html",
    content: {
      zh: guideDoc("Merge Portal 功能指南", "Merge Portal / Product Line Workspace", "Merge Portal 是组织侧的 Topic 协作空间。它从 Product line 和 Domain 开始管理责任边界，再用 Topic、Subtopic 和 contributor route key 承接汇报、信号、反馈和向上合并。", ["Product line", "Domain", "Topic", "Contributor", "Route key", "Reports", "Signals"], [
        hierarchySection("管理结构", [["Product line", "ShopeePay / DP 这样的业务空间"], ["Domain", "Payment Processing 等责任边界"], ["Topic", "一个持续协作和 merge 的方向"], ["Subtopic", "作为 parent Topic 的 contributor 向上贡献"]]),
        lanesSection("两条工作通道", [["Reports", "汇报输出", "成员、PIC 或 subtopic 完成一次阶段性信息输出；PIC 保存后可分享给产品线读者。"], ["Signals", "可合并信号", "idea、badcase、goodcase、key finding、metric anomaly 等不应混在汇报列表里。"], ["Feedback", "可回流反馈", "评论、merge 状态和 PIC 判断可被 contributor 的 SPA 拉回，形成下一轮思考。"], ["Merge Up", "向上流动", "有价值的子 Topic 内容可以沿 Topic 树向 parent Topic 汇总。"]]),
        cardsSection("Route key 为什么重要", [["Stable identity", "稳定识别来源", "route key 同时解析目标 Topic 和 contributor，避免靠邮件标题或自由文本猜测。"], ["Not auth token", "不是权限令牌", "route key 解决路由，不替代 Google/email、ACL 或 access key 权限。"], ["Agent friendly", "适合 agent 集成", "Codex/Claude skill 可以先 preview route，再让人确认是否 push。"]]),
        calloutSection("边界", "Merge Portal 拥有 Topic structure 和 route-key resolution；SPA 拥有用户批准 push 前的 private local evidence；Metrics Management 拥有 metric definitions、values 和 MetricUpdate audit。")
      ]),
      en: guideDoc("Merge Portal Function Guide", "Merge Portal / Product Line Workspace", "Merge Portal is the organizational Topic collaboration space. It starts from Product line and Domain responsibility boundaries, then uses Topic, Subtopic, contributor, and route key to carry reports, signals, feedback, and upward merge.", ["Product line", "Domain", "Topic", "Contributor", "Route key", "Reports", "Signals"], [
        hierarchySection("Management structure", [["Product line", "Business space such as ShopeePay or DP"], ["Domain", "Responsibility boundary such as Payment Processing"], ["Topic", "A persistent collaboration and merge direction"], ["Subtopic", "A child Topic contributing into the parent Topic"]]),
        lanesSection("Two work lanes", [["Reports", "Report outputs", "A staged information output from a member, PIC, or subtopic; after PIC save it can be shared with product-line readers."], ["Signals", "Mergeable signals", "Ideas, badcases, goodcases, key findings, metric anomalies, and investigation clues should not be mixed into the report list."], ["Feedback", "Pullback feedback", "Comments, merge state, and PIC judgment can flow back to a contributor's SPA."], ["Merge Up", "Upward movement", "Useful child-Topic content can move through the Topic tree into parent Topics."]]),
        cardsSection("Why route key matters", [["Stable identity", "Identify source and target", "A route key resolves both target Topic and contributor instead of relying on email titles or free text."], ["Not auth token", "Routing, not permission", "Route key handles routing; Google/email, ACL, and access keys still handle permissions."], ["Agent friendly", "Works for integrations", "Codex/Claude skills can preview the route first, then ask for approval before push."]]),
        calloutSection("Boundary", "Merge Portal owns Topic structure and route-key resolution; SPA owns private local evidence before approved push; Metrics Management owns metric definitions, values, and MetricUpdate audit.")
      ]),
      id: guideDoc("Panduan Fungsi Merge Portal", "Merge Portal / Product Line Workspace", "Merge Portal adalah ruang kolaborasi Topic di sisi organisasi. Ia mulai dari batas Product line dan Domain, lalu memakai Topic, Subtopic, contributor, dan route key untuk reports, signals, feedback, dan upward merge.", ["Product line", "Domain", "Topic", "Contributor", "Route key", "Reports", "Signals"], [
        hierarchySection("Struktur manajemen", [["Product line", "Ruang bisnis seperti ShopeePay atau DP"], ["Domain", "Batas tanggung jawab seperti Payment Processing"], ["Topic", "Arah kolaborasi dan merge yang berkelanjutan"], ["Subtopic", "Child Topic yang berkontribusi ke parent Topic"]]),
        lanesSection("Dua lane kerja", [["Reports", "Output laporan", "Output informasi dari member, PIC, atau subtopic; setelah disimpan PIC bisa dibagikan ke pembaca product-line."], ["Signals", "Sinyal yang bisa di-merge", "Ideas, badcases, goodcases, key findings, metric anomalies, dan clue investigasi tidak dicampur ke daftar report."], ["Feedback", "Feedback pullback", "Komentar, merge state, dan judgment PIC bisa kembali ke SPA contributor."], ["Merge Up", "Gerakan ke atas", "Konten child Topic yang bernilai bisa bergerak ke parent Topic."]]),
        cardsSection("Mengapa route key penting", [["Stable identity", "Identifikasi source dan target", "Route key mengurai target Topic dan contributor, bukan menebak dari judul email atau free text."], ["Not auth token", "Routing, bukan permission", "Route key mengatur routing; Google/email, ACL, dan access key tetap mengatur izin."], ["Agent friendly", "Cocok untuk integrasi", "Skill Codex/Claude dapat preview route lalu meminta approval sebelum push."]]),
        calloutSection("Boundary", "Merge Portal memiliki Topic structure dan route-key resolution; SPA memiliki private local evidence sebelum approved push; Metrics Management memiliki metric definitions, values, dan audit MetricUpdate.")
      ])
    }
  },
  {
    file: "metrics-management-guide.html",
    content: {
      zh: guideDoc("指标管理指南", "Metrics Management / Operating Truth", "Metrics Management 是独立的一等产品模块。它不只是 Topic 设置里的一个字段，而是负责指标定义、指标值、Metric Set 层级、权限、access key 和更新审计的运营真实层。", ["Metric", "Metric Set", "MetricUpdate", "ACL", "Access key", "L1/L2/L3"], [
        cardsSection("核心对象", [["Metric", "定义和值", "name、natural-language 口径、SQL 口径、value type、display/raw value、Domain 和 ACL。"], ["Metric Set", "运营层级", "用表格优先方式组织 L1/L2/L3，帮助管理者按业务结构阅读指标。"], ["MetricUpdate", "可审计写入", "actor email、source、reason、before/after value 和 timestamp。"]]),
        flowSection("运营流程", [["Create set", "Super admin 创建 Metric Set 并设置 admin。"], ["Organize", "Admin 用表格管理 hierarchy 和 metric membership。"], ["Maintain", "Owner 维护 definitions、values、Domains 和 ACL。"], ["Access", "Agent/API 通过 email-bound access key 读取或申请写入。"], ["Audit", "每次写入都留下 MetricUpdate history。"]]),
        calloutSection("重要边界", "Topic 和 Merge Portal 可以引用 metric ids/keys，但不要复制 metric definitions，也不要宣称 SQL 已执行，除非有授权 data connector 实际运行。"),
        tableSection("权限与写入检查", ["检查项", "为什么必须有"], [["Actor email", "确认人或 agent 代表哪个 email principal。"], ["Scope", "access key 必须包含 read/write 对应 scope。"], ["Permission", "Metric ACL 必须允许目标动作。"], ["Reason", "写入需要业务原因，方便审计和复盘。"]])
      ]),
      en: guideDoc("Metrics Management Guide", "Metrics Management / Operating Truth", "Metrics Management is an independent first-class product module. It is not a field inside Topic setup; it owns metric definitions, values, Metric Set hierarchy, permissions, access keys, and update audit.", ["Metric", "Metric Set", "MetricUpdate", "ACL", "Access key", "L1/L2/L3"], [
        cardsSection("Core objects", [["Metric", "Definition and value", "Name, natural-language definition, SQL definition, value type, display/raw value, Domain, and ACL."], ["Metric Set", "Operating hierarchy", "Table-first L1/L2/L3 organization so managers read metrics by business structure."], ["MetricUpdate", "Auditable write", "Actor email, source, reason, before/after value, and timestamp."]]),
        flowSection("Operating flow", [["Create set", "Super admin creates a Metric Set and assigns an admin."], ["Organize", "Admin manages hierarchy and metric membership in a table."], ["Maintain", "Owner maintains definitions, values, Domains, and ACL."], ["Access", "Agent/API reads or requests writes through email-bound access keys."], ["Audit", "Every write leaves MetricUpdate history."]]),
        calloutSection("Important boundary", "Topic and Merge Portal may reference metric ids/keys, but they should not copy metric definitions or claim SQL has executed unless an authorized data connector actually ran it."),
        tableSection("Permission and write checks", ["Check", "Why it is required"], [["Actor email", "Identify which email principal the person or agent represents."], ["Scope", "Access key must include the matching read/write scope."], ["Permission", "Metric ACL must allow the target action."], ["Reason", "Writes need a business reason for audit and review."]])
      ]),
      id: guideDoc("Panduan Metrics Management", "Metrics Management / Operating Truth", "Metrics Management adalah modul first-class yang independen. Ini bukan field di setup Topic; ia memiliki metric definitions, values, hierarchy Metric Set, permissions, access keys, dan audit update.", ["Metric", "Metric Set", "MetricUpdate", "ACL", "Access key", "L1/L2/L3"], [
        cardsSection("Objek inti", [["Metric", "Definisi dan nilai", "Name, natural-language definition, SQL definition, value type, display/raw value, Domain, dan ACL."], ["Metric Set", "Hierarchy operasional", "Organisasi L1/L2/L3 table-first agar manager membaca metrics menurut struktur bisnis."], ["MetricUpdate", "Write yang dapat diaudit", "Actor email, source, reason, before/after value, dan timestamp."]]),
        flowSection("Flow operasi", [["Create set", "Super admin membuat Metric Set dan menetapkan admin."], ["Organize", "Admin mengelola hierarchy dan metric membership dalam table."], ["Maintain", "Owner menjaga definitions, values, Domains, dan ACL."], ["Access", "Agent/API membaca atau meminta write melalui email-bound access key."], ["Audit", "Setiap write meninggalkan history MetricUpdate."]]),
        calloutSection("Boundary penting", "Topic dan Merge Portal boleh mereferensikan metric ids/keys, tetapi tidak menyalin metric definitions atau mengklaim SQL berjalan kecuali authorized data connector benar-benar menjalankannya."),
        tableSection("Permission dan write checks", ["Check", "Mengapa diperlukan"], [["Actor email", "Mengidentifikasi email principal yang diwakili manusia atau agent."], ["Scope", "Access key harus memiliki scope read/write yang sesuai."], ["Permission", "Metric ACL harus mengizinkan aksi target."], ["Reason", "Write perlu alasan bisnis untuk audit dan review."]])
      ])
    }
  },
  {
    file: "organization-permission-model.html",
    content: {
      zh: guideDoc("组织与权限模型", "Organization / Permission", "权限不是后台细节，而是 SPA、Merge Portal、Metrics、API 和 agent skill 共同工作的产品骨架。每个读写动作都要能回答：谁、代表哪个 email、在哪个 Product line、对哪个对象、用什么权限、留下什么审计。", ["Product line", "Domain", "PIC", "Contributor", "Email principal", "ACL", "Access key"], [
        tableSection("共享概念", ["概念", "含义", "主要 owner"], [["Product line", "ShopeePay / DP 这样的顶层业务空间。", "Super admin"], ["Domain", "Product line 下的责任边界，聚合 Topics 和 Metrics。", "Product line admin"], ["Topic", "承载 reports、signals 和 feedback 的协作单元。", "Topic PIC"], ["Metric ACL", "Metric 或 Metric Set 的读写权限。", "Metrics admin"], ["Access key", "agent/API 使用的 email-bound credential。", "Human email principal"]]),
        cardsSection("三个治理原则", [["Configured ids", "不靠自由文本推断", "Agent 不应该从一句话里猜 Product line、Domain、Topic、Metric 或 owner。"], ["Same principal", "人和 agent 同一身份模型", "Google/email identity 是基础，access key 代表某个 email principal。"], ["Auditable writes", "写入必须可追踪", "写动作需要 actor、source、reason、affected ids 和 validation result。"]]),
        calloutSection("新手理解方式", "Super admin 管 Product line 空间；Domain/PIC 管责任边界；Topic contributor 贡献内容；Metrics admin 管指标真实；agent 通过 access key 和 scopes 进入，但不能绕过人类权限。")
      ]),
      en: guideDoc("Organization And Permission Model", "Organization / Permission", "Permission is not backend detail; it is the product skeleton shared by SPA, Merge Portal, Metrics, APIs, and agent skills. Every read/write should answer: who, which email, which Product line, which object, which permission, and which audit trail.", ["Product line", "Domain", "PIC", "Contributor", "Email principal", "ACL", "Access key"], [
        tableSection("Shared concepts", ["Concept", "Meaning", "Primary owner"], [["Product line", "Top-level business space such as ShopeePay or DP.", "Super admin"], ["Domain", "Responsibility boundary under a Product line, grouping Topics and Metrics.", "Product line admin"], ["Topic", "Collaboration unit for reports, signals, and feedback.", "Topic PIC"], ["Metric ACL", "Read/write permission on a Metric or Metric Set.", "Metrics admin"], ["Access key", "Email-bound credential used by agents/APIs.", "Human email principal"]]),
        cardsSection("Three governance rules", [["Configured ids", "Do not infer from free text", "Agents should not guess Product line, Domain, Topic, Metric, or owner from one sentence."], ["Same principal", "Humans and agents share identity", "Google/email identity is the base; an access key represents one email principal."], ["Auditable writes", "Writes must be traceable", "Write actions need actor, source, reason, affected ids, and validation result."]]),
        calloutSection("Beginner mental model", "Super admin manages the Product line space; Domain/PIC owns responsibility boundaries; Topic contributors contribute content; Metrics admin owns operating truth; agents enter through access keys and scopes without bypassing human permission.")
      ]),
      id: guideDoc("Model Organisasi Dan Izin", "Organization / Permission", "Permission bukan detail backend; ini kerangka produk yang dipakai SPA, Merge Portal, Metrics, API, dan agent skill. Setiap read/write harus menjawab: siapa, email apa, Product line mana, objek mana, izin apa, dan audit apa.", ["Product line", "Domain", "PIC", "Contributor", "Email principal", "ACL", "Access key"], [
        tableSection("Konsep bersama", ["Konsep", "Makna", "Owner utama"], [["Product line", "Ruang bisnis tingkat atas seperti ShopeePay atau DP.", "Super admin"], ["Domain", "Batas tanggung jawab di bawah Product line, mengelompokkan Topics dan Metrics.", "Product line admin"], ["Topic", "Unit kolaborasi untuk reports, signals, dan feedback.", "Topic PIC"], ["Metric ACL", "Izin baca/tulis pada Metric atau Metric Set.", "Metrics admin"], ["Access key", "Credential email-bound untuk agent/API.", "Human email principal"]]),
        cardsSection("Tiga aturan governance", [["Configured ids", "Jangan infer dari free text", "Agent tidak menebak Product line, Domain, Topic, Metric, atau owner dari satu kalimat."], ["Same principal", "Manusia dan agent berbagi identity", "Google/email identity adalah basis; access key mewakili satu email principal."], ["Auditable writes", "Write harus traceable", "Write action perlu actor, source, reason, affected ids, dan validation result."]]),
        calloutSection("Mental model pemula", "Super admin mengelola Product line; Domain/PIC memiliki batas tanggung jawab; Topic contributor menyumbang konten; Metrics admin memiliki operating truth; agent masuk lewat access key dan scopes tanpa melewati izin manusia.")
      ])
    }
  },
  {
    file: "integration-api-catalog.html",
    content: {
      zh: apiCatalog("MCP 与 Open API 目录", "Integration / API Catalog", "这不是给普通读者看的营销页，而是给 Codex、Claude Code、Cursor-style skill builders 和内部 automation owner 的操作目录。先用 MCP；MCP 不可用时再用 HTTP API；所有写入都要可审批、可审计。"),
      en: apiCatalog("MCP And Open API Catalog", "Integration / API Catalog", "This is not a marketing page for ordinary readers. It is an operating catalog for Codex, Claude Code, Cursor-style skill builders, and internal automation owners. Prefer MCP; use HTTP when MCP is not available; keep writes approvable and auditable."),
      id: apiCatalog("Katalog MCP Dan Open API", "Integration / API Catalog", "Ini bukan halaman marketing untuk pembaca biasa. Ini katalog operasi untuk Codex, Claude Code, pembuat skill seperti Cursor, dan owner automation internal. Utamakan MCP; gunakan HTTP saat MCP tidak tersedia; semua write harus approvable dan auditable.")
    }
  },
  skillBlueprint("skill-topicswork.html", {
    zh: {
      title: "/topicswork Skill 蓝图",
      eyebrow: "Agent Skill Blueprint",
      lead: "用于 SPA 与 Merge Portal Topic 协作：读取已批准的本地证据，准备 report/signal，preview route key，push reviewed work，并 pull feedback 回 SPA。",
      command: "Create an agent skill with user-facing name /topicswork. Use folder/id topicswork if the runtime does not allow slashes in skill package names.",
      packageId: "topicswork",
      useWhen: ["用户要围绕一个已配置 Topic 工作。", "用户要从 SPA evidence 准备 report 或 signal。", "用户要检查 Merge Portal route key。", "用户要 push reviewed work 或 pull feedback。"],
      tools: ["query_leads", "query_threads", "process_lead", "create_weekly_draft", "POST /integrations/merge-portal/pair/preview", "POST /api/merge-requests", "GET /api/feedbacks"],
      rules: ["只读取用户批准进入 skill 的 SPA evidence。", "Product line、Domain、Topic、contributor、route key 必须来自配置或 preview API。", "push、merge up、改变 Topic setup、分享 private SPA context 前必须获得明确 human approval。"],
      output: ["source ids", "route key", "author email", "Topic key", "portal request id", "feedback cursor", "validation result", "recommended next step"]
    },
    en: {
      title: "/topicswork Skill Blueprint",
      eyebrow: "Agent Skill Blueprint",
      lead: "For SPA and Merge Portal Topic collaboration: read approved local evidence, prepare report/signal material, preview route keys, push reviewed work, and pull feedback back to SPA.",
      command: "Create an agent skill with user-facing name /topicswork. Use folder/id topicswork if the runtime does not allow slashes in skill package names.",
      packageId: "topicswork",
      useWhen: ["The user wants to work on a configured Topic.", "The user wants to prepare report or signal material from SPA evidence.", "The user wants to inspect a Merge Portal route key.", "The user wants to push reviewed work or pull feedback."],
      tools: ["query_leads", "query_threads", "process_lead", "create_weekly_draft", "POST /integrations/merge-portal/pair/preview", "POST /api/merge-requests", "GET /api/feedbacks"],
      rules: ["Read only SPA evidence the user approved for the skill.", "Product line, Domain, Topic, contributor, and route key must come from configuration or preview API.", "Require explicit human approval before push, merge up, Topic setup changes, or sharing private SPA context."],
      output: ["source ids", "route key", "author email", "Topic key", "portal request id", "feedback cursor", "validation result", "recommended next step"]
    },
    id: {
      title: "Blueprint Skill /topicswork",
      eyebrow: "Agent Skill Blueprint",
      lead: "Untuk kolaborasi Topic antara SPA dan Merge Portal: membaca evidence lokal yang disetujui, menyiapkan report/signal, preview route key, push reviewed work, dan pull feedback ke SPA.",
      command: "Create an agent skill with user-facing name /topicswork. Use folder/id topicswork if the runtime does not allow slashes in skill package names.",
      packageId: "topicswork",
      useWhen: ["User ingin bekerja pada Topic yang sudah dikonfigurasi.", "User ingin menyiapkan report atau signal dari evidence SPA.", "User ingin memeriksa Merge Portal route key.", "User ingin push reviewed work atau pull feedback."],
      tools: ["query_leads", "query_threads", "process_lead", "create_weekly_draft", "POST /integrations/merge-portal/pair/preview", "POST /api/merge-requests", "GET /api/feedbacks"],
      rules: ["Baca hanya evidence SPA yang disetujui user untuk skill.", "Product line, Domain, Topic, contributor, dan route key harus berasal dari konfigurasi atau preview API.", "Wajib approval manusia sebelum push, merge up, mengubah Topic setup, atau membagikan private SPA context."],
      output: ["source ids", "route key", "author email", "Topic key", "portal request id", "feedback cursor", "validation result", "recommended next step"]
    }
  }),
  skillBlueprint("skill-metricsync.html", {
    zh: {
      title: "/metricsync Skill 蓝图",
      eyebrow: "Agent Skill Blueprint",
      lead: "用于 Metrics Management 的读取、层级查看、值更新和 report sync。它必须尊重 Metric Set hierarchy、Metric ACL、access-key scope 和 MetricUpdate audit。",
      command: "Create an agent skill with user-facing name /metricsync. Use folder/id metricsync.",
      packageId: "metricsync",
      useWhen: ["用户要读取 Metric Set 或 metric definition。", "用户要把指标上下文同步进 report。", "用户要通过可审计动作更新 metric value。", "用户要校验 Topic/report 是否引用了正确 metric。"],
      tools: ["GET /metrics", "GET /metric-sets/:id/tree", "POST /metric-access-keys", "MetricUpdate audit record"],
      rules: ["通过 email-bound access key 认证为 email principal。", "保留 natural-language 口径、SQL 口径、value type、display/raw value、Domains、ACL 和 L1/L2/L3 hierarchy。", "缺 actor email、scope、write permission、source 或 reason 时阻止写入。"],
      output: ["metric ids", "hierarchy path", "permission check", "before/after values", "audit expectation", "validation result"]
    },
    en: {
      title: "/metricsync Skill Blueprint",
      eyebrow: "Agent Skill Blueprint",
      lead: "For Metrics Management reads, hierarchy inspection, value updates, and report sync. It must respect Metric Set hierarchy, Metric ACL, access-key scope, and MetricUpdate audit.",
      command: "Create an agent skill with user-facing name /metricsync. Use folder/id metricsync.",
      packageId: "metricsync",
      useWhen: ["The user wants to read a Metric Set or metric definition.", "The user wants to sync metric context into a report.", "The user wants to update metric values through an auditable action.", "The user wants to validate whether a Topic/report references the right metric."],
      tools: ["GET /metrics", "GET /metric-sets/:id/tree", "POST /metric-access-keys", "MetricUpdate audit record"],
      rules: ["Authenticate as an email principal through an email-bound access key.", "Preserve natural-language definition, SQL definition, value type, display/raw value, Domains, ACL, and L1/L2/L3 hierarchy.", "Block writes when actor email, scope, write permission, source, or reason is missing."],
      output: ["metric ids", "hierarchy path", "permission check", "before/after values", "audit expectation", "validation result"]
    },
    id: {
      title: "Blueprint Skill /metricsync",
      eyebrow: "Agent Skill Blueprint",
      lead: "Untuk read Metrics Management, inspeksi hierarchy, update value, dan sync report. Skill harus menghormati hierarchy Metric Set, Metric ACL, scope access-key, dan audit MetricUpdate.",
      command: "Create an agent skill with user-facing name /metricsync. Use folder/id metricsync.",
      packageId: "metricsync",
      useWhen: ["User ingin membaca Metric Set atau metric definition.", "User ingin sync konteks metric ke report.", "User ingin update metric value melalui aksi yang dapat diaudit.", "User ingin validasi apakah Topic/report mereferensikan metric yang benar."],
      tools: ["GET /metrics", "GET /metric-sets/:id/tree", "POST /metric-access-keys", "MetricUpdate audit record"],
      rules: ["Autentikasi sebagai email principal melalui email-bound access key.", "Pertahankan natural-language definition, SQL definition, value type, display/raw value, Domains, ACL, dan hierarchy L1/L2/L3.", "Blokir write bila actor email, scope, write permission, source, atau reason hilang."],
      output: ["metric ids", "hierarchy path", "permission check", "before/after values", "audit expectation", "validation result"]
    }
  }),
  skillBlueprint("skill-spa-capture.html", {
    zh: {
      title: "/spa-capture Skill 蓝图",
      eyebrow: "Agent Skill Blueprint",
      lead: "用于把当前 agent session 中明确指定的一个点保存到 SPA Inbox 或 memory。它的核心不是多抓，而是窄范围、可追溯、带 redaction 的安全 capture。",
      command: "Create an agent skill with user-facing name /spa-capture. Use folder/id spa-capture.",
      packageId: "spa-capture",
      useWhen: ["用户说“把这个点传给 SPA”。", "用户说“记到 SPA”。", "用户说“send this to SPA”或“capture this”。", "用户明确要保留当前会话中的某一个点。"],
      tools: ["capture_lead", "capture_memory", "query_leads", "query_memory", "POST /leads", "POST /leads/image"],
      rules: ["只 capture 被引用的点，不要整段会话。", "如果目标点、destination、tags 或 artifact type 不清楚，只问一个简短澄清问题。", "移除 credentials、secrets、无关 private content 和第三方私人信息。"],
      output: ["SPA lead/memory id", "saved title", "warnings/redactions", "source=agent-skill", "skill=/spa-capture", "suggested next action"]
    },
    en: {
      title: "/spa-capture Skill Blueprint",
      eyebrow: "Agent Skill Blueprint",
      lead: "For saving one explicitly referenced point from the current agent session into SPA Inbox or memory. The core rule is not to capture more; it is narrow, traceable, redacted capture.",
      command: "Create an agent skill with user-facing name /spa-capture. Use folder/id spa-capture.",
      packageId: "spa-capture",
      useWhen: ["The user says 'send this to SPA'.", "The user says 'capture this'.", "The user says an equivalent Chinese phrase such as '把这个点传给 SPA'.", "The user explicitly wants one current-session point preserved."],
      tools: ["capture_lead", "capture_memory", "query_leads", "query_memory", "POST /leads", "POST /leads/image"],
      rules: ["Capture only the referenced point, not the whole conversation.", "Ask one concise clarification if target point, destination, tags, or artifact type is ambiguous.", "Redact credentials, secrets, unrelated private content, and third-party private data."],
      output: ["SPA lead/memory id", "saved title", "warnings/redactions", "source=agent-skill", "skill=/spa-capture", "suggested next action"]
    },
    id: {
      title: "Blueprint Skill /spa-capture",
      eyebrow: "Agent Skill Blueprint",
      lead: "Untuk menyimpan satu poin eksplisit dari sesi agent ke SPA Inbox atau memory. Aturan utamanya bukan capture lebih banyak, tetapi capture yang sempit, traceable, dan redacted.",
      command: "Create an agent skill with user-facing name /spa-capture. Use folder/id spa-capture.",
      packageId: "spa-capture",
      useWhen: ["User berkata 'send this to SPA'.", "User berkata 'capture this'.", "User memakai frasa setara seperti '把这个点传给 SPA'.", "User eksplisit ingin menyimpan satu poin dari sesi saat ini."],
      tools: ["capture_lead", "capture_memory", "query_leads", "query_memory", "POST /leads", "POST /leads/image"],
      rules: ["Capture hanya poin yang dirujuk, bukan seluruh percakapan.", "Ajukan satu klarifikasi singkat bila target, destination, tags, atau artifact type ambigu.", "Redact credentials, secrets, private content tidak terkait, dan data pribadi pihak ketiga."],
      output: ["SPA lead/memory id", "saved title", "warnings/redactions", "source=agent-skill", "skill=/spa-capture", "suggested next action"]
    }
  })
];

function guideDoc(title, eyebrow, lead, chips, sections) {
  return { title, eyebrow, lead, chips, sections };
}

function soulSection(locale) {
  const copy = {
    zh: ["Product Soul", "想法不该等到周五才被整理，知识不该困在某个人的笔记本里。", "这套产品的目标不是把每个人训练成知识管理员，而是让个人信号自然变成可复用的组织知识。"],
    en: ["Product Soul", "Ideas should not wait until Friday, and knowledge should not stay trapped in one person's notebook.", "The product goal is not to train everyone into a knowledge manager; it is to make personal signals naturally become reusable organizational knowledge."],
    id: ["Product Soul", "Ide tidak harus menunggu Jumat, dan knowledge tidak boleh terjebak di catatan satu orang.", "Tujuan produk bukan melatih semua orang menjadi knowledge manager, tetapi membuat sinyal personal menjadi knowledge organisasi yang bisa digunakan ulang."]
  }[locale];
  return { type: "soul", label: copy[0], quote: copy[1], body: copy[2] };
}

function topicShiftSection(locale) {
  const content = {
    zh: ["工作从 Project 视角转向 Topic 视角", "Project 更像一次性交付，Topic 更像持续研究线。AI 时代的信息产出速度更快，组织需要一种能持续收集、整理、反馈和合并知识的结构。", [["Pattern", "持续方向", "支付成功率、退款体验、增长漏斗、风控 badcase。"], ["Work style", "研究型工作", "员工持续发现 idea、分析 case、提出假设。"], ["Report", "汇报升级", "汇报应该携带判断、证据、问题和下一步，而不只是进度。"]]],
    en: ["Work Moves From Project To Topic", "A Project feels like one delivery; a Topic behaves like a persistent research line. In the AI era, information output accelerates, so organizations need a structure that continuously captures, organizes, feeds back, and merges knowledge.", [["Pattern", "Persistent direction", "Payment success, refund experience, growth funnel, risk badcases."], ["Work style", "Research-like work", "People keep finding ideas, analyzing cases, and forming hypotheses."], ["Report", "Reports evolve", "Reports should carry judgment, evidence, questions, and next steps, not only progress."]]],
    id: ["Kerja Bergerak Dari Project Ke Topic", "Project terasa seperti satu delivery; Topic seperti garis riset berkelanjutan. Di era AI, output informasi makin cepat, sehingga organisasi butuh struktur untuk capture, organize, feedback, dan merge knowledge secara terus-menerus.", [["Pattern", "Arah berkelanjutan", "Payment success, refund experience, growth funnel, risk badcases."], ["Work style", "Kerja seperti riset", "Orang terus menemukan idea, menganalisis case, dan membentuk hypothesis."], ["Report", "Report berkembang", "Report perlu membawa judgment, evidence, questions, dan next steps, bukan hanya progress."]]]
  }[locale];
  return cardsSection(content[0], content[2], content[1]);
}

function modelSection(locale) {
  const title = { zh: "四个模块，一个系统", en: "Four Modules, One System", id: "Empat Modul, Satu Sistem" }[locale];
  const body = { zh: "先理解模块边界，新手才不会把 Topic、Metric、Permission 和 Skill 混在一起。", en: "Beginners need module boundaries first, otherwise Topic, Metric, Permission, and Skill blur together.", id: "Pemula perlu memahami batas modul dahulu agar Topic, Metric, Permission, dan Skill tidak tercampur." }[locale];
  return { type: "model", title, body, nodes: operatingModel[locale] };
}

function laneSection(locale) {
  const data = {
    zh: ["Report 和 Signal 不应该混在一起", [["Reports", "阶段性输出", "PIC 保存并分享给读者的汇报产出。"], ["Signals", "可合并素材", "idea、badcase、goodcase、key finding、metric anomaly。"]]],
    en: ["Reports And Signals Should Not Be Mixed", [["Reports", "Staged outputs", "Report artifacts saved and shared by the PIC."], ["Signals", "Mergeable material", "Ideas, badcases, goodcases, key findings, metric anomalies."]]],
    id: ["Reports Dan Signals Tidak Dicampur", [["Reports", "Output bertahap", "Artifact report yang disimpan dan dibagikan PIC."], ["Signals", "Material yang bisa di-merge", "Ideas, badcases, goodcases, key findings, metric anomalies."]]]
  }[locale];
  return lanesSection(data[0], data[1]);
}

function feedbackSection(locale) {
  const data = {
    zh: ["Feedback 是闭环，不是留言板", "Portal 中对 push 的评论、merge 状态和 PIC 判断，会回流到贡献者 SPA，成为下一轮 AI Compile 和 follow-up 的上下文。"],
    en: ["Feedback Is A Loop, Not A Comment Box", "Comments, merge state, and PIC judgment on Portal pushes flow back into the contributor's SPA and become context for the next AI Compile and follow-up."],
    id: ["Feedback Adalah Loop, Bukan Kotak Komentar", "Komentar, merge state, dan judgment PIC pada push Portal kembali ke SPA contributor dan menjadi konteks untuk AI Compile dan follow-up berikutnya."]
  }[locale];
  return calloutSection(data[0], data[1]);
}

function principleSection(locale) {
  const data = {
    zh: [["Local first, shared by approval", "个人上下文默认本地，push/write 必须明确。"], ["Metrics are not decorations", "Metrics 是一等模块，不是 Topic 字段。"], ["Agents extend, not bypass", "MCP/API/skill 是正式扩展面，要保留 provenance、approval、audit。"]],
    en: [["Local first, shared by approval", "Personal context is local by default; push/write must be explicit."], ["Metrics are not decorations", "Metrics is first-class, not a Topic field."], ["Agents extend, not bypass", "MCP/API/skills are official extension surfaces that preserve provenance, approval, and audit."]],
    id: [["Local first, shared by approval", "Konteks personal default lokal; push/write harus eksplisit."], ["Metrics are not decorations", "Metrics adalah first-class, bukan field Topic."], ["Agents extend, not bypass", "MCP/API/skill adalah surface resmi yang menjaga provenance, approval, dan audit."]]
  }[locale];
  return tableSection({ zh: "产品原则", en: "Product Principles", id: "Prinsip Produk" }[locale], ["Principle", "Meaning"], data);
}

function flowSection(title, steps) {
  return { type: "flow", title, steps };
}

function cardsSection(title, cards, body = "") {
  return { type: "cards", title, body, cards };
}

function hierarchySection(title, nodes) {
  return { type: "hierarchy", title, nodes };
}

function lanesSection(title, lanes) {
  return { type: "lanes", title, lanes };
}

function tableSection(title, headers, rows) {
  return { type: "table", title, headers, rows };
}

function calloutSection(title, body) {
  return { type: "callout", title, body };
}

function apiCatalog(title, eyebrow, lead) {
  return {
    title,
    eyebrow,
    lead,
    chips: ["MCP first", "HTTP fallback", "Human-approved writes", "Auditable outputs"],
    sections: [
      { type: "command", title: "MCP service", command: "npm run mcp" },
      { type: "api", title: "Available surfaces", groups: [
        ["SPA MCP tools", ["capture_lead", "capture_memory", "query_leads", "process_lead", "query_threads", "query_memory", "create_weekly_draft", "update_memory_status"]],
        ["SPA HTTP APIs", ["POST /leads", "POST /leads/image", "POST /threads/:id/compile", "GET /weekly/reports", "POST /integrations/merge-portal/pair/preview", "POST /integrations/merge-portal/pair/accept", "GET /metrics", "GET /metric-sets/:id/tree", "POST /metric-access-keys"]],
        ["Merge Portal APIs", ["POST /api/pair/preview", "POST /api/merge-requests", "GET /api/feedbacks"]]
      ] },
      calloutSection("Integration rules", "Prefer MCP when the runtime supports MCP. Use HTTP APIs for custom automation outside MCP. Keep write actions human-approved unless a future policy explicitly authorizes automation. Preserve source ids, route keys, actor email, affected ids, and validation results.")
    ]
  };
}

function skillBlueprint(file, content) {
  return { file, className: "skill-blueprint-page", content, render: renderSkillBlueprint };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function chipRow(items) {
  return `<div class="chip-row">${items.map((item) => `<span class="chip">${escapeHtml(item)}</span>`).join("")}</div>`;
}

function page(content, locale, cssHref, body, className = "") {
  const pageClass = className ? `doc-page ${className}` : "doc-page";
  return `<!doctype html>
<html lang="${locales[locale].htmlLang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(content.title)}</title>
    <link rel="stylesheet" href="${cssHref}" />
  </head>
  <body>
    <main class="${pageClass}">
${body}
    </main>
  </body>
</html>
`;
}

function hero(content) {
  return `      <section class="hero doc-hero">
        <p class="eyebrow">${escapeHtml(content.eyebrow)}</p>
        <h1>${escapeHtml(content.h1 ?? content.title)}</h1>
        <p>${escapeHtml(content.lead)}</p>
        ${chipRow(content.chips ?? [])}
      </section>`;
}

function renderDoc(content, locale, cssHref, doc) {
  const body = `${hero(content)}
${content.sections.map(renderSection).join("\n")}
${content.close ? `      <section class="callout doc-close">${escapeHtml(content.close)}</section>` : ""}`;
  return page(content, locale, cssHref, body, doc.className);
}

function trimTrailingWhitespace(html) {
  return `${html.replace(/[ \t]+$/gm, "").replace(/\n+$/g, "")}\n`;
}

function renderSection(section) {
  switch (section.type) {
    case "soul":
      return `      <section class="manifesto-soul">
        <span class="label">${escapeHtml(section.label)}</span>
        <h2>${escapeHtml(section.quote)}</h2>
        <p>${escapeHtml(section.body)}</p>
      </section>`;
    case "cards":
      return `      <section class="panel">
        <span class="label">${escapeHtml(section.title)}</span>
        ${section.body ? `<p class="section-lead">${escapeHtml(section.body)}</p>` : ""}
        <div class="card-grid">
${section.cards.map(([label, title, body]) => `          <article class="card"><span class="label">${escapeHtml(label)}</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p></article>`).join("\n")}
        </div>
      </section>`;
    case "model":
      return `      <section class="panel">
        <span class="label">${escapeHtml(section.title)}</span>
        <p class="section-lead">${escapeHtml(section.body)}</p>
        <div class="model-grid">
${section.nodes.map(([name, role, job]) => `          <article class="model-node"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(role)}</span><p>${escapeHtml(job)}</p></article>`).join("\n")}
        </div>
      </section>`;
    case "lanes":
      return `      <section class="panel">
        <span class="label">${escapeHtml(section.title)}</span>
        <div class="lane-grid">
${section.lanes.map(([name, label, body], index) => `          <article class="lane-card lane-${index + 1}"><span>${escapeHtml(label)}</span><h2>${escapeHtml(name)}</h2><p>${escapeHtml(body)}</p></article>`).join("\n")}
        </div>
      </section>`;
    case "hierarchy":
      return `      <section class="panel">
        <span class="label">${escapeHtml(section.title)}</span>
        <div class="hierarchy">
${section.nodes.map(([name, body]) => `          <div class="node"><strong>${escapeHtml(name)}</strong><p>${escapeHtml(body)}</p></div>`).join("\n")}
        </div>
      </section>`;
    case "flow":
      return `      <section class="panel">
        <span class="label">${escapeHtml(section.title)}</span>
        <div class="flow">
${section.steps.map(([name, body], index) => `          <article class="flow-step"><span class="number">${index + 1}</span><strong>${escapeHtml(name)}</strong><p>${escapeHtml(body)}</p></article>`).join("\n")}
        </div>
      </section>`;
    case "table":
      return `      <section class="panel">
        <span class="label">${escapeHtml(section.title)}</span>
        <table class="matrix">
          <thead><tr>${section.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
          <tbody>
${section.rows.map((row) => `            <tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("\n")}
          </tbody>
        </table>
      </section>`;
    case "callout":
      return `      <section class="callout"><strong>${escapeHtml(section.title)}</strong><p>${escapeHtml(section.body)}</p></section>`;
    case "command":
      return `      <section class="panel command-panel"><span class="label">${escapeHtml(section.title)}</span><pre class="code-block">${escapeHtml(section.command)}</pre></section>`;
    case "api":
      return `      <section class="panel">
        <span class="label">${escapeHtml(section.title)}</span>
        <div class="api-grid">
${section.groups.map(([label, items]) => `          <article class="api-group"><span class="label">${escapeHtml(label)}</span>${chipRow(items)}</article>`).join("\n")}
        </div>
      </section>`;
    default:
      return "";
  }
}

function renderSkillBlueprint(content, locale, cssHref, doc) {
  const body = `${hero({
    ...content,
    chips: ["Name " + content.title.split(" ")[0], "Package " + content.packageId, "Approval-gated", "Auditable"]
  })}

      <section class="panel skill-command">
        <span class="label">Creation instruction</span>
        <pre class="code-block">${escapeHtml(content.command)}</pre>
      </section>

      <section class="skill-blueprint-grid">
        <article class="skill-card"><span class="label">Use when</span><ul>${content.useWhen.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></article>
        <article class="skill-card"><span class="label">Implement with</span>${chipRow(content.tools)}</article>
        <article class="skill-card warning-card"><span class="label">Approval / safety gate</span><ul>${content.rules.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></article>
      </section>

      <section class="panel prompt-template-panel">
        <span class="label">Skill prompt skeleton</span>
        <pre class="code-block">${escapeHtml(skillPromptTemplate(content))}</pre>
      </section>

      <section class="panel">
        <span class="label">Expected output contract</span>
        ${chipRow(content.output)}
      </section>`;
  return page(content, locale, cssHref, body, doc.className);
}

function skillPromptTemplate(content) {
  return [
    `Role: You are ${content.title}.`,
    "Use this skill only when the user's request matches the Use When cases.",
    "Required inputs: user request, approved source ids or configured object ids, actor email, target route/metric/destination when applicable.",
    "Must do:",
    ...content.rules.map((rule) => `- ${rule}`),
    "Return:",
    ...content.output.map((item) => `- ${item}`),
    "Stop and ask one concise question when the target object, permission, approval, or requested output is ambiguous.",
    "Fail closed when approval, configured id, permission, or audit reason is missing."
  ].join("\n");
}

async function writeLocalizedDocs() {
  for (const [locale] of Object.entries(locales)) {
    const localeDir = path.join(docsDir, locale);
    await mkdir(localeDir, { recursive: true });

    for (const doc of docs) {
      const content = doc.content[locale];
      const html = (doc.render ?? renderDoc)(content, locale, "../docs-visual.css", doc);
      await writeFile(path.join(localeDir, doc.file), trimTrailingWhitespace(html), "utf8");
    }
  }

  for (const doc of docs) {
    const html = (doc.render ?? renderDoc)(doc.content.en, "en", "./docs-visual.css", doc);
    await writeFile(path.join(docsDir, doc.file), trimTrailingWhitespace(html), "utf8");
  }
}

await writeLocalizedDocs();
console.log(`Generated ${docs.length * Object.keys(locales).length} localized docs under ${docsDir}`);
