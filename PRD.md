# 本地记忆助理 · 产品需求文档

| 项目 | 内容 |
|---|---|
| 文档版本 | v0.37（草稿，待评审） |
| 日期 | 2026-11-17 |
| 事实依据 | 《技术白皮书 · 隐私与反锁定》Ver 1.2（2026-10-27）、[《选定方案与实施路线》仓库对齐版 v1.6](./IMPLEMENTATION_ROADMAP.md) |
| 状态 | 待评审。评审通过后升 v1.0，此后任何范围变更需在文末「变更记录」留痕 |
| 读者 | 执行团队：Android 客户端、同步与存储、测试 |

---

## 0. 这份文档怎么用

一句话：**它只回答「做什么」和「做到什么程度算完成」**，不回答「为什么这么设计」（那是白皮书），也不回答「具体怎么写」（那是施工图）。

三份文档的优先级，按冲突时算：

1. 与隐私、架构性质相关的判断，**以白皮书为准**
2. 与功能范围、验收判据相关的判断，**以本文为准**
3. 实现细节三份都没写清的，由实现方决定，并回写本文

除下述已经批准的 A3 例外外，白皮书里的六条公理是**否决项**；本文不自行扩张或豁免它们。

**A3 的既有例外（2026-10-28，PRD v0.2）**：外部白皮书 Ver 1.2 的 A3 仍要求内核保持 pristine、零补丁，
本仓已经批准 §5.4 的 **fork + 受控补丁**，两种口径不能同时宣称成立。
本仓执行 §5.4 的优先配置/插件/客户端、补丁登记与升级回归规则；其他隐私和 Android 运行边界继续适用。
外部原 HTML 保留原样，未声称白皮书已经修订；当前施工采用仓库对齐版路线，原件与逐项核对见
[T-14 记录](./evidence/t14.md)。

---

## 1. 一句话定义

**一个装在手机上的聊天窗口，它记得住事，而它的记忆是你能用记事本打开的文件。**

展开说三件事：

- 手机端不依赖电脑、不依赖服务器、不依赖账号，装上就能用
- 它记得的东西落在一个目录里，插上数据线就能看见、能复制、能删
- 它调用的模型由使用者自己指定，换模型不改产品

---

## 2. 背景

现有的 AI 助理产品有三重让渡：把记忆让渡给平台（存在别人的数据库里，退出即清零）、把模型让渡给供应商（换不了，或者换了要重买）、把数据让渡给云端（明文上传，留不留存只能信合同）。

这三重让渡在「公司内部项目」的语境下尤其别扭：内部资料不该因为一次提问就出境，工具也不该因为换了模型供应商就重新学一遍使用者的习惯。

本产品把这三点收回来，代价是主动放弃一部分能力——不执行工具、不做信息流、不做多端实时协同。这个取舍是刻意的，后面「非目标」一节逐条写明理由。

---

## 3. 目标与非目标

### 3.1 目标

| 编号 | 目标 | 判定方式 |
|---|---|---|
| G1 | 手机端自足：不连电脑、不连服务器，完成一轮带记忆的对话 | 飞行模式下打开 App，能读历史、能看记忆；联网后能对话 |
| G2 | 记忆是明文文件，归使用者所有 | 插数据线在电脑上能看到 `MEMORY.md` 与 `notes/`，记事本可读 |
| G3 | 记忆在持续对话与重启后有效 | 关掉 App 重开或原地整理后，仍继续同一会话，上一轮说过的事实仍然生效 |
| G4 | 模型可换，换模型不动记忆 | 改配置里的接口地址与密钥，历史记忆与笔记不受影响 |
| G5 | 隐私主张可自查，不靠信任 | 权限清单、出站连接、记忆文件三项均可由使用者独立验证 |

### 3.2 非目标（本期明确不做）

| 不做的事 | 理由 |
|---|---|
| 在手机上运行完整的 Agent 内核 | 手机不执行工具，内核的全部复杂度（循环、审批、进程保活）都用不上。跑起来只会带来体积、耗电与兼容性问题 |
| 工具执行、命令执行、浏览器操控 | 手机上没有可被操控的桌面环境；这也是「不需要审批流」的前提 |
| 信息流、任务看板、语音、IM 渠道 | 属于另一个产品形态，做了就是重做一个产品，会摊薄记忆这一件事的质量 |
| 账号体系、云端托管、订阅 | 与「无账号也能全功能运行」直接冲突 |
| 多用户、团队协作、共享记忆 | 记忆的语义是「关于我」，多人共享会让它退化成公共文档 |
| 应用商店上架 | 本期按自签名分发自用；技术上已无障碍（不再下发可执行内容），但不是本期目标 |
| 服务端参与任何内容判断 | 中转方只存密文，不定序、不解析、不知道文件名 |

---

## 4. 用户与场景

### 4.1 用户

**主要用户**：内部开发者本人及同组同事。技术背景，愿意填一次 API Key，能接受「没有开箱即用的免费额度」。

**未来用户**：公开分发后的个人用户。特征是「在意数据归属，愿意为自主性付一次配置成本」。

不服务的用户：期待「下载即用、免配置、有免费额度」的普通消费者。这个人群需要服务提供者承担全部责任，与本产品的形态不兼容。

### 4.2 场景

| 场景 | 现在的做法 | 用本产品 | 成功的样子 |
|---|---|---|---|
| 通勤路上想到一件事 | 记在备忘录，回公司再整理 | 直接问，它结合已有记忆回答 | 回答里带出了上个月定过的口径 |
| 手机上收到一份报价单 | 存到微信收藏，回头找不到 | 长按文件 → 分享到本 App → 直接问「金额多少」 | 不用先保存、不用记路径 |
| 换了模型供应商 | 工具要重学一遍使用习惯 | 改接口地址，记忆照旧 | 换模型后第一句回答仍然知道「我偏好短答」 |
| 想看看它到底记住了什么 | 无（平台不给看） | 打开记忆页，或插电脑看文件 | 逐条可见，可改、可删 |
| 手机丢了 | 数据在云端，改密码了事 | 撤销配对，旧设备解不开新数据 | 决策清楚：历史已泄露的追不回，但新数据安全 |

---

## 5. 产品形态

### 5.1 三端职责

| 端 | 是什么 | 谁来做 | 本期范围 |
|---|---|---|---|
| 桌面（Windows / Linux） | Hermes 官方客户端 + 内核，负责工具执行、技能、定时任务 | 本团队维护的 fork（受控补丁，见 §5.4） | 配置、验证，及 §5.4 登记表内的内核改动 |
| Android | 自研 App，负责对话、记忆、读文件 | 本团队 | 客户端主体开发工作在这里 |
| 同步中转 | 哑存储，只存密文对象 | 本团队（可先用现成对象存储） | 独立里程碑，见 §10 |

### 5.2 一条硬边界

**Android 端不运行 Hermes 内核、不执行任何二进制、不监听任何端口、不常驻后台服务。**

这条边界决定了后面所有需求的形状。它带来三个直接结果：

1. 没有工具执行，就没有「批准 / 澄清 / 提权 / 密钥」四类需要当场回答的请求，也就没有 WebSocket 与事件重放
2. 没有常驻进程，就没有保活、电池白名单、后台被杀后的状态恢复
3. 没有可执行内容，安装包里就不需要声明任何存储权限，也不受商店「禁止下发可执行代码」的限制

### 5.3 两端为什么能共享记忆

**它们共享的不是协议，是目录。**

桌面内核读写 `memories/`、`notes/`、`SOUL.md`；手机 App 读写同一批文件（各自设备上的副本，经同步对齐）。任何一端换实现、加能力，都不需要另一端同意。

这条设计的一个副作用值得写下来：**手机端因此天然免疫「会话不连续」**。会话归 App 自己管，每次发送前重读记忆，不存在「记忆更新了但会话里还是旧快照」这个问题（桌面端有，是内核为保前缀缓存刻意做的）。

### 5.4 桌面端的版本策略

桌面端以官方发行版为基座，由本团队维护一个 fork。定制优先落在配置、插件、客户端三层；
只有少数几处在插件层无法实现，才允许直接改内核，且必须登记（见本节末表）。

它的版本必须被钉住，否则白皮书里的「跑的内核就是我要的那一版」这条承诺会落空。

| 项 | 规定 |
|---|---|
| 版本 | `上游版本-fork.<N>`，例 `0.22.5-fork.1`。换上游基座时 N 归 1；同一基座上重新出包则 N+1。同时固定提交号，不使用 `latest` |
| 跟随节奏 | 跟随上游**稳定 Release tag**（不含 pre-release / RC）；合入前先在分支跑完回归，不直接进 `main` |
| 改造 | 以 fork 为基座。定制优先落在配置、插件、客户端三层；确实做不到时才允许打补丁，且必须登记进下表 |
| 升级失败 | 停在已固定的版本继续用，不阻塞手机端 |

**版本号（2026-11-17 起）**：fork 采用**独立版本线**，当前为 `0.4.0+kaltsit`，不跟随上游版本号；
上游基座另行记录（见下）。裸 `0.4.0` 会与其他 fork / 衍生发行撞车且分不清谁是谁，带后缀才能一眼认出本发行。
2026-11-17 用户指令：安装包与软件本体**统一为同一字符串**（此前是 `-lungo` / `+lungo` 两套拼写）。

代价只有一条，必须知道：

- **本仓自己的版本语法不认它。** `hermes_cli/update_channel.py:67` 的 `STABLE_TAG_RE` 只认 `vX.Y.Z`，`scripts/releases/semver.py` 只额外接受 canary 的 `+canary.<stamp>`。`+kaltsit` 不属于这两类，**不得喂进那两套校验器**——我们不跑上游 release 流水线，也不开自动更新（§5.5），所以它只出现在安装包与包元数据里，进不去那些路径。

**同一个 release，同一个字符串**：

| 位置 | 写法 | 为什么 |
|---|---|---|
| 桌面端 `apps/desktop/package.json` | `0.4.0+kaltsit`（SemVer build metadata） | electron-builder 对每段 parseInt 得 `0.4.0.0`（NSIS VIProductVersion 合法），`prerelease()` 为 null 不影响 channel（channel 由 `HERMES_PAYLOAD_TAG` 决定）；`+` 在 Windows 文件名里合法 |
| Python `pyproject.toml` | `0.4.0+kaltsit`（PEP 440 本地版本） | PEP 440 本地版本段恰好就是 `+<ident>` 形态 |

`+kaltsit` 是 SemVer build metadata 与 PEP 440 本地版本的交集写法——唯一能让两处同串的形态。
两处都写 `0.4.0+kaltsit`，含义相同：fork 当前版本（独立版本线，不随上游发版变化）。

**受控补丁登记表**。往内核里加一处改动，就必须在这里加一行；表里没有的改动视为违规改造。

| 文件 | 改什么 | 对应需求 | 冲突风险 |
|---|---|---|---|
| `agent/system_prompt.py` | 调整 volatile 层内 skills 索引与 `MEMORY` / `USER` 的相对位置，并在 `USER` 之后插入笔记清单段 | §7.5、记 04 | 中：改变前缀缓存的复用边界；上游每次动拼装顺序都会冲突 |
| `hermes_notes/store.py`（新增模块）、`agent/system_prompt.py` | `notes/` 目录扫描与清单渲染——插件层无 profile-scoped 文件扫描/内存快照接入点，故由内核按 T-04 实现；内核侧只加一处挂钩（`_memory_parts` 末尾追加清单） | 记 04 / 05、§7.4 | 低：独立扫描/渲染模块加系统提示词接入；会话内仍冻结到启动/压缩重建 |
| `tools/memory_tool_store.py` | 超限拒绝报文补「当前剩余可用字符数」，与「超出 N 字符」并列（T-01，§7.2 / 记 03） | 记 03、§7.2 | 低：只改提示文案与计数入参，不改写入与拒绝语义 |
| `hermes_cli/config_defaults.py`、`hermes_cli/source_check.py`、`hermes_cli/web_routers/actions.py` | 默认关闭版本与插件被动更新检查；桌面 CLI 探针和 HTTP 轮询须经过 passive 门禁，缺少配置也不外联；显式检查保持可用，禁用结果不冒充检查完成 | 隐 02、§5.5、T-11 | 中：上游默认值和 passive 判定可能变动；需保留 opt-in、显式检查和客户端状态映射测试 |
| `scripts/install.ps1`、`scripts/install.sh`、`setup-hermes.ps1`、`setup-hermes.sh`、`pm/local_tools.py`、`pm/install.py`、`pm/_uv.py`、`pm/packages.py`、`pm/cli.py` | 安装、开发环境初始化和后续 PM 操作优先复用兼容的本机工具与基础解释器；缺失或不兼容才安装锁定版本。两处例外：MCP stdio 的 `uv`/`uvx` 仍只取受管副本（`pm/install.py::uv_launcher` 不参与本机复用），锁文件里的版本号非纯数字（fixture 或通道名）时一律不复用本机 uv，直接安装锁定制品 | §5.5、T-16 | 中：涉及工具解析、版本检查和环境传递；跨目标打包仍按锁文件制作自包含产物 |
| `tools/memory_tool_store.py`、`tools/memory_tool.py`、`hermes_cli/config_defaults.py`、`agent/agent_init.py` | `MEMORY.md` 模型写入默认 3000、可配置、`0` 表示不限；`USER.md` 默认不限；计数改为码点 + 簇尾归并；超限整次拒绝并返回实际字符数与上限 | 记 03、§7.2、D6/D7 | 中：与上游默认 2200/1375 不同，升级时按本表逐条 rebase；只约束模型写入，手动编辑/导入不受影响 |
| `agent/system_prompt.py` | 在 stable 层首位新增记忆根约定，语义对齐 Android `SystemPrompt.ROOT_PROMPT`，工具名按 PC 适配；位于 SOUL 之前 | §7.5、D9 | 中：改变稳定前缀内容；上游每次动身份段都会冲突 |
| `hermes_cli/lan_addresses.py`（新增模块）、`hermes_cli/web_server.py` | 非回环绑定的启动横幅追加可达的局域网 IPv4 地址与 `hermes device-pair generate` 配对提示；默认 `127.0.0.1` 绑定不变，只新增提示行 | §6.6 远 01、T-09b | 低：仅在启动横幅追加输出；上游改动绑定/横幅文本时按行 rebase |
| `hermes_notes/store.py`、`tools/file_tools_write_guards.py` | 新增 `notes/docs/` 固定例外类别：只读、一层放平、计入清单、不参与摘要/合并；对 `notes/docs/**` 的写入/替换拒绝，读取放行 | 记 04 / 05、§7.1、D8 | 低：独立类别与路径守卫；需与其他写路径分开测试 |
| `apps/desktop/src/themes/presets.ts` | 五个内置主题去掉 `typography.fontUrl`：主题加载器会把它作为远程样式表注入，默认配置的桌面因此访问 `fonts.googleapis.com`（隐 02）。内置 mono 栈本就不引用这些远程字族，删除后仅去掉外联、不改渲染；导入的第三方主题仍可携带（显式用户行为） | 隐 02、§8.1、T-11 | 低：只删内置预设字段；上游新增同名字段时按行 rebase，`presets.test.ts` 拦住回归 |
| `scripts/bundles/native.py` | 快照锁比对前统一换行：`core.autocrlf` 会把工作树 `pm/lock.json` 写成 CRLF，而 git 快照是 LF，逐字节比较会让干净的 Windows 检出被判为「锁与修订不符」而无法打包 | §5.5、T-15、T-16 | 低：只放宽换行差异，锁内容不等仍然拒绝 |
| `scripts/bundles/native.py`、`scripts/bundles/native_prepared.py` | `HERMES_BUNDLE_TOOLS` 工具子集过滤（未知包名与目标不可用包一律构建失败）+ 密封子集跳过 uv-cache：完整密封链复用 `bundled` 变体，仅把 payload 收窄到解释器 + venv + 源码；prepared 清单按实际落盘收录 uv-cache（密封子集缺席受运行时支持，`uv_cache_dir` 视为「无种可播」）；**密封子集 venv 只装 `[all]` 的 9 个常驻 extras（`_venv_sync_extras`），全量包仍 `--all-extras`**——密封 venv 无法原地 sync，其余集成在包内不可用属既定只读语义（T-41） | §5.5、T-38、T-41 | 低：默认（未设环境变量）行为不变，全量 16 包照旧 |
| `pm/cli.py` | 密封安装（`pm.install.sealed()`）拒绝 `pm repair / gc / update / lock` 的原地写（改 uv.lock / pm/lock.json / venv / generation 回收），提示换包升级；`pm install <工具名>` / `--tools-only` 放行——它写可写 store（`%LOCALAPPDATA%\hermes\tools`），是密封安装拉取缺失工具的途径；裸 `install` 与 `--extra` / `--test-environment` 会同步密封 venv，仍拒绝；读命令与环境侧车不受限 | §5.5、T-38 | 低：新增一个分发前守卫；上游密封语义（post_update 已按 sealed 跳过原地修复）一致 |
| `pm/artifact_mirror.py` | 新增 `HERMES_PM_DOWNLOAD_MIRROR` 下载镜像前缀（ghproxy 式 `<prefix><original URL>`）：拉取受管工具时镜像优先、原站与公共归档兜底，sha256 全程校验；http 前缀沿用 LAN npm registry 信任模型（钉死哈希 + 限长） | 用户指令 2026-11-17（镜像站） | 低：未设环境变量时 `pinned_source` 行为不变（前缀分支提前返回） |
| `agent/prompt_builder.py`、`agent/system_prompt.py` | 任务分派路由提示：记录/跟踪任务 → `todo_list`，指定时间/周期/提醒 → `cronjob_manage`；仅在两个工具都启用时注入，不改动既有 guidance 顺序 | §5.5、桌面单机器人与任务分派、T-21 | 低：新增一个常量与一个工具门控分支；上游改动 guidance 清单时按行 rebase |
| `apps/desktop/electron/minimize-to-tray.ts`、`gateway-quit.ts`、`quit-guard.ts`、`main.ts` | 托盘默认驻留；真正退出时停本机 gateway，退出提示把本机工作视为会丢失；远程/Cloud 保持继续运行 | §5.5、托盘驻留与网关生命周期、T-23 | 中：与上游“gateway 脱离桌面端存活”相反；同步上游时保留本 fork 版本并重跑生命周期用例 |
| `sync/**`（新增包）、`hermes_cli/subcommands/sync.py`、`hermes_cli/sync_cmd.py`、`hermes_cli/config_defaults_kourichat.py`、`hermes_cli/web_routers/kourichat_link.py`、`hermes_cli/main.py`、`hermes_cli/web_server.py`、`tui_gateway/{contracts/sync.py,methods_sync.py,server.py}`、`sync/discovery.py` | KouriChat Link 设备链的 PC 侧：24 词 BIP39 派生全部密钥；TLS 主设备服务端（27890）+ 从设备按需/定时拉取；AES-256-GCM 信封，AAD = `recordId\|hlc\|deviceId`；混合逻辑时钟定序、覆盖前归档到 `.versions/`；白名单只覆盖 `SOUL.md` / `memories/{MEMORY,USER}.md` / `notes/**.md` / `skills/**.md` / `sessions/<id>/`；配对无地址时用 mDNS（可选 `zeroconf`）发现候选并逐个握手，能过鉴权的才是同链 | 同 01–05、同 08、§6.4、T-27 | 中：新增独立包 + 一个 CLI 子命令 + 一个 REST 路由 + 一组 RPC 方法，内核现有路径只加挂载点；上游动 `web_server` 路由注册或 CLI 子命令表时按行 rebase。协议以 Android 为事实来源，两端只能同时改 |
| `apps/desktop/src/app/capabilities/link/*`、`apps/desktop/src/api/kourichat-link.ts`、`apps/desktop/src/app/capabilities/index.tsx`、`apps/desktop/src/i18n/{en,types,zh,zh-hant}*` | 桌面 Capabilities → Link 页：配对（只填 24 词，主设备在局域网内自动发现）、同步状态与计数、主设备启停服务、周期同步与监听端口设置 | 同 01 / 08、T-27 | 低：新增页面与一个能力入口；上游改动 Capabilities 分页或 i18n 结构时按行 rebase |
| `hermes_cli/web_routers/memory_docs.py`、`hermes_cli/web_server.py`、`apps/desktop/src/app/memory/*`、`apps/desktop/src/api/memory.ts`、`apps/desktop/src/app/contrib/surfaces.tsx`、`apps/desktop/src/app/chat/sidebar/{index,nav-items}.tsx`、`apps/desktop/src/i18n/{en,types,zh,zh-hant}*` | 桌面记忆页（侧栏「新建会话」与「技能与工具」之间）：列出 `SOUL.md` / `AGENTS.md` / `memories/{USER,MEMORY}.md` 与 `notes/` 的目录树，任何一项都可直接编辑并原子保存（`POST /api/memory/doc`，白名单 = 四份上下文文件 + `notes/**.md`）；`notes/docs/` 是导入原文，保持只读 | 记 07、T-27、§5.3 | 中：新增一个读写路由（上游无此页面）与一个桌面页面；上游改 `web_server` 路由注册、侧栏导航项或 i18n 结构时按行 rebase；写路径白名单与越界拒绝由 `tests/hermes_cli/test_memory_docs_router.py` 兜底 |
| `hermes_notes/store.py`、`hermes_notes/lifecycle.py`、`hermes_notes/settings.py`（后两者新增）、`tools/file_tools.py`、`tools/file_tools_write_guards.py`、`tools/memory_tool_store.py`、`agent/{system_prompt,turn_context}.py` | 清单软上限 128（默认）+ 可选硬上限（默认不设），取代固定 64 截断；front matter 增 `expires` / `lastUsed` 严格解析（对齐 Android `NoteFrontMatter`，重复或非法值按未知处理）；超软上限时过期笔记先归档 `.versions/` 再删；`notes/docs/` 读取回写 `lastUsed` + `lastUsedBy: desktop`（同步来的 Android 轮次号不可比，只信任本机写入）、连续 N 轮未引用列候选经用户确认后删；模型写入 `memories/{MEMORY,USER}.md` 与 `notes/**.md` 覆盖前归档 `.versions/`（`SOUL.md` 与普通工程文件不归档）；`memory.*` 设置由 `hermes_notes/settings.py` 惰性读取（`config_defaults.py` 与 `agent_init.py` 已贴 FILE_LINES 上限，不再增长） | 记 04 / 05、§7.3 / §7.4、T-28 | 中：扫描模块加生命周期维护与写前归档；上游改 `hermes_notes`、`file_tools` 或设置读取处时按行 rebase；两端字段口径只能同时改 |
| `agent/notes_organizer.py`（新增模块）、`agent/{turn_context,turn_finalizer}.py`、`hermes_notes/settings.py`、`tools/file_tools_write_guards.py` | 整理轮次 `memory.organize_turns`（默认 0 关闭）：每 X 轮用户消息另起独立整理请求，只做 `notes/` 维护（合并同类、修正描述、清理过期），不写 `MEMORY.md` / `USER.md` / `SOUL.md`——fork 的写工具白名单仅 `read_file/search_files/write_file/patch`，且以 ContextVar 限定只能落 `notes/<category>/*.md`；触发在**回答交付后**（`turn_finalizer`，对齐 Android `finishStream`），错误/中止/拦截轮丢弃名额；整理前写 `notes/.organize-incomplete` 标记、成功清除、失败保留，任意下一轮补做（对齐 Android `MemoryOrganizer`，2026-11-17 起取代 T-29 的「无标记」实现）；`_notes_organizer_in_flight` 防重入；与 `background_review` 并存（事实提取仍归它），各自独占一轮避免并发辅助请求；线程经 `spawn_context_thread` 出生以继承 profile 作用域 | 记 06、T-29、T-40 | 中：新增独立模块与一个触发挂钩；上游改轮次收尾、工具白名单或设置读取处时按行 rebase；提示词注入只走 user 消息 / 工具结果，不动会话内冻结前缀 |
| `tools/auto_review.py`（新增）、`tools/approval.py`、`tools/approval_context.py`、`agent/tool_executor.py`、`agent/terminal_approval_batch.py`、`hermes_cli/{approval_mode,commands,config_defaults,web_server_config,approvals_test}.py`、`gateway/session_tui_config.py`、`tui_gateway/{server,methods_config_set}.py`、`apps/desktop/src/{store/approval-mode.ts,app/shell/approval-mode-menu.tsx,app/settings/constants.ts,types/hermes.ts,i18n/*}` | 新增第四种审批模式 `approvals.mode: auto`：每个工具调用执行前用辅助 LLM 输出严格 JSON 风险判定（low+allow / medium+allow\|deny / high+deny），allow 直接执行、deny 转人工、high 硬拒绝、非法或失败 fail-closed；配置 `approvals.auto_review.{policy,history_messages,max_arg_chars,skip_tools}`，模型路由 `auxiliary.auto_review`。插件层做不到：`approvals.mode` 是安全设置，不能由可卸载/可禁用的用户插件承载，且必须与 `/approvals`、cron/unattended fail-closed、子 agent 继承同源 | 用户指令 2026-11-12（复刻 deepseek-harness Auto Review）；T-30 / T-31 | 中：执行器统一授权点是上游热点，按行 rebase；审批模式清单分散在 CLI/TUI/Web/Desktop，上游新增模式时需同步；`_run_approval_gate` 的 bypass 刻意不含 auto，避免 deny 转人工时被自身放行 |
| `agent/session_window.py`（新增）、`agent/{agent_init,turn_context}.py`、`hermes_cli/web_server_config.py`、`apps/desktop/src/app/settings/{constants.ts,config-subpages.ts}`、`apps/desktop/src/i18n/*` | 会话滑动窗口与冻结窗口（移植 Android 设 08）：`context.session_window_turns` 只把最近 X 轮用户消息发给模型，`context.frozen_window_turns` 在满 X 轮时把最近 Y 轮冻成请求前缀、之后只追加直至再次满窗（Y 非法时只保留滑动窗口）；裁剪只作用于 `build_api_messages` 的发送副本，压缩预估同步按裁剪后计；两个键是 schema 虚拟字段（默认 0 关闭）并落在 Desktop「对话 → 机器人」 | 聊 09、T-37 | 低：只切 `canonical_messages` 尾部起点且不越过本轮用户消息；上游改 `build_api_messages` 装配顺序或 `turn_context` 预估时按行 rebase |
| `tools/environments/local_command_sandbox.py`、`apps/desktop/src/app/settings/{sandbox-profiles-panel.tsx,config-subpages.ts,constants.ts}`、`apps/desktop/src/app/chat/{use-chat-bar-state.ts,composer/controls.tsx,composer/sandbox-pill.tsx}`、`apps/desktop/src/i18n/*` | 沙箱档位扩展到 sandctl 完整策略面：档位可带 `backend`（L1/L2/L3 或具体后端名）与 `policy` 片段（fs/net/syscall/proc/secrets；列表与基线授权取并集，`read-only` 忽略 `policy.fs`）；Desktop 的 custom 档位卡片暴露网络、Syscall、隔离等级、资源上限与密钥处理，输入框模型左侧新增档位下拉（写入 `terminal.sandbox.profile`，下一条命令生效） | 用户指令 2026-11-13；T-31 | 中：策略生成是安全边界，任何放宽字段在 GUI 都要二次确认；上游改 `terminal.sandbox` 结构或 composer 控制行时按行 rebase；`test_local_command_sandbox.py` 兜住并集/只读守卫 |
| `apps/desktop/src/app/chat/{use-chat-bar-state.ts,composer/types.ts,composer/sandbox-pill.tsx}`、`apps/desktop/src/i18n/*` | 输入框档位下拉新增 Auto Review 开关（与沙箱档位独立并存）：勾选写入 `approvals.mode: auto`，取消时恢复切换前的审批模式；换档不改变 `terminal.sandbox.profile`；写入走当前 profile 的网关路由，失败回滚并提示 | 用户指令 2026-11-13；T-34 | 低：复用既有审批模式 store 与 `config.set`；上游改 composer 控制行或审批模式清单时按行 rebase |
| `tools/auto_review.py`、`tools/approval.py`、`tui_gateway/server.py`、`gateway/{session_pending_controls,session_ancillary,session_managed_worker}.py`、`gateway/platforms/api_server.py`、`apps/desktop/src/{store/prompts.ts,app/session/hooks/use-message-stream/gateway-event/server-requests.ts,components/assistant-ui/tool/approval.tsx,i18n/*}` | 审批卡展示待执行命令 + justification：Auto Review 转人工时把审查理由作为一等字段透传（`_run_approval_gate` / `_pending_result` / `request_tool_approval`），`REVIEW_POLICY` 要求理由使用最近一条用户消息的语言、直接对用户说话；所有网关出口经 `redact_approval_display` 脱敏后下发；桌面卡片在命令块之后渲染理由块，空则不渲染 | 用户指令 2026-11-13；T-35 | 低：字段沿既有审批 payload 加可选键，缺省不影响旧客户端；上游改审批 payload 字段白名单或卡片布局时按行 rebase；理由落库仅在 pending 队列存在期内 |
| `scripts/build-full.ps1`、`pm/bundle_mirror.py`、`pm/runtime_stage.py` | Windows 完整版从阿里云下载 PyPI 文件并校验哈希，装包前恢复原始锁文件。重复运行 `scripts/build-full.ps1` 时，Git 提交、构建脚本、工具版本和构建配置匹配，且暂存载荷通过内容校验，即跳过 `pnpm run payload`。`-RebuildPayload` 强制重建载荷。桌面构建刷新安装标记并复用有效的渲染器和原生依赖，随后 `pnpm run builder:fork --win nsis` 保留空目录和隐藏标记文件，将安装包写入 `apps/desktop/release-full/`。PATH 上缺少 `pnpm.exe` 时使用受管工具仓的 pnpm。 | §5.5、T-38 | 低：仅涉及本地构建；上游构建链变化时按需对齐 |
| `pm/features.py` | 启用特性文件的模块说明补密封子集口径：全量包 `uv sync --all-extras` 减 opt-in extras，密封子集走 extras 收窄（其 venv 不可再原地 sync，见 `scripts/bundles/native.py` 的 `_venv_sync_extras`）；纯文档语义，不改读写行为 | §5.5、T-38、T-41 | 低：只改模块说明文案 |
| `agent/error_classifier.py`、`tools/environments/local_command_sandbox.py`、`tools/auto_review.py`、`tools/terminal_tool.py`、`agent/prompt_builder.py` | 沙箱提权链收口：① reasoning 档位拒绝恢复的判定补 serde 枚举报错文案（`unknown variant` / `expected one of`），Rust 前端中继把禁用档投影成 `reasoning_effort: none` 的 400 也按最弱档恢复；② 阻断反馈（`failure_note`）、Windows 提示与 `terminal.sandbox` 参数说明补单命令提权路径（`sandbox='workspace-exec'` 或 `'full-access'`，用户审批、下一条回落配置档位），并明示档位只许当前或更宽、禁止拿更紧档位绕拦截；③ `approvals.mode: auto` 下提权审批由 Auto Review 的判定承担、不再重复转人工（`skip_tools` 含 terminal 时无审查，人工门保留），`REVIEW_POLICY` 明确 `sandbox` 请求按该档位下命令的实际副作用定级 | 用户指令 2026-11-17（T-42）；T-30 / T-31 | 中：改提权授权点、错误分类与审查提示词；上游动提权流程或 terminal schema 时按行 rebase；`test_sandbox_escalation.py`、`test_error_classifier_reasoning_level.py` 兜底 |
| `apps/desktop/electron-builder.config.cjs`（上游文件，使用者裁定原地保留、登记即可）、`apps/desktop/electron-builder.fork.cjs`、`scripts/bundles/native.py` | 打包第二轮优化：① 上游 `config.cjs` 的 `asar.unpack` 由 `dist/**` 收窄到 `dist/native/**`——只有原生二进制要真实落盘（spawn / dlopen），1,126 个渲染产物留在归档内不再逐个解包；同文件 linux `synopsis` 随品牌口径改 `Kal'tsit`；② 密封子集 venv extras 由 `--extra all` 改为显式 8 项（`_SEALED_EXTRAS`，剔除 `google`——google-api-python-client 109 MB 只为 google-workspace skill）；③ `fork.cjs` 压缩方式先改 `store` 以下载体积换安装时长、随即整体回退，保持 electron-builder 默认 `normal`（现状无残留配置） | 用户指令 2026-11-18（T-43）；§5.5 | 中：`config.cjs` 是上游文件、每次随 tag 同步都会冲突（原地保留、登记）；`fork.cjs` 为覆盖层、`native.py` 有工具子集门控，风险低 |
| `pm/client.py`、`pm/environment.py`、`pm/operations.py`、`scripts/bundles/native.py` | 密封包不带 `.pyc`：`build_environment` / `PythonEnvironment.sync` 增 `compile_bytecode` 开关（默认 True，全量包照旧 `--compile-bytecode`；密封子集传 False），`native.py` 密封子集跳过 `bake_bytecode` 并清掉 payload 内全部 `__pycache__`（约 8.7k pyc，文件数 -32%）；无 baked 标记时 launcher 把字节码写入重定向到 `%LOCALAPPDATA%\hermes\pycache`，代价是首启一次冷编译 | 用户指令 2026-11-18（T-44）；§5.5 | 低：默认路径行为不变，只影响密封子集 payload |
| `scripts/bundles/payload.py` | 源码快照的 `INERT_SNAPSHOT_DIRS` 增 `contributors`、`evidence`：贡献者归因数据与本项目证据文档运行时从不导入（只有 `scripts/add_contributor.py`、`scripts/audit_pr_attribution.py` 读），快照少 2,960 文件 | 用户指令 2026-11-18（T-45）；§5.5 | 低：只扩惰性目录清单；上游新增同名目录时需确认同样惰性 |
| `scripts/bundles/desktop.py`、`scripts/bundles/stage.py` | 密封子集跳过 webapp 构建：设 `HERMES_BUNDLE_TOOLS` 时不跑 `scripts/build/webapp.mjs`、不打包 `apps/desktop/dist-webapp`（1,086 文件的浏览器宿主产物，装好后 `hermes webapp` 可重建）；`tui` 与 `web`（`hermes serve` 的 `web_dist`）照旧，全量包三前端不变 | 用户指令 2026-11-18（T-46 / T-48）；§5.5 | 低：环境变量门控、默认行为不变；上游改前端构建清单时按行 rebase |
| `apps/desktop/electron-builder.fork.cjs`、`apps/desktop/scripts/nsis/` | NSIS 关闭差分打包，使用 Unicode ZIP 插件直接解压到 `$INSTDIR`。便携版由 NSIS 直接嵌入文件。解压验证见 [T-47](./evidence/t47.md) | 用户指令 2026-11-18（T-47）；§5.5 | 升级 electron-builder 或 NSIS 后，复验实际安装包的归档格式及中文路径解压 |
| `agent/agent_init.py`、`agent/session_window.py`、`agent/turn_context.py`、`agent/notes_organizer.py`、`hermes_cli/web_server_config.py`、`apps/desktop/src/app/settings/{constants,config-subpages}.ts`、`apps/desktop/src/i18n/zh.ts` | 上下文管理对齐手机：① 新增 `context.window_token_budget`（默认 0 关闭），在滑动/冻结窗口之后只裁发送副本——system 提示词计入预算、最新一条永不裁（对齐 Android `ChatContextTrimmer.trim`）；② 整理轮次回写 `memories/MEMORY.md`：模型在 `---MEMORY---` 段后给全文，代码 CAS 比对（期间被改过就放弃）、覆盖前 `.versions/` 归档、按 `memory.memory_char_limit` 截限，整理上下文附当前 MEMORY.md；③ `context.window_token_budget` 与 `memory.organize_turns` 进 config schema 并落 Desktop「对话 → 机器人」设置页 | 用户指令 2026-11-19（T-49）；记 06、聊 09 | 中：`build_api_messages` 是上游热点，按行 rebase；裁剪起点变化会打破前缀缓存（故默认关）；MEMORY.md 回写是 fork 新增语义，与手机端各自维护 |
| `gateway/{run_api,runtime_bootstrap,session_authority,session_controls,session_finite,session_listing,session_local,session_managed_worker,session_policy}.py`、`hermes_cli/gateway_client.py`、`tui_gateway/contracts/{canonical,canonical_sessions,common,sessions}.py`、`apps/shared/src/gateway-contract.{generated.ts,openrpc.json}` | 新增 `managed-session` grant 与 `managed_worker` Session 来源：Router 只能管理自己创建的 Worker；Worker 对普通用户只读可见；用户 Session 与 Router 双向只读；列表和详情统一返回 `read_only` | 用户指令 2026-11-26（T-50）；Super Agent | 中：Session 授权与 canonical contract 是上游热点；升级时重跑完整权限矩阵，禁止把 UI 只读当成服务端授权 |
| `gateway/{run_api,run_inbound_consumer,runtime_bootstrap}.py`、`hermes_cli/{plugin_messages,plugins_context}.py` | Gateway 在准入后向插件提供消息类型，供 Router 接管普通文本。插件可使用持久化的已准入来源快照定向后台回信；Gateway 重新校验 profile、平台与授权，非法或撤销来源拒绝且不回退到当前会话 | 用户指令 2026-11-26（T-50）；Super Agent 原渠道回信 | 中：扩展通用插件消息面；当前只支持 bundled host-process live surface，第三方 plugin-host 不得假定可用 |
| `tools/terminal_tool.py`、`tools/environments/local_command_sandbox.py` | 为受管 Worker 强制本地 sandctl 与 Router 指定的 `read-only` / `workspace-write` / `workspace-exec`；模型不能覆盖档位，`full-access`、未知或失效 Session 均拒绝 | 用户指令 2026-11-26（T-50）；Super Agent Worker 隔离 | 高：terminal 是执行安全边界；任何后端或参数变更都必须重跑三档强制、降级绕过和沙箱不可用的失败关闭测试 |
| `hermes_cli/{plugins_manifest,plugins_settings}.py`、`tui_gateway/{methods_tools.py,contracts/tools_mcp_plugins.py}`、`apps/shared/src/gateway-contract.*`、`apps/desktop/src/{store/agent-plugins.ts,contrib/settings-pages.ts,app/settings/{index,plugin-settings}.tsx}` | 原生插件可用通用 `settings_page.location: root` 元数据把既有 `config_schema` 表单提升为 Desktop 一级设置菜单。模型字段通过 `model_provider_key` 关联提供商字段，从当前配置档目录选择提供商和模型。未声明菜单及旧后端继续归入「设置 → 插件」，core 不判断具体插件名 | 用户指令 2026-11-26（T-50）；Super Agent 设置 | 低：新增可选 wire 字段与纯展示元数据；上游改插件设置列表、设置导航或生成契约时按行 rebase，并保留旧后端回落行为 |
| `gateway/platform_registry.py`、`hermes_cli/web_routers/messaging*.py`、`plugins/platforms/weixin/adapter.py`、`apps/shared/src/weixin-onboarding.ts`、桌面与网页渠道页 | 微信 OpenClaw 在渠道页显示二维码。手机确认后，服务端将凭据写入发起配对的配置档，启用渠道并通知网关应用配置 | 用户指令 2026-11-26，微信扫码连接 | 升级时复验配对归属、既有授权保留、热加载和重启提示 |
| `scripts/build-full.sh`、`apps/desktop/electron-builder.fork.cjs`、`apps/desktop/scripts/build-fork-inputs.mjs`、`pm/bundle_mirror.py` | Linux 完整版从同一密封 payload 产出 `.deb` / `.rpm`，程序文件安装到 `/opt/kouri-harness`，用户数据仍走 `HERMES_HOME`；构建入口与 Windows 的 `build-full.ps1` 同目录，复用 payload 缓存与构建锁；入口准备脚本按平台选择 `pnpm` / `pnpm.exe`；桌面启动器显示名为 `Kouri Harness`（`linux.desktop.entry.Name`），不改变 `/opt/kouri-harness` 安装路径；Linux 包随附从 `/home/funnyawm/GoWorkspace/sandctl` 源码编译的 `sandctl`（`resources/sandctl/sandctl`），缺少时构建失败；构建走国内镜像：清华 PyPI（保留 PM 发布时间查询）、npmmirror、gh-proxy，签名由锁文件 SHA256 决定 | 用户指令 2026-12-04（T-51）；§5.5 | 低：只改 Linux fork 覆盖层、构建入口与镜像选择，上游主配置不动；升级 electron-builder 后复验包前缀与桌面启动器 |

每条补丁的底线要求：

- 带一个能复现差异的测试，否则无法证明补丁仍然生效；
- 升级上游时逐条 rebase，冲突不允许用「取其一」草率处理；
- 上游已实现、或接口变了导致补丁失效时，删掉本地改动，不留死代码。

**升级失败不影响手机端**，这是这份策略的实际意义：两端只共享目录，不共享版本。

### 5.5 桌面端的交付形态（本 PRD 约定）

打包用仓库自带的 **electron-builder**（`apps/desktop/electron-builder.config.cjs`，非新增依赖），
产物是标准 Electron 安装包，不是 MSIX：

| 平台 | 目标 | 说明 |
|---|---|---|
| Windows | `nsis` + `portable` | NSIS 为 per-user 安装，不需要管理员权限；`portable` 供试跑 |
| Linux | `deb` + `rpm` | fork 完整版交付；程序文件安装到 `/opt/kouri-harness`，数据留在 `HERMES_HOME`；随包 `sandctl` 供本地命令沙箱使用 |
| macOS | `dmg` + `zip` | 上游已如此，本期不验收 |

Linux 完整版的构建入口是 `scripts/build-full.sh`，与 Windows 的 `scripts/build-full.ps1` 同目录。
它复用 `bundled` 变体与密封 payload（`HERMES_BUNDLE_TOOLS=python,uv`），只通过
`electron-builder.fork.cjs` 覆盖 Linux 打包目标，产物写入 `apps/desktop/release-full/`。
`deb` / `rpm` 的包名与安装前缀均为 `kouri-harness` / `/opt/kouri-harness`；升级靠换包，不覆盖用户数据。

三条理由：

- **MSIX 装不上就是装不上。** 未签名包无法安装，自签要用户手动把证书加进信任链。NSIS / portable 双击即用，分发门槛为零。
- **一套命令覆盖三端。** 跨平台不是额外工作，是选对打包器的结果。
- **不碰上游打包配置。** 新增 `apps/desktop/electron-builder.fork.cjs` 作覆盖层，原配置逐字不动——上游的 `desktop-bundled-release.yml` 是 MSIX 专属流水线，改主配置会在每次随 tag 同步时冲突。

约束三条：

- **不做自动更新。** 覆盖层把 `publish` 置空。上游默认回落到 `NousResearch/hermes-agent`（`electron-builder.config.cjs:60`），
  一旦开更新通道，用户的桌面端会被换成上游发行版。升级靠手动覆盖安装。
- **安装目录与数据目录分离。** 应用数据在 `HERMES_HOME`，覆盖安装只换程序，不动 `memories/`、`notes/`——这是 §9.3 回归的判据。
- **优先复用本机环境（T-16，2026-11-03 使用者确认）。** 安装与开发初始化先检查本机已有的 Python、uv、Git、Node/npm 等所需软件；符合版本与运行要求就直接使用，后续 PM 不重复安装同类基础环境。Python 须符合 PM 所需的主次版本与本机架构；Node/npm 须满足项目要求；其余工具按锁定版本作兼容下限。缺失、不兼容或无法运行时才获取锁定版本。Hermes 的项目依赖仍安装到独立环境，不向用户全局 Python 写依赖；重复执行复用已有依赖环境。本机工具只读使用，不写入受管制品校验记录；密封发行包和跨平台产物继续按锁文件制作。版本比较只在锁文件写的是纯数字版本时进行，写成通道名或测试值时按不兼容处理，直接获取锁定版本。用户声明的 MCP stdio 命令 `uv`/`uvx` 不受本机复用影响，始终使用受管副本，保证与用户全局环境隔离。验收覆盖「兼容时无工具下载」「不兼容时回退」「后续 PM 沿用」「重复执行不重复安装」。
- **发行变体分两种（2026-11-06 新增）。** `HERMES_DESKTOP_VARIANT=bundled` 出**完整版**：运行时随包，安装即离线可用；受管制品必须按 `pm/lock.json` 制作，宿主已装工具不被复用。`HERMES_DESKTOP_VARIANT=headless` 出**headless 版**：包里不带运行时，按本机阶梯解析（`HERMES_DESKTOP_HERMES_ROOT` → 构建期记录的 `localRuntimeRoot` → `HERMES_DESKTOP_HERMES` → `%LOCALAPPDATA%\hermes\hermes-agent` → 已发布 launcher），找不到时报错并给出下一步，**永不进入 bootstrap 安装**。两种身份独立（显示名、appId、userData、产物名互不重叠），可并存安装；构建期记录的本机根是数据，不是探测。上游 `light` 变体保持原语义（无运行时、仅远程），不在此列。
- **本期只发 headless 包（2026-11-06 使用者裁决；2026-11-16 部分推翻，见下条）。** 完整版的能力保留在构建里，但不进发行计划：15 个受管包已全部离线取回（3.6 GB）后仍判不做，密封 payload 会把产物从约 140 MB 推到 3.7 GB 以上，使用者口径是「bundle 太重了」。改为**用户按实际需要补环境**，所需环境、安装步骤、运行时阶梯、按需工具与镜像限制统一写进仓库根的 `INSTALL.md`（面向使用者，随补丁列交付）；`PRD §9` 的验收判据不因该裁决变化，headless 包的实机启动证据见 `evidence/t15-headless.md`。
- **新增轻量密封完整版（2026-11-16 使用者裁决，T-38）。** 用户要求「把运行必要的运行时环境也打包进安装包」，并选定「全密封完整版 + 只读，升级换包」。推翻 2026-11-06「只发 headless」的重量理由：3.7 GB 来自 15 个受管工具（llamacpp 五变体即 2 GB），而运行时本身（解释器 144 MB + venv 203 MB + 源码快照）约 450 MB，安装包约 200 MB——复用 `bundled` 变体全链（同一 payload 布局、同一 install stamp、同一 Electron 后端阶梯，Electron 零改动），仅新增 `HERMES_BUNDLE_TOOLS=python` 工具子集过滤（`scripts/bundles/native.py`）与跳过 uv-cache（密封后不存在原地重建）。构建入口 `scripts/build-full.ps1`，产物出 `apps/desktop/release-full/`，仅 NSIS（portable 每次启动重解压数百 MB，不做）。**密封语义**：payload 内的 store 只读，`hermes pm` 的 repair / gc / update / lock 在密封布局（store 旁有 `manifest.json`，即既有 `pm.install.sealed()`）下拒绝执行并提示换包升级；命名工具 `pm install` 与懒安装写可写 store（`%LOCALAPPDATA%\hermes\tools`），是密封安装缺工具时的拉取途径（CLI 手动 / agent 运行时自动 ensure 均达；裸 install / `--extra` / `--test-environment` 因同步密封 venv 仍被拒绝）；其余工具（git、node、chromium…）不密封，运行时按 headless 同款阶梯回退本机 PATH，缺了只是少能力。headless 与完整版可并存，身份沿用各自变体。
- **机器人板块只有一个助手（2026-11-06 使用者确认）。** 对齐手机端「聊 03 单一会话 + 设 07 自定义名称」：桌面机器人板块只展示 default profile 一行，其他 profile 继续运行但不再列出；工具栏不提供新建机器人/群聊/分组/筛选，行菜单只保留「打开对话」与「编辑资料」（名称在编辑资料里由用户设定）。机器人只有唯一的主会话，不再从机器人板块创建侧聊或跳转最近会话。板块之外的全局会话侧栏不属于本条约束。
- **任务分派按语义路由（2026-11-06 使用者确认）。** 「记录 / 跟踪 / 指派一件事」写入 Hermes 内置任务列表（`todo_list`，会话级任务面板）；「指定时间 / 周期 / 提醒」创建定时任务（`cronjob_manage`）。两者都启用时才注入路由提示；`delegate_task` 子代理仍在核心工具集内，不需要新 UI。任务列表是会话级的，定时任务跨会话持久——语义路由不改变这一点。
- **桌面产品名（2026-11-26）**：标准版、完整安装版、商店版和无界面版的显示名为 `Kouri Harness`，轻量版为 `Kouri Harness Light`。Windows 可执行文件的 ProductName 随构建变体。图标来自 `apps/desktop/assets/logo.svg`。各变体沿用现有 appId、发布通道、产物标识、用户目录和 CLI 名。
- **构建产物元数据（2026-11-06）。** 公司名与版权改为 `FunnyAWM`（`Copyright © 2026 FunnyAWM`），安装包“文件说明”为 `Native desktop shell for Kal'tsit.`，联系邮箱 `funnyawm@qq.com` 记录在 npm author 与 Linux maintainer；PE 版本资源没有邮箱字段。内部 appId/userData/CLI 仍保持不变。
- **托盘驻留与网关生命周期（2026-11-06 使用者确认）。** 桌面端默认驻留托盘（偏好文件缺失即开启，设置里可关闭）；关闭窗口只隐藏，应用与本机 gateway 继续运行。真正退出（托盘 Quit、`app.quit()`、系统会话结束）时先停本机 gateway owner，再退出桌面端；只停当前 `HERMES_HOME`，不带 `--all`，不误停其它 home。远程 / Cloud / SSH 后端不受影响。上游“gateway 脱离桌面端存活”的默认行为在本 fork 改为受控补丁，退出确认文案把本机工作视为会丢失。强制结束进程不走该路径，gateway 会存活到下次启动重新 attach。

**Windows 验证进展（v0.11）**：已产出不同文件名的 NSIS 与 portable 包，产品版本均保留 `0.22.5-fork.1`，
日志、大小和散列见 `evidence/t15.md`。构建戳为脏工作区，当前仅作打包验证；
正式版本锚点与覆盖安装保留记忆已由 T-06 / T-12 结案（v0.18）；默认配置出站由 T-11 以真实 NetLog 结案，
真实模型请求与换机恢复流程仍未验收。

---

## 6. 功能需求

优先级三档：**必做**（缺了产品不成立）、**可选**（不阻塞主线）、**不做**（本期明确排除）。

### 6.1 记忆

产品的核心。其余功能都是为它服务的入口或出口。

| 编号 | 需求 | 说明 | 优先级 |
|---|---|---|---|
| 记 01 | 发送前重读记忆 | 每次发送消息前，从磁盘重新读取两份记忆文件与笔记清单，拼进系统提示词。不使用会话级快照 | 必做 |
| 记 02 | 写入记忆 | 向模型暴露一个写入工具，语义为「整文件重写指定文件」。写入前先读当前内容，避免覆盖并发修改 | 必做 |
| 记 03 | 超限拒绝 | 写入超过字符上限时，**拒绝并返回剩余可用字符数**，由模型自行删减后重试。禁止静默截断 | 必做 |
| 记 04 | 笔记分片 | 长记忆写入 `notes/<category>/<topic>.md`，按语义分片，不按日期。每篇头部含名称与一行摘要。**2026-11-10 补充（用户指示，移植 Android 生命周期）**：头部可选 `expires`（严格 `YYYY-MM-DD`）与 `lastUsed`（非负整数轮次），解析口径对齐 Android `NoteFrontMatter`（完整头部、字段唯一、严格合法，否则按未知）；清单超软上限时清理显式到期笔记（先归档 `.versions/` 再删除，留档失败不删）；`notes/docs/` 读取时回写 `lastUsed`，连续 N 轮未引用列为候选、用户确认后才删（逐份留档）；记忆与笔记工具覆盖前归档 `.versions/` | 必做 |
| 记 05 | 清单注入 | 系统提示词里只放笔记的「名称 + 一行摘要」，不放正文。模型判断相关后再调用读取工具取全文。**2026-11-10 补充（用户指示，对齐 Android T-96）**：清单上限改为软上限（默认 128）+ 可选硬上限（默认不设）；软上限不截断清单，只触发维护（过期清理、合并引导）；设了硬上限才按 `updated` 倒序截断并明示条数 | 必做 |
| 记 06 | 超长处理 | PC 与手机均保持同一个持续会话，不因超长另开会话。接近上下文上限时先摘要、由常规记忆工具轮把长期事实写入 `notes/`，成功后原地压缩上下文并继续对话；会话 ID 不变，完整历史保留可查。**不要求压缩同轮抽取**（对齐 Android T-81 实现口径）；整理失败保留原上下文与已有文件。两端抽取格式一致。**2026-11-10 补充（用户指示，移植 Android 整理轮次）**：新增 `memory.organize_turns`（默认 0 关闭）；设为 X 后每 X 轮回答完成后另起独立整理请求，只做 `notes/` 维护（合并同类、清理过期），**不写 `MEMORY.md` / `USER.md`**（两端 MEMORY.md 语义各自维持现状）；整理前写 `.memory_incomplete` 标记、成功后清除、失败保留并在下一轮补做；与既有 `background_review` 并存——事实提取仍由 background_review 负责（默认开），整理器只管 notes 维护（默认关） | 必做 |
| 记 07 | 记忆页 | 列出两份记忆文件与全部笔记；支持查看、编辑、搜索、删除；编辑保存后下一轮对话立即生效 | 必做 |
| 记 08 | 冲突留档 | 同步合并时被覆盖的版本存入 `.versions/`，保留最近若干版；合并结果在界面可见并可回滚 | 可选（依赖同步） |
| 记 09 | 导出 | 提供一个「打包导出」按钮，产出一个可直接解压使用的压缩包 | 可选 |
| 记 10 | 向量检索 / 全文索引 | 不做。分类判断交给模型，索引是最不擅长维护的东西，且引入 embedding 会多一条数据出口 | 不做 |

**为什么记 09 是可选**：记忆放在外部私有目录，插数据线就能整目录拖走。导出按钮只是「手上没有电脑」时的备选，不是主路径。

### 6.2 对话

| 编号 | 需求 | 说明 | 优先级 |
|---|---|---|---|
| 聊 01 | 流式输出 | 逐字渲染，支持 Markdown 与代码高亮；首个字符出现前必须有明确的等待态 | 必做 |
| 聊 02 | 中断 | 生成中可停止，已生成部分保留在会话里，可继续追问 | 必做 |
| 聊 03 | 持续会话与历史 | PC 与手机采用同一持续会话的使用方式，不以新建或切换会话区分日常对话；重启后继续原对话，历史消息保留可查 | 必做 |
| 聊 04 | 错误态 | 区分五类：网络不通、鉴权失败、余额/配额不足、模型不存在、响应格式错误。每类给一句人话和下一步动作 | 必做 |
| 聊 05 | 草稿落盘 | 输入框内容本地保存，切后台或被杀后重开仍在 | 必做 |
| 聊 06 | 模型切换 | 可在设置里改接口地址、密钥、模型名；会话中途切换时，新模型从下一条消息开始生效 | 必做 |
| 聊 07 | 上下文用量提示 | 显示当前会话大致占用了多少上下文，接近上限时提示「即将整理记忆」 | 可选 |
| 聊 08 | 分支对话、多模型对比、语音输入 | 不做。分支会让「记忆是唯一状态」这个模型变复杂，收益不足以抵消 | 不做 |
| 聊 09 | 会话滑动窗口与冻结窗口 | **2026-11-13 新增（用户指令，移植 Android 设 08）**：设置 → 对话 → 机器人新增两项。`context.session_window_turns`（X，0/缺省 = 全量）每次请求只发送最近 X 轮用户消息；`context.frozen_window_turns`（Y，0 = 关闭，须 1 ≤ Y < X）在会话满 X 轮时把最近 Y 轮冻结为请求前缀，后续只追加，直到再次满 X 轮重冻，让服务端前缀缓存持续命中。只裁剪发送副本：落盘会话、界面历史与压缩摘要不受影响；上下文估算按裁剪后内容计。配置变更对新会话生效 | 必做 |

### 6.3 文件

| 编号 | 需求 | 说明 | 优先级 |
|---|---|---|---|
| 文 01 | 选择文件 | 系统文件选择器（`ACTION_OPEN_DOCUMENT`），不声明存储权限 | 必做 |
| 文 02 | 选择文件夹 | 选择器选目录并申请长期授权（`ACTION_OPEN_DOCUMENT_TREE` + `takePersistableUriPermission`），作为「资料库」 | 必做 |
| 文 03 | 接收分享 | 注册分享与打开意图，可从其他 App 直接把文件送进来 | 必做 |
| 文 04 | 文本抽取 | 支持：纯文本 / Markdown 直读；PDF 文字层；docx、xlsx 解析；图片走本地 OCR | 必做 |
| 文 05 | 附件进提示词 | 抽取出的文本作为本轮输入的一部分，标注来源文件名；超长时截断并明确告知截断位置 | 必做 |
| 文 06 | 资料库清单 | 对已授权目录维护一份文件名与修改时间清单，放在系统提示词里，供模型判断「要不要读某个文件」 | 可选 |
| 文 07 | 大小与数量限制 | 单文件抽取上限、单轮附件数量上限、清单条数上限，均需在设置里可见 | 必做 |
| 文 08 | 扫描件 OCR 质量兜底 | 识别置信度低时，明确提示「这份文件可能是扫描件，识别质量有限」，不假装读懂了 | 必做 |
| 文 09 | 存储权限、全盘扫描 | 不做。权限范围为「用户选中的」，不是「App 声明的」 | 不做 |

**文 06 为什么是可选**：它依赖用户先手动授权一个目录。真实使用里更常见的入口是文 03（从别的 App 分享进来），成本更低、也更符合手机上的操作习惯。

### 6.4 多设备同步

同步是独立里程碑，不阻塞前三个里程碑。第一期可以完全不实现——**手机独占写入，电脑只读**，冲突就不存在。

| 编号 | 需求 | 说明 | 优先级 |
|---|---|---|---|
| 同 01 | 配对 | 首台设备生成助记词（24 词）与二维码；其他设备输入或扫码加入。无账号、无服务端登记 | 必做（同步里程碑内） |
| 同 02 | 白名单同步 | 只同步 `memories/`、`notes/`、`skills/`、`SOUL.md`、`AGENTS.md`。**绝不**同步数据库、会话流水、配置文件与密钥 | 必做 |
| 同 03 | 加密封装 | 内容加密后上传，密钥由助记词派生，不上传、不经手中转方 | 必做 |
| 同 04 | 不透明命名 | 中转方看到的是定长不透明标识，看不到路径、文件名、中文片段 | 必做 |
| 同 05 | 客户端定序 | 用混合逻辑时钟判断新旧，不由服务端分配版本号（中转方是哑存储） | 必做 |
| 同 06 | 合并留痕 | 合并结果显示「本次合并 N 条、待确认 M 条」；真冲突只提供「选一边 / 都留 / 标冲突」，不允许静默删事实 | 必做 |
| 同 07 | 轮换 | 两档：换配对码（新增一代密钥，历史可读）/ 紧急撤销（新增一代 + 全量重加密 + 删除旧代密文） | 必做 |
| 同 08 | 状态可见 | 显示上次同步时间、待上传数量、冲突数量；失败给出原因与重试入口 | 必做 |
| 同 09 | 实时协同、在线状态 | 不做。记忆是「结论」不是「文档」，不需要多人同时编辑 | 不做 |

### 6.5 设置与首次启动

| 编号 | 需求 | 说明 | 优先级 |
|---|---|---|---|
| 设 01 | 首启向导 | 三步：选模型来源 → 填接口与密钥 → 测试连通。测不通不拦着进主界面，只提示。另提供「从已有目录导入记忆」入口，供已经把桌面记忆拷进手机的人使用 | 必做 |
| 设 02 | 模型配置 | 接口地址、密钥、模型名、温度等常用参数；提供若干预设（国产主流模型、本地推理服务地址） | 必做 |
| 设 03 | 数据目录 | 显示记忆实际存放路径；提供「在电脑上查看」的说明 | 必做 |
| 设 04 | 关于页 | 版本号、签名指纹、可自查项清单（对应 §8.1） | 必做 |
| 设 05 | 记忆字符用量 | 显示两份记忆文件各占多少字符、还剩多少 | 必做 |
| 设 06 | 遥测开关 | 默认关闭；收集与上传是两个独立开关，不允许合并成一个 | 必做 |

### 6.6 远程模式（2026-10-28 定为做）

不阻塞主线，排在最后；但**已决定做**，不再是待决项。**Android 侧现状（2026-11-06）**：PRD 将远程模式排在 M5，
`AGENTS_PROJECT.md` 当前范围写「M5 远程模式不做」，Android 尚无实现。PC 侧准备与契约测试保留，T-09b / T-09c 的联调验收保持完成受阻。

| 编号 | 需求 | 说明 | 优先级 |
|---|---|---|---|
| 远 01 | 连接桌面 | 桌面网关在同网段或虚拟内网可达时，可切换到「连它」，此时手机退化为纯客户端，借用桌面完整内核（工具、技能、定时任务） | 必做 |
| 远 02 | 模式标识 | 界面必须始终显示当前是「本机模式」还是「远程模式」，不允许含糊 | 必做 |
| 远 03 | 自动降级 | 远程模式连不上时，自动回到本机模式并保留输入内容，不弹错误对话框打断 | 必做 |
| 远 04 | 鉴权与绑定 | 网关不得默认监听 `0.0.0.0`；连接须凭一次性配对码换取长期令牌，令牌可单独撤销。未授权请求一律拒绝，不采用「同网段即可信」 | 必做 |

**远 04 为什么不能省**：桌面网关背后是终端执行权。一个没有鉴权的「可连」，等于把「在这台电脑上跑命令」的权限开放给同网段的任何人。这不是功能取舍，是安全底线——宁可砍掉远程模式，也不做无鉴权的版本。

**为什么默认不走远程模式**：手机独自在外时，它不存在。任何「默认依赖另一台设备」的设计，都会在最需要的时候失效。

---

## 7. 数据契约

本节是实现的硬约定。前六小节的内容来自白皮书；标「本 PRD 约定」的条目是白皮书未规定到这一层、由本文补充的，评审时可改。

### 7.1 目录结构

```
<数据根>/
├── memories/
│   ├── MEMORY.md          近期聊天摘要，模型写入默认 3,000 字符上限（可配置，0 不限）
│   └── USER.md            使用者画像，不设上限
├── notes/
│   ├── <category>/        信息类别，一层子目录（英文小写，固定枚举）
│   │   ├── <topic>.md     长记忆，语义分片，数量不限
│   │   └── ...
│   ├── docs/              外部文档原文（导入产生，一层放平，模型只读）
│   │   └── <文件名>.md
│   └── ...
├── SOUL.md                人格与语气（人写）
├── AGENTS.md              环境约定（人写）
├── .versions/             冲突旧版留档（本 PRD 约定）
└── .meta/
    └── state.json         同步状态、设备标识、时钟（本 PRD 约定）
```

数据根位置：**Android 用外部私有目录**（`Android/data/<包名>/files/hermes`），不用内部目录。

理由只有一条：外部那个目录**插上电脑能看见**。这让「记忆归你所有」从一句承诺变成一次可执行的检查——不需要点导出按钮，不需要相信我们导出的东西是完整的。两者对第三方 App 的安全性完全一样。

代价必须写明：Android 11 起，手机自带的文件管理器也进不去这个目录，其他 App 更进不去。手机上想拿走记忆只能走 App 内导出或连电脑。

`notes/` 下按信息类别分一层子目录（`notes/<category>/<topic>.md`）。**目录名一律英文小写 ASCII；类别是固定枚举，不是自由命名**：

| 目录 | 显示名 | 收什么 |
|---|---|---|
| `work/` | 工作 | 项目、协作、职业相关的结论 |
| `study/` | 学习 | 读书、课程、技能笔记 |
| `life/` | 生活 | 日常、家务、出行等琐事 |
| `health/` | 健康 | 运动、睡眠、饮食、就医 |
| `finance/` | 财务 | 收支、账户、订阅、大额决策 |
| `people/` | 人际 | 与具体人的约定、偏好、边界 |
| `other/` | 其他 | 暂未归类；也是未知目录的兜底 |
| `docs/` | 文档 | 外部文档原文；固定例外：一层放平、文件名取来源、模型只读，不计入七类写入校验 |

规则五条：

- **写入严格**：新建笔记时类别必须命中七类枚举，否则拒绝并返回可用类别，不静默落到 `other/`。
- **读取宽松**：扫描时遇到枚举外的目录，归入 `other/` 呈现，不丢数据、不报错。
- **`docs/` 只读**：该目录由导入流程写入，模型不得写入、替换或参与摘要/合并；清单仍按「名称 + 一行摘要」呈现。
- **扩张只改两处**：加一类就改上表 + 代码里那一个常量（目录名与显示名成对存）。旧数据不需要迁移。
- **只约束目录，不约束文件名**：`<topic>.md` 可以用中文，目录名必须是 ASCII。

**为什么目录名必须英文**：目录名会进路径、进同步、进脚本。Windows 不区分大小写，Linux 与 Android 区分；中文目录名在不同工具链里还会遇到 Unicode 归一化与编码差异——这三种坑都只在「换一台机器」时才炸，排查成本远高于改名的成本。显示名单独留一列，是为了清单仍然读得懂：`工作/跑步训练 — …` 比 `work/跑步训练 — …` 更像人话。

**为什么用枚举而不是自由命名**：清单要同时给人看、给模型看。自由命名早晚会长出「工作」「工作相关」「work」三个同义目录，
清单一失去可比性，排序和截断就都变成掷骰子；而扩张枚举只是加一行——扩张便宜，合并贵，所以选便宜的这边。

**会话不放这里。** 会话流水（含每条消息、工具结果、时间戳）存在 App 内部私有目录的本地数据库里，不参与同步、不参与导出。

这个分离有两个作用：

1. 用户在电脑上打开这个目录，看到的就是「它记住了什么」，而不是一堆看不懂的会话流水。能被读懂的文件，才是能被接管的文件
2. 记忆独立于会话流水保存；恢复记忆不要求迁移历史数据库。日常对话仍保持同一持续会话，原地整理不删除历史

### 7.2 记忆文件规范

| 项 | 规定 |
|---|---|
| 格式 | Markdown，纯文本，UTF-8 |
| 计数单位 | **字符**（码点 + 簇尾归并），不是字节，不是 token。emoji 修饰符、ZWJ 序列、国旗与标签序列按 1 计 |
| `MEMORY.md` 上限 | **仅模型写入**：默认 3,000 字符，可配置；配置为 `0` 表示不限。手动编辑、历史恢复、导入不受此上限限制 |
| `USER.md` 上限 | **不设**（2026-10-29 决议取消） |
| 合并上限 | 不设 |
| 超限行为 | 模型写入超限时整次拒绝，返回实际字符数与上限，引导模型压缩近期上下文并把长期事实写入 `notes/`；**不自动压缩、不静默截断**，原文与已有留档保留 |
| 结构 | 一行一条事实，便于逐条删除。不使用嵌套列表（模型重写时容易破坏层级） |
| 冲突 | 同一文件两个版本时，旧版进 `.versions/<文件名>.<时间戳>` |

**为什么用字符不用 token**：字符数在设备上可当场算出，token 数要调分词器。上限的意义是「让使用者看得见边界」，可当场算出的边界才有意义。

### 7.3 笔记文件规范（本 PRD 约定）

```markdown
---
name: 跑步训练
description: 2026 年下半年的训练计划、配速与伤病记录
updated: 2026-10-20
---

正文……
```

- `name` 与 `description` 必须在一行内，`description` 不超过 40 字
- 可选字段（2026-11-10，对齐 Android `NoteFrontMatter`）：`expires` 只接受完整头部中唯一且严格合法的 `YYYY-MM-DD`；`lastUsed` 只接受完整头部中唯一且严格合法的非负整数（`notes/docs/` 专用，记录最近被读取的轮次）；缺失、重复、非法一律按「未知」处理，不触发清理
- 路径为 `notes/<category>/<topic>.md`：**子目录名即类别，文件名即主题**，两者都不写进 front matter，避免同一信息存两处
- 目录名必须是 §7.1 枚举里的英文值；主题名在同类目内唯一，不做全局唯一（同名不同类不算冲突）
- 正文只写**结论**，不写过程。「周三跑了 8 公里，配速 5'30"」是过程；「10 月起每周三次 8 公里，配速 5'30"」是结论
- 单篇建议不超过 5,000 tokens（这是加载成本，不是存储限制）
- `notes/docs/` 是固定例外：一层放平、文件名取来源文件名（重名顺延 `-2`、`-3`），正文按原样保存、不改写不截断；模型只读，只有导入流程与用户确认后才能删除；不参与摘要与笔记合并

### 7.4 清单注入与预算（本 PRD 约定）

清单由**递归扫描** `notes/` 下所有 `.md` 的头部现算，**不单独存索引文件**——两个位置写同一份信息，迟早不一致。

| 项 | 规定 |
|---|---|
| 单条格式 | `显示名/名称 — 摘要`（一行；显示名取 §7.1 枚举的对应值，目录名本身仍是英文） |
| 单条成本 | 约 100 tokens |
| 清单条数上限 | **软上限 128 条 + 可选硬上限（默认不设）**（2026-11-10 修订，对齐 Android T-96；原 64 条硬截断废止） |
| 超限策略 | 软上限不截断清单：超过时触发维护——显式 `expires` 到期的笔记先归档 `.versions/` 再删除，并引导模型合并同类笔记；设了硬上限才按 `updated` 倒序截断，被截断条数**明示**（清单尾部输出 omitted 提示，桌面记忆页按目录树列出全部笔记，不展示这条提示） |
| 命中后 | 模型调用读取工具取全文，单篇建议 5,000 tokens 内 |

`notes/docs/` 条目同样计入清单，只显示「显示名/名称 — 一行总要点」；整理摘要与合并笔记不得改写、删并或转述该目录。

这里有一个设计上的取舍要写清楚：**清单本身就是常驻成本，所以它的规模要有上限**。笔记可以无限多，清单不能。

64 这个数的来路：它是「约 6,400 tokens 常驻」这个预算折回来的，不是随手挑的整数偏好。比 40 条多一半，
仍在一份提示词能承受的量级内。真跑起来之后按实际笔记量与缓存成本校准，别当成终值。
**2026-11-10 修订**：64 硬截断已被 Android 现行的「软 128 / 硬不设」取代（T-96）——软上限只触发维护、
不截断清单，避免同步两端笔记数不一致时清单口径分叉；硬上限保留为可选配置，设了才截断并明示。

### 7.5 系统提示词拼装顺序（本 PRD 约定）

固定为以下顺序，两端必须一致：

1. 记忆根约定（`ROOT_PROMPT`，始终存在；语义与 Android `SystemPrompt.ROOT_PROMPT` 一致，工具名按各端适配）
2. `SOUL.md`（人格与语气，若有）
3. `AGENTS.md`（环境约定，若有）
4. `MEMORY.md`（近期聊天摘要）
5. `USER.md`（使用者画像）
6. 笔记清单（名称 + 摘要，含 `notes/docs/`）
7. 本轮附件文本（标注来源文件名）
8. 记忆写入提醒（`MEMORY_WRITE_REMINDER`，固定文案，桌面端置于整段提示词最末；仅当本轮存在可写表面——`memory` / `write_file` / `patch` 之一——时才出现）

**为什么顺序重要**：同一份记忆、同一个问题，手机与桌面必须给出可比的答案。顺序不同、分隔符不同、计数口径不同，都会导致「同一份记忆两个答案」。这是一个可以测但必须持续守的成本。

**桌面端落地状态（v0.16）**：根约定与共享顺序由 T-18 实现——`ROOT → SOUL → AGENTS → MEMORY → USER → 笔记清单`；`notes/` 清单由 T-04 注入，`notes/docs/` 随 T-18 计入。内核实际拼装里还有 PRD 未列的两段：skills 索引（位于笔记清单之后）与插件段。它们不改变前七项的相对顺序，
但**升级上游时动拼装顺序仍会冲突**（见 §5.4 登记表）。会话内提示词是启动/压缩重建时的快照，
磁盘上的记忆改动不会在会话中途重渲染（桌面端固有副作用，见 §5.3）。

**第 8 项为什么放在最末**：根约定（第 1 项）说的是「记忆怎么分层」，模型在长对话里丢的是「什么时候该写」。
Android T-88 的真实模型记录里，模型会在回复里讲「已记入 notes/」，文件却没写——补强三处提示词后 AC-03 才通过。
桌面端把同一句写入触发提醒做成常量放在提示词末尾：离本轮对话最近、每会话只计一次前缀缓存
（文本恒定，不随时钟或轮次变化），并且只在本轮真有写入工具时出现，读不到的智能体不会被要求写。

### 7.6 模型接口（本 PRD 约定）

| 项 | 规定 |
|---|---|
| 协议 | OpenAI 兼容的 Chat Completions：`POST {base_url}/chat/completions`，`stream=true` |
| 必填配置 | 接口地址、密钥、模型名 |
| 工具调用 | 使用该协议的 `tools` 字段，暴露两个工具：记忆写入、笔记读取 |
| 流式格式 | 逐块解析 `data:` 行，忽略无法解析的块而不是整体失败 |
| 超时 | 连接超时与首字符超时分开计；首字符超时后允许重试一次 |
| 失败降级 | 不支持工具调用的模型，退化为「无记忆写入」模式，并在界面明示「当前模型不支持写入记忆」 |

最后一行是必要的：不是所有兼容接口都真的支持工具调用，静默失败会让使用者以为记忆坏了。

### 7.7 同步对象（来自白皮书，摘要）

- 一个文件一个对象，对象名为定长不透明标识（不暴露路径）
- 每条记录携带：密钥代次、混合逻辑时钟、设备标识、内容摘要、体积
- 加密后上传，附加数据绑定「对象名 + 时钟 + 设备标识」，防止密文被挪到别的记录名下
- 中转方只做存取，不解析、不计数、不裁决

**不做的事**：不用 CRDT（内核直接读文件系统上的 Markdown，数据一旦不是普通文本，Agent 就读不到记忆）；不让模型判断谁更新（定序是机械问题，交给模型等于不可复现）。

---

## 8. 非功能需求

### 8.1 隐私与可自查

| 编号 | 要求 | 判定 |
|---|---|---|
| 隐 01 | 安装包不声明任何存储权限 | `dumpsys package` 中无 `READ_/WRITE_EXTERNAL_STORAGE`、无 `MANAGE_EXTERNAL_STORAGE` |
| 隐 02 | 默认只有一条出站链路：模型端点 | 默认配置抓包可见的目标域名只有配置里的模型端点；无统计、无更新检查、无崩溃上报。**显式例外**：用户主动开启的联网检索/工具按各端授权范围出站（Android 隐 07；关闭时零出站） |
| 隐 03 | 无账号、无登录、无激活 | 断网后 App 可打开、可读记忆、可看历史 |
| 隐 04 | 遥测默认关闭，收集与上传分离 | 设置页两个独立开关，默认均为关 |
| 隐 05 | 同步中转看不到内容与文件名 | 中转目录里全是密文对象，无路径痕迹、无中文片段 |
| 隐 06 | 记忆可被外部工具直接读取 | 记事本、`cat`、任意 Markdown 编辑器均可打开，无私有格式、无加密 |

**PC 验证进展（v0.18）**：被动更新门禁、headless `serve` 审计探针与真实 Electron NetLog 已全部落地。
干净产物 `apps/desktop/release/win-unpacked/Hermes.exe` 采集 12 秒：NetLog 无任何非回环目标，
headless 后端只出现回环 TCP，`evidence/t11.md`、`evidence/t11-desktop.json`。
本轮首次采集还查出内置主题经 `typography.fontUrl` 拉取 `fonts.googleapis.com`（并触发一次 Google DNS
查询），已从五个预设移除并加测试（§5.4）。**仍未覆盖**：真实模型请求的对话/工具流式出站，需要配置
端点后用 `capture_desktop_network.py --allow <host>` 复跑；显式开启的联网检索/工具按 Android 隐 07 另计。

隐 06 是这套设计的底线。任何一条需求如果会导致「记忆离不开本客户端」，就该被否决。

### 8.2 性能（初版目标值，未实测，评审可调）

| 项 | 目标 |
|---|---|
| 冷启动到可输入 | ≤ 2 秒（无运行时、无解包，这里只算界面起来） |
| 记忆读取（含清单） | ≤ 100 毫秒 |
| 首字符出现 | 取决于模型端点，App 侧不额外增加可感延迟 |
| 单文件文本抽取 | 10 MB 以内 PDF ≤ 5 秒；超出转后台并提示 |
| 安装包体积 | ≤ 30 MB（不含 OCR 模型；OCR 模型按需下载） |

安装包体积这一条是本形态的直接收益：原方案要把几百 MB 的运行时打进去，现在不需要了。

### 8.3 兼容性

| 项 | 要求 |
|---|---|
| 最低系统版本 | Android 8.0（API 26）；分区存储相关行为在 Android 11+ 单独验证 |
| 目标版本 | 与当期 Google Play 要求的目标 API 对齐 |
| 屏幕 | 手机竖屏为主；平板与折叠屏不专门适配，但不得错版 |
| 键盘 | 输入法弹起时消息列表不得被遮挡，最后一条消息始终可见 |
| 深色模式 | 跟随系统 |

### 8.4 可用性

- 所有破坏性操作（删除会话、删除笔记、撤销配对）二次确认，且说明后果
- 所有错误提示必须包含「发生了什么」和「你可以做什么」，不出现裸错误码
- 首次使用不要求读文档：向导三步走完就能对话

---

## 9. 验收标准

分三类。每条都必须**可执行、可观察**，不接受「感觉能用」。

### 9.1 功能验收

| 对应需求 | 验收操作 | 通过判据 |
|---|---|---|
| 记 01 / G3 | 在记忆页加一条「回答尽量短」，在持续会话中继续提问；PC 在压缩边界重读后验证 | 回答明显简短，且未重新告知该偏好；会话 ID 未变化 |
| 记 01 | 在电脑上改 `MEMORY.md` 并保存，手机回到前台后发一条消息 | 新内容立即生效，不需要重启 App |
| 记 02 | 对话中说「记住我下周三出差」 | `MEMORY.md` 出现该条；重启后仍在 |
| 记 03 | 把 `MEMORY.md` 模型写入到超过 3,000 字符（或当前配置上限）再让模型写入；再对 `USER.md` 写入超过 1,375 字符 | 超限保存被拒绝，提示实际字符数与上限；文件未被截断；`USER.md` 写入成功 |
| 记 04 / 05 | 就同一主题聊满五轮，观察笔记生成 | 生成 `notes/<category>/<topic>.md`，含名称与摘要；系统提示词里只有摘要不含正文 |
| 记 06 | 持续对话直到接近上下文上限 | 先生成摘要，再将有价值的事实写入笔记，最后原地压缩；会话 ID 不变，原始历史仍可查，下一轮读到整理结果。无新事实时可不新建笔记；抽取或写入失败不得覆盖原上下文或已有文件 |
| 记 07 | 编辑一条笔记并保存 | 下一轮对话即用到新内容 |
| 记 04 / 05（2026-11-10） | 笔记数超过软上限 128，其中一篇头部 `expires` 已到期；另一篇 `expires` 非法（重复字段 / 非日期）；`notes/docs/` 一篇连续 N 轮未读 | 到期篇先归档 `.versions/` 再删除，非法 `expires` 篇不删；清单不截断、全部条目仍注入；未引用候选经确认后才删且逐份留档；覆盖前旧版可在 `.versions/` 找到 |
| 记 06（2026-11-10） | `memory.organize_turns` 设为 2，连续对话两轮；整理中中断进程后重启再发一轮 | 第 2 轮回答完成后另起独立整理请求，只合并 / 清理 `notes/`，`MEMORY.md` / `USER.md` 修改时间不变；`.memory_incomplete` 成功后清除、中断后保留并在下一轮补做；设为 0 时不触发；`background_review` 行为不变 |
| 聊 01 | 提问一个需要长回答的问题 | 逐字出现；出现首字符前有等待态；无长时间空白 |
| 聊 02 | 生成中点停止 | 立即停止；已生成内容保留；可继续追问 |
| 聊 04 | 分别填错密钥、填不存在的模型名、断网 | 三种情况给出不同提示，且都说明下一步动作 |
| 聊 05 | 输入一半内容后强杀 App，重开 | 草稿仍在 |
| 聊 09（2026-11-13） | 设置 → 对话 → 机器人：会话滑动窗口填 6、冻结窗口填 2，连续对话 11 轮；随后把冻结窗口清 0 再聊 3 轮 | 第 6 轮请求只带最近 2 轮；第 7–10 轮在上次前缀之后追加；第 11 轮前缀重新冻结为最近 2 轮；冻结清 0 后每轮只保留最近 6 轮且无固定前缀；落盘会话与界面历史始终完整 |
| 文 01 / 04 | 从文件选择器选一份文字版 PDF 提问 | 抽取成功，回答基于 PDF 内容 |
| 文 03 | 从聊天软件长按文件 → 分享 → 选本 App | 直接进入提问界面，文件已被引用 |
| 文 08 | 选一份扫描件 PDF | 正常抽取或明确提示识别质量有限，不出现「编造内容」 |
| 文 09 | 查看系统设置里的应用权限 | 无任何存储权限 |
| 设 06 | 全新安装后查看设置 | 两个遥测开关默认均为关 |
| 同 02 | 两台设备配对后，在 A 上改记忆 | B 上只收到记忆与笔记的变化；配置文件、密钥、会话流水不出现 |
| 同 06 | 两端同时改同一条记忆并同步 | 出现「待确认」，可选择保留哪一边；被覆盖的版本可在 `.versions/` 找到 |

### 9.2 隐私验收（每次发版前跑一遍）

| 检查 | 命令 / 操作 | 通过判据 |
|---|---|---|
| 权限 | `adb shell dumpsys package <包名> \| grep -i permission` | 无存储类权限 |
| 出站域名 | 抓包或 `adb shell dumpsys netstats` 对照 | 只有配置里的模型端点 |
| 记忆可读 | 插数据线，用记事本打开 `memories/MEMORY.md` | 正常显示，无乱码、无加密 |
| 断网可用 | 飞行模式启动 App | 可打开、可读记忆与历史；发消息时提示网络不可用 |
| 中转不可读 | 查看中转存储目录 | 全是定长不透明文件名与密文，无路径、无中文 |

### 9.3 回归验收

| 项 | 判据 |
|---|---|
| 升级不丢记忆 | 覆盖安装新版本后，记忆、笔记、会话全部保留 |
| 换机可恢复 | 导出压缩包 → 新机导入 → 记忆与笔记完整，会话可缺（会话不同步） |
| 两端答案可比 | 同一份记忆、同一个问题，手机与桌面的回答在事实层面不矛盾 |

**落地状态（v0.18）**：第一条已在本机验收——同一台 Windows 上对已有 per-user 安装连续静默覆盖两次，
隔离 `HERMES_HOME` 里的 `memories/`、`notes/`、`sessions/` 安装前后逐字节一致，真实 `~/.hermes` 未被改动，
工具从不执行卸载（`evidence/t12.md`，`scripts/verify_nsis_overwrite.ps1`）。应用首跑停在 bootstrap，
「运行中的后端不改写记忆」仍属未验证边界。第二条需要换机流程实测；第三条待 Android 侧答案（`evidence/t10.md`）。

最后一条使用固定记忆样本 + 十个固定问题，每次改动提示词拼装逻辑时人工比对一次。
基线在 `evidence/fixtures/memory-comparison/`；v0.16 起样本须按新契约重建（`MEMORY.md` 3000 / `USER.md` 不限 /
根约定 / `notes/docs/`），旧 2200/1375 样本与散列作废。`scripts/verify_memory_comparison.py --answers <json>`
负责确定性比对，Android 侧十题原始回答仍待 T-81 / T-88 完成后采集，见 `evidence/t10.md`。

---

## 10. 里程碑

**不排时间。** 这个量级没有可类比的样本，写出来的日期都是编的，而编出来的日期会被拿去承诺，最后变成必须解释的偏差。

每个里程碑给「能演示什么」和「能不能停在这里」。

### 第一里程碑：能说话

**范围**：模型配置、流式输出、持续会话与历史、记忆读取与注入、记忆页（只读）。

**能演示**：装一个 APK，填上接口与密钥，问一句话能流式答出来；打开记忆页能看到两份记忆文件的内容；改一下文件里的偏好，下一句回答就变了。

**能停在这里吗**：能。此时它已经是一个「比网页版多了本地记忆」的聊天工具。

### 第二里程碑：记得住

**范围**：记忆写入、超限拒绝、笔记分片、清单注入、超长整理、记忆页编辑。

**能演示**：聊三轮之后关掉 App，第二天重开继续同一会话，它仍然知道昨天说的事；触发超长整理后会话 ID 不变，历史仍可查；手动把记忆写超限，看到的是拒绝而不是静默截断。

**能停在这里吗**：能，但这是产品的**核心价值线**。过了这条线它才叫「有记忆的助理」，之前只是聊天工具。

**这一步的未知量**：超长整理的那段提示词。什么时候该压缩、压缩时保留什么，是一个判断而不是一个配置。它的输出质量决定三个月后记忆里剩下的是结论还是流水账。**这是全案唯一没有现成答案的地方。**

### 第三里程碑：找得到

**范围**：文件选择器、分享意图、文本抽取（PDF / docx / xlsx / 图片 OCR）、附件进提示词、资料库清单。

**能演示**：从聊天软件把一个 PDF 分享进来，直接问「这份报价单金额多少」，答得出来。

**能停在这里吗**：能。到这里「记忆、聊天、读文件」三件事全齐，是本期完整形态。

### 第四里程碑：搬得动

**范围**：配对、加密对象、白名单、客户端定序、合并留痕、轮换、状态可见。

**能演示**：两台设备配对，在 A 上改一条记忆，B 上收到；两端同时改，冲突可见可选；换配对码后旧设备读不到新数据。

**能停在这里吗**：这不是可选里程碑，但它可以推迟——**在它之前，手机独占写入、电脑只读，冲突根本不存在**。这是最省事的过渡态，可以维持很久。

### 第五里程碑：远程模式

**范围**：设备鉴权与绑定、令牌撤销、连接桌面网关、模式标识、自动降级。

**能演示**：未授权设备无法连接；完成绑定后，手机切到远程模式，让桌面执行一次工具调用（读文件、跑命令），结果回到手机界面；断连时回本机模式并保留草稿。

**实施顺序**：已按 §6.6 / v0.6 决定做，先远 04 鉴权，再远 01 连接与远 02/03 体验；排在本机主线之后，不阻塞前三个里程碑。

---

## 11. 风险与未决问题

| 编号 | 问题 | 影响 | 现状 |
|---|---|---|---|
| R1 | 超长整理的提示词质量 | 直接决定长期记忆是结论还是流水账 | 未解决。建议用真实对话回放评估，不靠主观感觉 |
| R2 | 两端记忆语义一致 | 「同一份记忆、两个答案」 | 部分缓解。固定样本与十题判据已建立、PC 读取已验证；尚待 Android 联调比较原始回答，见 §9.3、`evidence/t10.md` |
| R3 | 上游记忆格式漂移 | 桌面升级改了格式，手机不会自动跟上 | 部分缓解。手机端只依赖「Markdown + 字符上限」这两个最稳定的性质，其余不依赖。桌面侧已有 `UPSTREAM_UPGRADE_CHECKLIST.md` §3 + `scripts/check_upstream_memory.py`，升级时机器可查 |
| R4 | 清单规模增长 | 常驻 token 成本随笔记数量上升 | 已改为**软上限 128（默认）+ 可选硬上限（默认不设）**（v0.23）：软上限不截断清单，只触发维护（过期清理、合并引导）；设了硬上限才按 `updated` 倒序截断并明示条数。仍需按真实笔记量校准 |
| R5 | 助记词全部丢失 | 数据永久不可读，无法恢复 | 无技术解。用流程对冲：纸质离线备份，与设备分开存放，不拍照、不进云笔记 |
| R6 | 手机端无法运行本地模型 | 白皮书的「三档外传」在手机上只有两档可用（普通云接口 / 零留存云接口），物理离线档只能靠桌面 | 需在白皮书 §3 补一句限定，避免承诺超出能力 |
| R7 | 历史路线旧形态误导实施 | 旧 HTML Ver 1.4 含内置运行时、proot 与零补丁假设，照旧施工会突破 Android 边界或与已批准 fork 策略冲突 | 已对齐（T-14）。采用 [仓库路线 v1.6](./IMPLEMENTATION_ROADMAP.md)，旧 HTML 只作历史；A3 既有例外见 §0 / §5.4，逐项核对见 [evidence/t14.md](./evidence/t14.md) |
| R8 | 工具调用的兼容性 | 部分「OpenAI 兼容」接口并不真的支持工具调用 | 已定降级：退化为无写入模式并明示，不静默失败 |

### 待决清单

评审时需要拍板的三件事：

1. **同步是否随第一版发布**。建议不随。先让手机独占写入，把记忆质量做扎实，同步单独作为一次发布。
2. ~~**笔记清单上限**。~~ 已定 **64 条**（暂定）；剩余工作只是按真实笔记量校准，不再是决策项。
3. ~~**是否保留「远程模式」这个入口**。~~ 已定 **做**（2026-10-28）。顺序：先远 04 鉴权，再远 01 连接。

---

## 12. 附录

### 12.1 术语

| 词 | 含义 |
|---|---|
| 记忆 | 已形成的结论：偏好、环境事实、约定、各主题的来龙去脉。存在 `memories/` 与 `notes/` |
| 会话 | 一次对话的完整流水。不同步、可丢弃、可检索 |
| 笔记 | 按主题分片的长记忆，按需加载，不常驻 |
| 类别 | 笔记的一层子目录，固定枚举（§7.1）。目录名英文（`work/`），显示名中文（`工作`），清单里显示为 `工作/名称` |
| 清单 | 所有笔记的「名称 + 一行摘要」，常驻在系统提示词里 |
| 本机模式 | 手机直连模型端点，只做对话、记忆、读文件。默认模式 |
| 远程模式 | 手机连桌面网关，借用完整内核（工具、技能、定时任务）。本期已决定实施，使用时显式选择 |
| 数据根 | 记忆与笔记的存放目录。桌面是内核数据目录，手机是 App 外部私有目录 |
| 哑存储 | 只存密文、不解析、不定序、不知道文件名的中转 |

### 12.2 与另外两份文档的关系

| 文档 | 回答什么 | 读者 |
|---|---|---|
| 技术白皮书 | 凭什么这么设计，每条主张怎么自查 | 评审者、未来的使用者 |
| [选定方案与实施路线 · 仓库对齐版 v1.6](./IMPLEMENTATION_ROADMAP.md) | 怎么建，先做什么后做什么；按本仓已批准的架构与版本策略施工 | 动手的人 |
| 本文 | 做什么，做到什么程度算完成 | 执行团队、验收方 |

**历史原件**：《选定方案与实施路线》HTML Ver 1.4 保留为历史资料，其中「内置运行时」相关内容已作废。
当前实现采用上表的仓库对齐版，不再照旧 HTML 施工。白皮书 A3 的既有 fork 例外按 §0 / §5.4 处理；
外部白皮书没有被改写。原件版本、散列与旧到新映射见 [T-14 核对记录](./evidence/t14.md)。

### 12.3 变更记录

| 版本 | 日期 | 变更 |
|---|---|---|
| v0.1 | 2026-10-28 | 首版。依据白皮书 Ver 1.2 的形态（Android 只做对话与记忆）编写 |
| v0.2 | 2026-10-28 | §5.1 / §5.4 由「不 fork、不打补丁」改为「fork + 受控补丁」，新增受控补丁登记表。理由：§7.5 的拼装顺序与 `notes/` 清单注入无法在插件层实现 |
| v0.3 | 2026-10-28 | 清单上限 40 → **64**（暂定）；`notes/` 改为按类别分一层子目录；§5.4 跟随节奏定为「上游稳定 Release tag」；§6.6 补 **远 04 鉴权与绑定** |
| v0.4 | 2026-10-28 | §7.1 笔记类别定为**固定枚举**（初版 7 类），配「写入严格、读取宽松、扩张只改两处」三条规则 |
| v0.5 | 2026-10-28 | 类别**目录名一律英文小写**（`work/` `study/` …），显示名仍为中文；目录名与文件名规则分开（只约束目录，`<topic>.md` 可用中文） |
| v0.6 | 2026-10-28 | §6.6 远程模式由「可选」改为**决定做**：远 01 优先级升为必做，远 02/03/04 去掉「若做远 01」条件；§11 待决 3 结案 |
| v0.7 | 2026-10-28 | 新增 §5.5 交付形态：Electron 打包（`nsis` + `portable` / `AppImage` / `dmg`），用 fork 覆盖层，不碰上游主配置；不做自动更新；品牌标识留待对外分发前定 |
| v0.8 | 2026-10-28 | §5.4 版本号定为 `上游版本-fork.<N>`（`0.22.5-fork.1`），并写明它是 pre-release、且不属于本仓 `STABLE_TAG_RE` 认可的形态，不得喂进 release 校验器 |
| v0.9 | 2026-10-28 | §5.4 补「同一 release 两套拼写」：桌面 `0.22.5-fork.1`（SemVer）、Python `0.22.5+fork1`（PEP 440 本地版本），含义相同、字符串不同 |
| v0.10 | 2026-11-03 | 按 T-01 / T-03 / T-04 / T-09a 实现回写：§5.4 登记表补 `notes/` 与超限报文两条补丁（文件清单更正为 `hermes_notes/store.py`、`tools/memory_tool_store.py`）；§7.4 截断明示区分桌面（清单尾）与手机（记忆页）；§7.5 补桌面落地状态与实际多出的两段；§11 R3 / R4 更新进展。远程鉴权（远 04）以纯插件落地，未新增内核补丁 |
| v0.11 | 2026-11-03 | 修复笔记 `updated` 未提取导致的清单排序错误；记录 T-05 数据侧验证、T-10 固定样本与待联调状态、T-15 既有 Windows 产物复核。§5.4 补登已有被动更新 opt-in 补丁；仍未宣告完整超长流程、跨端答案或正式覆盖安装通过 |
| v0.12 | 2026-11-03 | 修复桌面 CLI 探针及 HTTP 轮询绕过被动更新 opt-in 的问题；保留手动检查并区分禁用、失败和已经最新。补登 HTTP 路由补丁，记录真实 Windows TCP 局部观察；T-11 仍需完整桌面出站验收 |
| v0.13 | 2026-11-03 | T-14 找回路线 Ver 1.4 与白皮书 Ver 1.2 原件，新增仓库对齐版路线 v1.5 并同步 R7、附录和链接；§0 明确 v0.2 已批准的 A3 fork 例外。第五里程碑与 v0.6 已定远程范围一致，先鉴权再连接；未新增 Android 执行能力或宣告其他待办验收通过 |

| v0.14 | 2026-11-03 | 根据使用者确认，PC 与手机均使用持续会话，超长整理保留会话 ID 与历史；§5.5 新增安装优先复用本机兼容环境，登记 T-16 补丁。修复笔记清单扫描读取正文的问题，路线升 v1.6；完整自动抽取仍须验收 |
| v0.15 | 2026-11-05 | §5.5 补两条 T-16 口径：版本比较只在锁文件写纯数字时进行，否则按不兼容处理；MCP stdio 的 `uv`/`uvx` 不参与本机复用，始终用受管副本。T-16 在 Windows 按四项验收结案，真实下载完成、posix 通道与密封发行包仍未验证 |
| v0.16 | 2026-11-06 | 与 Android 现行契约对齐（`PRD_ANDROID.md` / `AGENTS_PROJECT.md` / T-81 / T-88 / T-112 / T-113）：§7.2 `MEMORY.md` 模型写入默认 3000、可配置、`0` 不限，`USER.md` 不限，取消合并上限；计数改为码点 + 簇尾归并；§7.1/§7.3 新增 `notes/docs/` 固定例外；§7.5 增补根提示词；§8.1 增补显式检索出站例外；§5.4 登记对应补丁。T-05 口径改为事实由常规记忆工具轮写入 notes，不要求压缩同轮抽取 |
| v0.17 | 2026-11-06 | §5.4 登记 `hermes_cli/lan_addresses.py` 与 `web_server.py` 的局域网横幅：非回环绑定打印可达 IPv4 地址与配对提示，默认回环绑定与鉴权门禁不变（T-09b 远 01） |
| v0.18 | 2026-11-06 | 收尾三件事：① T-11 用真实 Electron NetLog 结案，发现并修掉内置主题远程字体外联（§5.4 新登记 `apps/desktop/src/themes/presets.ts`），采集器改为解析数字事件类型并优雅退出；② T-12 在本机用 NSIS 覆盖安装两次结案（隔离 `HERMES_HOME` 逐字节保留、真实 `~/.hermes` 不动、从不卸载），T-15 产物在干净提交 `56b7516be4` 重建并刷新哈希；③ T-16 的 65 项失败逐条分类到 `evidence/t16-failures.md`（58 项已修或改为带理由的门禁，7 项为既有 Windows/环境残余），新增统一验收入口 `scripts/pc_acceptance_manifest.json` + `scripts/verify_pc_acceptance.py` 与 `evidence/handoff/` 交接物 |
| v0.19 | 2026-11-06 | 上游基座由 v0.22.5（`f5e0dd8e9b`）改钉到 **v0.23.0（`2bd378ed1b`）**：`origin/main` 先硬回退到上游，`main` 复位到 v0.23.0 并打本地 tag `v0.23.0`；fork 的 55 个提交正向重放（`git rebase --onto v0.23.0`）落在 `patches-v0.23.0` 分支，版本号随之改为 `0.23.0-fork.1` / `0.23.0+fork1`（换基座 N 归 1），补丁列重导出为 57 个补丁（56 个提交 + 1 个未跟踪交付物补丁）。桌面端两处行为差异按 fork 规则处理：单机器人面板不显示网关群聊（`groups.list` 的房间不再进列表），`pm/install.py` 的宿主工具复用与上游 `env_for` 单次依赖优先遍历合并保留两者 |
| v0.21 | 2026-11-09 | §7.5 增补第 8 项「记忆写入提醒」：引入 Android T-88 验证过的写入触发文案，作为常量置于提示词最末，并按可写工具门控；同时把 `memory` 工具描述里「任务中学到的东西放进 skill」改为「长期事实进 `notes/`、可复用流程进 skill」，消除提示词与工具描述互相打脸 |
| v0.22 | 2026-11-09 | 记忆页从「只读查看器」改为可编辑：`/api/memory/docs` 增加 `editable` 标记，新增 `POST /api/memory/doc`（四份上下文文件 + `notes/**.md`，`notes/docs/` 保持只读，路径白名单 + 原子写 + 大小上限）；桌面页把笔记平铺列表改为 `notes/` 目录树，右侧改为按文件编辑（保存 / 撤销 / Ctrl+S / 未保存标记 / 切文件保留草稿）。编辑在下次会话或压缩后进入提示词（桌面提示词会话内冻结，见 §5.3）。§5.4 登记该路由与页面，§7.4 超限提示改为「桌面记忆页不展示」 |
| v0.23 | 2026-11-10 | **移植 Android 笔记清单上限与生命周期、整理轮次（用户指示）**：§7.4 清单上限由固定 64 硬截断改为软 128 + 可选硬上限（默认不设），软上限只触发维护不截断；§7.3 front matter 增 `expires` / `lastUsed` 严格解析（对齐 Android `NoteFrontMatter`）；记 04 补生命周期（超软上限清理到期笔记先归档再删、docs 未引用候选经确认删除、工具覆盖前归档 `.versions/`）；记 06 补整理轮次 `memory.organize_turns`（默认 0 关闭，独立整理请求只做 notes 维护，不写 `MEMORY.md` / `USER.md`，`.memory_incomplete` 标记补做，与 `background_review` 并存）。两端 `MEMORY.md` 语义各自维持现状，不统一。§5.4 登记两条补丁，§9.1 增两条验收，`TODO.md` T-28 / T-29 |
| v0.24 | 2026-11-13 | **新增会话滑动窗口与冻结窗口（用户指令，移植 Android 设 08）**：聊 09 新增 `context.session_window_turns` / `context.frozen_window_turns`，只裁剪发送副本、落盘历史不变；冻结前缀按 X/Y 周期重冻以维持前缀缓存。Desktop 设置 → 对话 → 机器人新增一页；§5.4 登记补丁，§9.1 增一条验收，`TODO.md` T-37 |
| v0.25 | 2026-11-16 | 文档回写：§5.4 版本方案改为独立版本线 `0.3.25-lungo` / `0.3.25+lungo`（2026-11-16 用户指令，停用「上游版本-fork.<N>」；上游基座仍为 v0.23.2，见 T-36）；§11 R4 改为 v0.23 已定口径（软上限 128 + 可选硬上限，软上限不截断）；§5.4 Auto Review 行的需求编号补为「用户指令 2026-11-12 / T-30、T-31」；T-37 登记完成并附证据 |
| v0.26 | 2026-11-16 | **新增轻量密封完整版（用户指令 2026-11-16 / T-38）**：§5.4 新增裁决条目，部分推翻 2026-11-06「只发 headless」（当时重量理由针对 3.7 GB 全量密封；轻量密封约 450 MB 装后 / 200 MB 安装包）。复用 `bundled` 变体链 + `HERMES_BUNDLE_TOOLS=python` 子集过滤，Electron 零改动；`pm` 写子命令在密封布局下拒绝执行（只读，升级换包）。§5.4 登记两条补丁；构建入口 `scripts/build-full.ps1`，产物 `apps/desktop/release-full/`；使用说明见 `INSTALL.md` 完整版章节 |
| v0.27 | 2026-11-17 | **版本统一 + 密封安装放行 `pm install`（用户指令 2026-11-17）**：§5.4 版本方案改为安装包与软件本体同一字符串 `0.3.25+kaltsit`（SemVer build metadata 与 PEP 440 本地版本的交集形态；`-lungo` 的 pre-release 排序边界随之消失，`STABLE_TAG_RE` 边界保留）；T-38 密封守卫收窄为 `repair / gc / update / lock` + install 的 venv 同步形态（裸 install / `--extra` / `--test-environment`）——命名工具 `pm install` 写可写 store（`%LOCALAPPDATA%\hermes\tools`），是密封安装拉取缺失工具的途径（懒安装路径同达，不经 CLI 守卫） |
| v0.28 | 2026-11-17 | **pm 下载镜像 knob（用户指令 2026-11-17）**：npm/PyPI 已有镜像 knob，GitHub 等受管工具下载源（lock 里 104 个 URL）没有——新增 `HERMES_PM_DOWNLOAD_MIRROR` 前缀重写（`pm/artifact_mirror.py::pinned_source`），镜像优先、原站与 hermes-assets 兜底，sha256 全程校验；未设时行为不变。§5.4 登记一条补丁 |
| v0.38 | 2026-12-24 | **基座升级到 v1.1.0（`064c0c9df2d1df27a813b5978bcd11fd757dcb2d`）+ 版本升至 `0.4.0+kaltsit`**：在 `patch/v1.1.0` 上以 `--no-ff` 合入 `patch/v0.23.4` 全量 fork 定制（品牌、产品页、补丁、测试、文档），按新基座 API 适配（`tools/builtin/files/*`、`terminal_backends/*`、`approval/*`、`bots/*`、`utils.url_safety` 等模块迁移；桌面 i18n/approval owner/连接器接口变更）；`pyproject.toml`、`apps/desktop/package.json`、`uv.lock` 统一为 `0.4.0+kaltsit`，重建 Linux deb/rpm。上游基座 `v1.1.0` 与 tag 未机器核对；`STABLE_TAG_RE` 边界保持不变 |
| v0.37 | 2026-11-23 | **品牌口径现状说明 + §5.4 登记补缺（文档回写，代码保持现状）**：§5.5 品牌名段仍写 `KouriChat Next`，而代码现状是 `apps/desktop/package.json` 的 productName `Kouri Harness`、`apps/desktop/scripts/set-exe-identity.mjs` 的 ProductName `Hermes` / FileDescription `Kal'tsit`、版本 `0.3.25+kaltsit`——口径差异在此登记，代码不动，待对外分发前统一（`evidence/` 历史证据不改）；§5.5「构建产物元数据」的安装包“文件说明”已按现状回写为 `Native desktop shell for Kal'tsit.`。同日 §5.4 登记表补登此前漏登各行：T-38 `build-full.ps1`、T-41 `pm/features.py`、T-42 沙箱提权链、T-43 打包优化（含上游 `electron-builder.config.cjs`）、T-44 密封包去 `.pyc`、T-45 快照排除、T-46/T-48 跳过 webapp、T-47 zip 解压、T-49 上下文管理 |
| v0.36 | 2026-11-19 | **上下文管理对齐手机端（用户指令 2026-11-19 / T-49）**：新增 `context.window_token_budget`（默认 0，照 Android `ChatContextTrimmer.trim`：system 占预算、最新一条永不裁、只裁发送副本，文案声明会打破前缀缓存）；整理轮次改为同时回写 `memories/MEMORY.md`（模型输出 `---MEMORY---` 段，代码 CAS + `.versions/` 归档 + 字数上限）；两个键（含 `memory.organize_turns`）进设置页 |
| v0.35 | 2026-11-18 | **安装器改用 zip 解压（用户指令 2026-11-18 / T-47）**：7z 路径把 payload 解压到临时目录再用无进度的 `CopyFiles` 复制一遍（写三遍），进度条回退后长时间不动；`nsis.useZip: true` 让 `nsisunz::Unzip` 直接解压到安装目录，去掉复制阶段。代价：zip 压缩率低于 LZMA，安装包变大 |
| v0.34 | 2026-11-18 | **完整版不打包 dist-webapp（用户指令 2026-11-18 / T-46）**：`apps/desktop/dist-webapp`（1,086 文件 / 985 个 js chunk，`hermes webapp` 浏览器宿主产物）不进密封子集；`hermes serve` 的面板走 `hermes_cli/web_dist`（60 文件）不受影响，启用 webapp 的 home 由 `hermes webapp` 重建 |
| v0.33 | 2026-11-18 | **密封包不带 .pyc（用户指令 2026-11-18 / T-44）**：payload 的 8,724 个 pyc（占文件数 32%）全部去掉——`build_environment(compile_bytecode=False)`、跳过 `bake_bytecode`、清理解释器 stdlib 缓存；运行时对无 `.hermes-baked-pycache` 标记的 payload 本就重定向到 `%LOCALAPPDATA%\hermes\pycache`，代价是首启一次性冷编译。文件数 27,487 → 约 18,800 |
| v0.32 | 2026-11-18 | **打包第二轮优化（用户指令 2026-11-18 / T-43）**：`asar.unpack` 由 `dist/**` 收窄为 `dist/native/**`（1,126 个渲染产物不再逐个解压）；密封包 extras 去掉 `google`（109 MB，google-workspace 在密封包内不可用）。压缩方式保持 electron-builder 默认 `normal`。剩余约 2 万 `.py`/`.pyc` 文件受 `bake_bytecode` 断言与 Python 导入约束，已到下限 |
| v0.31 | 2026-11-17 | **Auto Review 失效与沙箱提权引导（用户指令 2026-11-17 / T-42）**：Auto Review 的 `{"enabled": false}` 在 custom 端点被投影成 `reasoning_effort: none`，serde 枚举拒绝的措辞未被 `agent/error_classifier.py` 识别 → 每次审查 400 → FAILED → 转人工；补 `unknown variant` / `expected one of` 进 closed-level-set 标记。沙箱提权机制（`terminal(sandbox=…)` + 人工审批 + 单次生效）本已存在；阻断反馈只指 config.yaml，模型改用更严档位，`failure_note` 补模型可执行的提权路径。`approvals.mode: auto` 下提权改由 auto review 决定（与其对危险命令已有的 `auto → approved` 语义一致），`REVIEW_POLICY` 明确 `sandbox` 请求按该档位下的实际副作用定级；`skip_tools` 含 terminal 时无审查，仍人工 |
| v0.30 | 2026-11-17 | **完整版安装时长异常（用户指令 2026-11-17 / T-41）**：实测安装包 583 MB / 展开 2.2 GB / 7.6 万文件，超 T-38 设计 3 倍；根因是密封子集 venv 仍 `--all-extras`（49 个可选集成）。改为 `--extra all`（政策 9 个常驻 extras，其余在密封包内不可用——与只读语义一致）；`.pyc` 保留（`bake_bytecode` 覆盖率断言是防冷编译停顿的性能契约）。§5.4 T-38 行补记 |
| v0.29 | 2026-11-17 | **整理时机对齐手机（用户指令 2026-11-17 / T-40）**：审计确认窗口（设 08）与 Android `ChatFrozenWindow` 逐轮调度一致，无需改动；整理（记 06）两处纠正——触发从 turn prologue 移到回答交付后（`turn_finalizer`，对齐 `finishStream`，错误/中止/拦截轮丢弃名额），并引入 `notes/.organize-incomplete` 补做标记（对齐 `MemoryOrganizer` 的 mark/commit/retry，取代 T-29 的「无标记」实现）。§5.4 该行改写 + T-40 登记 |
| v0.38 | 2026-12-04 | **Linux 完整版 deb/rpm 构建（用户指令 2026-12-04 / T-51）**：新增 `scripts/build-full.sh`，与 Windows 构建入口同目录，复用密封 payload 与构建锁；Linux fork 覆盖层改为 `deb` + `rpm`，包名/安装前缀 `kouri-harness` / `/opt/kouri-harness`，桌面启动器显示名 `Kouri Harness`，桌面数据仍在 `HERMES_HOME`，sandctl 从用户源码库编译后随 Linux 包分发（2026-12-07 补充）；§5.4 登记表补登，§5.5 更新 Linux 交付形态 |
