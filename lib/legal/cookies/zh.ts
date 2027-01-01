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
      purpose: "记录用户在 Cookie 横幅中的选择、校验同意有效性（V3 架构）并在多个浏览器标签页间同步状态。",
      category: "严格必要（同意选择留痕）",
      storage: "浏览器 Cookie（强制主数据源）+ localStorage 镜像副本",
      dataScope: "架构版本（3）、同意标识（necessary、analytics、marketing）、服务商激活标识以及 updatedAt 与 expiresAt 时间戳。",
      retention: "180 天（应用层技术参数，并非法律强制期限）。",
      triggerCondition: "用户在 Cookie 横幅或“Cookie 设置”面板中保存选择时触发。",
      removalCondition: "180 天到期、用户修改选择、浏览器清除网站数据或写入失败触发失效。",
      provider: "WolneMoce（第一方）",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "在从报价详情页跳转至完整 RFQ 表单时，临时保存用户填写的报价询盘（RFQ）草稿。",
      category: "严格必要 / 功能类（应用户请求的表单功能）",
      storage: "浏览器 sessionStorage",
      dataScope: "与指定 offerId 关联的 RFQ 表单草稿字段（绝不写入营销 Cookie）。",
      retention: "仅限当前浏览器标签页会话期间。",
      triggerCondition: "用户在内嵌 RFQ 表单中输入内容时触发。",
      removalCondition: "提交 RFQ 表单、清除草稿或关闭浏览器标签页时删除。",
      provider: "WolneMoce（第一方）",
    },
    {
      name: "wm_utm",
      purpose: "用于电子邮件注册流程的可选自有营销活动来源归因。",
      category: "可选 —— 营销类",
      storage: "浏览器 Cookie + localStorage 镜像副本（UTM V2 封装）",
      dataScope: "严格限定为 4 个字段：utm_source、utm_medium、utm_campaign、utm_content，以及封装版本（2）、V3 同意绑定与有效期元数据。",
      retention: "最长 30 天，且绝不超过当前营销同意的有效截止日期（180 天）。",
      triggerCondition: "仅在事先授予有效 V3 营销同意且当前 URL 含有 UTM 参数时触发。",
      removalCondition: "拒绝、撤回或营销同意过期、其他标签页删除同意或超过 30 天有效期时删除。",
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
        "下表完整列出了当前平台代码中实际部署并启用的 Cookie、localStorage 及 sessionStorage 机制。本政策不将未启用的工具描述为正在运行。",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Cookie 同意机制（V3 架构）与有效期规则",
      paragraphs: [
        "平台采用基于版本化架构 V3（CONSENT_SCHEMA_VERSION = 3）的严格选择加入（strict opt-in）同意机制。在用户主动选择前，所有可选类别（分析类与营销类）默认均处于未勾选状态。",
      ],
      bullets: [
        "同意记录的有效期为 180 天。该期限属于应用程序设定的技术参数，而非法律强制规定的期限。",
        "有效持久化同意的强制来源为 wm_cookie_consent Cookie，并辅以 localStorage 镜像以实现浏览器多标签页同步。如 Cookie 缺失、数据损坏、已过期或两处存储不一致，应用将以安全关闭模式（fail-closed）运行，不启动任何可选机制。",
        "用户可仅勾选个别类别、拒绝全部可选类别，并可随时修改或撤回已作出的同意。",
        "如处理范围或目的发生实质变更（例如在类别下新增处理目的），系统将升级同意架构版本，使旧版同意失效并重新提示用户选择。",
        "浏览器限制说明：如用户浏览器设置或插件同时阻止写入和删除 Cookie 与 localStorage，应用将在当前运行会话中阻止可选机制（runtime denial lock）并显示错误提示；但在手动刷新页面后，应用无法保证永久清除被浏览器自身锁定的原有数据。",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "可选 UTM 推广归因机制（V2 封装）",
      paragraphs: [
        "自有 UTM 归因仅用于衡量用户通过何种营销活动访问并注册平台账户。UTM 机制被归类为可选营销技术，严格遵循以下技术约定：",
      ],
      bullets: [
        "前置同意要求：在用户授予有效的 V3 营销同意前，系统不会向 Cookie 或 localStorage 写入 UTM 参数。无同意或仅授予分析类同意时，均不记录亦不读取 UTM。",
        "格式与最小化数据范围：数据仅以与当前 V3 同意时间戳绑定的版本化 UTM V2 封装保存，最多包含四个字段：utm_source、utm_medium、utm_campaign 和 utm_content（不复制完整 URL，也不包含 OAuth 令牌）。",
        "保存期限：自捕获起最长 30 天，且绝不超过当前营销同意的到期时间（180 天）。普通读取不会延长有效期。",
        "不恢复历史记录：不带 V2 版本或在当前同意之前留存的历史记录将被拒绝，不会被恢复使用。",
        "电子邮件注册校验：在提交注册表单前，浏览器与服务器均会再次校验 V3 同意有效性及 UTM V2 封装一致性。缺少归因数据绝不会阻止注册或登录。",
        "Google OAuth 不启用自动归因：通过 Google OAuth 注册或登录时，系统不会向数据库传递或写入 utm_* 参数。",
        "独立的自愿问卷：注册表单中的“您是如何得知我们的？”下拉框（referral_source）属于用户主动填写的自愿声明，并非 Cookie，不受营销同意影响。",
      ],
      afterBulletsParagraphs: [
        "设备端与数据库数据的区分：拒绝、撤回或营销同意过期会删除浏览器 Cookie 和 localStorage 中的本地 wm_utm 记录，并停止后续归因；但不会自动删除此前完成电子邮件注册时已写入 Supabase 数据库的 UTM 参数。如需申请删除数据库中已保存的归因数据，请联系 kontakt@wolnemoce.com（详见《隐私政策》）。",
      ],
    },
    {
      id: "external-tools-status",
      title: "外部工具状态（分析、广告与身份验证）",
      paragraphs: [
        "为避免对实际追踪范围产生任何误解，以下明确区分平台自有机制与外部工具：",
      ],
      bullets: [
        "自有 UTM 归因（WolneMoce 第一方）—— 作为可选营销功能实现，仅在有效 V3 营销同意后启用。",
        "Google Analytics 4（GA4）—— 当前未激活（INACTIVE）。生产环境未配置测量 ID；代码仅预置 Basic Consent Mode（严格 opt-in、获得分析同意前不加载脚本，且广告信号 ad_storage、ad_user_data 和 ad_personalization 保持永久拒绝）。",
        "Meta Pixel —— 当前未激活（INACTIVE）。生产环境未配置 Pixel ID；代码仅预置严格 opt-in 加载与同意撤回处理。",
        "Google OAuth —— 可选的身份验证（登录与注册）机制，不属于分析或营销追踪工具，且不执行自动 UTM 归因。",
        "Vercel Web Analytics —— 应用代码中未安装亦未集成该组件（浏览器端不加载测量脚本）；Vercel 平台控制台中的开关状态需由项目所有者另行确认并关闭。",
      ],
      afterBulletsParagraphs: [
        "在 Cookie 横幅中授予营销同意仅适用于上述明确说明的类别（当前仅为自有 UTM 归因），不代表同意 Google Ads、订阅邮件通讯、电子邮件/短信直复营销或向未激活服务商传输数据。未来如需启用 GA4、Meta Pixel 或其他外部工具，均须另行审批、更新披露信息并重新确认同意。",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth、基础设施与 Signed URLs",
      paragraphs: [
        "Supabase Auth（@supabase/ssr）会话机制对于维持登录状态、保护用户面板访问以及防止未经授权访问表单属于严格必要。",
        "基础设施服务商（Vercel 与 Supabase）可能处理路由、可用性保障及防御攻击和滥用所需的技术网络参数与服务器日志。",
        "用于安全下载私有 RFQ 附件及图片的限时访问链接（Signed URLs）既不是 Cookie，也不是追踪技术。",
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
