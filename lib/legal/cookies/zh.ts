import {
  LEGAL_CONTROLLER,
  type CookiePolicyDocument,
} from "../governance";

export const cookiePolicyZh: CookiePolicyDocument = {
  locale: "zh",
  inventory: [
    {
      name: "sb-*（Supabase Auth 会话 Cookie）",
      purpose: "维持已登录用户的会话状态、支持 PKCE 身份验证流程、授权访问用户面板并保护账户安全。",
      category: "严格必要 / 安全类",
      storage: "HTTP Cookie（由 @supabase/ssr 管理）",
      dataScope: "访问令牌、刷新令牌及身份验证会话状态数据。",
      retention: "依据 Supabase Auth 会话配置保存（直至退出登录或会话过期）。",
      triggerCondition: "用户登录、注册或访问平台受保护区域时触发。",
      removalCondition: "用户退出登录、会话过期或在浏览器中手动清除 Cookie。",
      provider: "Supabase（应用程序第一方域名）",
    },
    {
      name: "wm_locale",
      purpose: "记住用户选择的平台界面语言，并在用户面板中保持一致的语言显示。",
      category: "严格必要 / 功能类（语言偏好）",
      storage: "浏览器 Cookie",
      dataScope: "语言代码：pl、en、de、uk、es、fr 或 zh。",
      retention: "365 天（31,536,000 秒）。",
      triggerCondition: "用户切换语言版本或从所选语言环境进入用户面板时触发。",
      removalCondition: "365 天到期后失效，或在浏览器设置中删除 Cookie。",
      provider: "WolneMoce（第一方）",
    },
    {
      name: "wm_cookie_consent",
      purpose: "记录用户在 Cookie 横幅中的选择、校验决定有效期（V3 架构）并在多个浏览器标签页间同步状态。",
      category: "严格必要（同意选择留痕）",
      storage: "浏览器 Cookie（主数据源）+ localStorage 副本",
      dataScope: "架构版本（3）、类别设置（必要、分析、营销）、工具启用状态以及保存与到期日期。",
      retention: "同意有效期为 180 天（应用技术参数，非法律强制期限）。Cookie 具有 180 天浏览器原生生命周期，而 localStorage 在浏览器中不会自动过期——超过有效期后，应用会拒绝无效同意并不再使用，但单纯读取操作不会自动从 localStorage 中物理删除该条目。",
      triggerCondition: "用户在 Cookie 横幅或“Cookie 设置”面板中保存选择时触发。",
      removalCondition: "180 天有效期届满（不再继续使用）、保存新选择时发生物理替换、写入失败触发失效，或用户在浏览器设置中手动清除网站数据。",
      provider: "WolneMoce（第一方）",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "在从报价详情页跳转至完整 RFQ 表单时，临时保存用户填写的报价询盘（RFQ）草稿。",
      category: "严格必要 / 功能类（应用户请求的表单功能）",
      storage: "浏览器 sessionStorage",
      dataScope: "与所选报价关联的 RFQ 表单草稿字段（绝不写入营销 Cookie）。",
      retention: "仅限当前浏览器标签页会话期间。",
      triggerCondition: "用户在内嵌 RFQ 表单中输入内容时触发。",
      removalCondition: "提交 RFQ 表单、清除草稿或关闭浏览器标签页时删除。",
      provider: "WolneMoce（第一方）",
    },
    {
      name: "wm_utm",
      purpose: "历史机制 —— 自动 UTM 推广归因目前暂时停用；本条目仅用于选择性清理历史浏览器记录。",
      category: "可选 —— 营销类（当前未激活 / 历史清理）",
      storage: "浏览器 Cookie + localStorage 副本（如未来恢复则使用 UTM V2 封装）",
      dataScope: "当前不写入任何新数据。如未来重新启用，严格限定最多 4 个字段：utm_source、utm_medium、utm_campaign、utm_content 及有效期元数据。",
      retention: "当前无新写入 —— 应用加载时选择性清理旧记录（localStorage 不具备浏览器原生自动过期机制）。如未来恢复：最长 30 天（Cookie 原生有效期），且不超过 180 天同意有效期。",
      triggerCondition: "当前不触发（保护模式 OFF —— 无论同意状态如何均不创建新记录）。",
      removalCondition: "保护模式下由应用自动选择性清理（在浏览器能力范围内），或由用户手动清除网站数据。",
      provider: "WolneMoce（第一方）",
    },
  ],
  sections: [
    {
      id: "operator-and-contact",
      title: "平台运营方与联系方式",
      paragraphs: [
        `${LEGAL_CONTROLLER.brand} 门户网站（${LEGAL_CONTROLLER.domain}）的运营方及关联数据控制者为：${LEGAL_CONTROLLER.legalName}，地址：${LEGAL_CONTROLLER.address}，税号 NIP：${LEGAL_CONTROLLER.nip}。`,
        `如您对 Cookie、浏览器本地存储技术及隐私保护有任何疑问，可通过电子邮件 ${LEGAL_CONTROLLER.email} 或电话 ${LEGAL_CONTROLLER.phone} 与我们联系。`,
      ],
    },
    {
      id: "definition-and-legal-framework",
      title: "什么是 Cookie 及适用法律依据",
      paragraphs: [
        "Cookie 是由浏览器存储在用户终端设备上的小型文本文件。浏览器存储机制（如 localStorage 和 sessionStorage）亦可实现类似功能。",
        "在用户终端设备上存储信息或访问已存储的信息，主要受 2024 年 7 月 12 日颁布的波兰《电子通信法》（PKE）第 399 条及第 400 条约束；凡涉及个人数据处理的，亦适用欧盟《通用数据保护条例》（GDPR，欧盟条例 2016/679）。",
        "为提供用户明确请求的服务所严格必要的技术（例如维持登录会话、记住语言偏好、保存同意决定或保留临时 RFQ 表单草稿）无需另行获取营销同意即可使用。所有可选技术均须事先征得用户明确、知情且自愿的同意（严格选择加入 / strict opt-in 模式）。",
      ],
    },
    {
      id: "technology-inventory",
      title: "平台实际使用的技术清单",
      paragraphs: [
        "下表完整列出了平台中涉及的 Cookie 与浏览器存储机制，并明确标注当前处于停用状态的技术（包括暂时停用且仅执行选择性清理的 wm_utm 机制）。",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Cookie 同意机制（V3 架构）与有效期规则",
      paragraphs: [
        "平台采用基于版本化架构 V3 的严格选择加入（strict opt-in）同意机制。由于目前所有可选工具（GA4 分析、Meta Pixel 与自动 UTM 归因）均处于未激活状态，平台仅使用严格必要技术，且不会就未确定的未来用途征集同意。",
      ],
      bullets: [
        "同意决定记录的有效期为 180 天（应用技术参数，而非法律强制期限）。wm_cookie_consent Cookie 具有 180 天浏览器原生有效期，而 localStorage 副本不会在浏览器中自动过期——超过有效期后，应用会拒绝无效同意并不再继续使用（并重新提示选择），但单纯读取操作不会从 localStorage 中物理删除该条目；物理删除或替换仅在保存新选择、写入失败触发失效或用户手动清除网站数据时发生。此外，应用会在浏览器能力范围内对历史 wm_utm 记录执行独立的选择性物理清理（同时针对 Cookie 与 localStorage）。",
        "持久化选择的主来源为 wm_cookie_consent Cookie，并辅以 localStorage 副本实现标签页同步。如 Cookie 缺失、损坏、过期或两端不一致，应用不会启动任何可选工具。",
        "所有可选类别默认均未勾选，且在类别下无启用工具时保持停用状态。用户可随时打开 Cookie 设置并确认仅使用必要技术。",
        "未来如启用任何分析或营销工具或变更处理目的，均须事先更新告知并另行征得明确同意——先前选择不构成自动授权。",
        "浏览器限制说明：如浏览器设置或插件阻止写入或删除 Cookie 与 localStorage，应用会在当前会话中阻止可选工具并显示错误提示，但无法保证永久物理清除被浏览器自身锁定的原有数据。",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "暂时停用的 UTM 推广归因机制（V2 封装）",
      paragraphs: [
        "自动 UTM 推广归因属于已预置的营销功能，目前在隐私保护模式下暂时停用。平台在浏览器端及受管服务端注册流程中均不运行该机制：",
      ],
      bullets: [
        "不写入新记录：即使此前曾授予营销同意，平台也不会从页面网址捕获新的 UTM 参数，也不会向 Cookie 或 localStorage 写入新的 wm_utm 记录。",
        "选择性清理旧记录：应用加载时会在浏览器技术允许的范围内选择性删除 Cookie 和 localStorage 中可能残留的旧版 wm_utm，且不影响登录会话、wm_locale 语言偏好、wm_cookie_consent 或 RFQ 草稿，亦不修改网址参数。",
        "电子邮件与 Google OAuth 注册保护：在保护模式下，服务器在电子邮件注册中忽略 UTM 参数，Google OAuth 注册与登录亦不执行自动 UTM 归因。缺少归因绝不影响注册或登录。",
        "独立的自愿问卷：用户可在注册时或在登录后于用户面板中一次性自愿说明获知本平台的渠道（“您是如何得知我们的？” / referral_source）。填写回答并非强制要求，也可跳过该问卷。保存回答或跳过记录并非 Cookie，独立运行，并用于避免再次显示该问卷。",
        "面向未来恢复的保留规则：已加固的底层代码（V3 营销同意、最多 4 个字段 utm_source、utm_medium、utm_campaign、utm_content 的 UTM V2 封装、最长 30 天且不超过 180 天同意有效期、拒绝历史记录）保持停用，且无法通过网址参数、Cookie 或环境变量开启。",
      ],
      afterBulletsParagraphs: [
        "设备端与 Supabase 数据库数据的区分：暂时停用 UTM 及清理浏览器本地 wm_utm 并不意味着平台此前从未处理过 UTM，也不意味着 Supabase 数据库中的历史记录已被自动清除。此前创建的账户仍可能留存历史 UTM 字段；如需申请删除，请联系 kontakt@wolnemoce.com（详见《隐私政策》）。",
      ],
    },
    {
      id: "external-tools-status",
      title: "外部工具状态（分析、广告与身份验证）",
      paragraphs: [
        "为避免对实际追踪范围产生任何误解，以下明确区分平台自有机制与外部工具：",
      ],
      bullets: [
        "自有 UTM 归因（WolneMoce）—— 当前暂时停用（保护模式 OFF；无新写入，仅选择性清理浏览器旧记录）。",
        "Google Analytics 4（GA4）—— 当前未激活（INACTIVE）。生产环境未配置测量 ID；代码仅预置 Basic Consent Mode（严格 opt-in、获得分析同意前不加载脚本，且广告信号 ad_storage、ad_user_data 和 ad_personalization 保持永久拒绝）。",
        "Meta Pixel —— 当前未激活（INACTIVE）。生产环境未配置 Pixel ID；代码仅预置严格 opt-in 加载与同意撤回处理。",
        "Google OAuth —— 可选的身份验证（登录与注册）机制，不属于分析或营销追踪工具，且不执行自动 UTM 归因。",
        "Vercel Web Analytics —— 应用代码中未安装亦未集成该组件（浏览器端不加载测量脚本）；Vercel 平台控制台中的开关状态需由项目所有者另行确认并关闭。",
      ],
      afterBulletsParagraphs: [
        "Cookie 横幅设置绝不代表同意 Google Ads、订阅邮件通讯、电子邮件/短信直复营销或向未激活服务商传输数据。未来如需启用 UTM、GA4、Meta Pixel 或其他工具，均须另行审批、更新披露信息并重新征得用户同意。",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth、基础设施与 Signed URLs",
      paragraphs: [
        "Supabase Auth 会话机制对于维持登录状态、保护用户面板访问以及防止未经授权访问表单属于严格必要。",
        "基础设施服务商（Vercel 与 Supabase）可能处理路由、可用性保障及防御攻击和滥用所需的技术网络参数与服务器日志。",
        "企业公开展示的案例图片存储于公共 Supabase Storage 存储桶（company-project-images）中，不使用限时链接。限时访问链接（Signed URLs）仅用于安全下载私有 RFQ 附件，既不是 Cookie，也不是追踪技术。",
      ],
    },
    {
      id: "managing-and-withdrawing-consent",
      title: "管理同意与删除 Cookie",
      paragraphs: [
        "用户可随时打开设置面板、调整所选类别或完全撤回先前授予的同意，且不影响使用平台的核心功能。",
        "撤回同意后，应用程序将选择性删除其可访问的、与所撤回类别关联的可选 Cookie 及本地存储记录（包括撤回营销同意时删除 wm_utm，以及未来如启用外部工具时删除应用可访问的 _ga、_ga_*、_gid、_gat、_fbp、_fbc 等），且不会影响 Supabase 会话 Cookie、wm_locale 语言偏好或 RFQ 表单草稿。",
        "应用程序在技术上无法直接删除属于第三方外部域名的 Cookie 或带有 HttpOnly 标记的 Cookie；用户可在自身浏览器的隐私设置中另行删除。",
      ],
    },
    {
      id: "effects-of-disabling-storage",
      title: "禁用 Cookie 与浏览器存储的影响",
      paragraphs: [
        "拒绝或撤回可选同意不会限制浏览报价、发布需求、注册账户、电子邮件登录或 Google OAuth 登录。",
        "但如在浏览器设置中禁用严格必要的 Cookie 或本地存储，则可能导致无法正常登录、无法保持用户面板会话、无法记住语言选择或无法持久保存 Cookie 横幅决定。",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Cookie 政策变更与版本管理",
      paragraphs: [
        "本 Cookie 政策在文件页眉标明文件编号、版本号与生效日期。在引入新类别技术、更换服务方或启用需征得用户同意的工具之前，本政策将预先更新。",
        "历史版本记录保存在项目代码仓库中，以满足问责要求。",
      ],
    },
  ],
};
