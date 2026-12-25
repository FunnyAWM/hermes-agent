# patch/v1.1.0 现状与待办

记录日期为 2026-12-24。工作目录 `/media/funnyawm/数据/VSCodeProjects/hermes-agent`，分支 `patch/v1.1.0`，当前 HEAD `bc02baa6e3`（`fix(desktop): align portal Bots page stage with redesigned pages`）。基座为上游 v1.1.0（`064c0c9df2d1df27a813b5978bcd11fd757dcb2d`），版本号 `0.4.0+kaltsit`。本机 `/opt/kouri-harness` 仍是 16:58 的旧包；新包已于 2026-12-25 08:21 用国内镜像构建完成，位于 `/home/funnyawm/hermes-python-build/HermesBundled-0.4.0-linux-amd64.deb`（以及 `.rpm`），等待 `sudo dpkg -i` 安装（后台会话没有 sudo 密码）。

## 当前代码状态

### 已完成并提交

- `43c46276dc` 合入 `patch/v0.23.4` 全量 fork 定制到 v1.1.0；`dcd86c5497`、`3a1627cf4a`、`3116caa260`、`d4c09f4e13` 完成运行时代码、桌面 UI/品牌适配与版本号更新。
- `11489a349b` 恢复 `X-Hermes-*` 协议头名（批量改名曾把 HTTP 头名写成带空格的 `X-Kouri Harness-...`，非法头名导致请求发送前失败）。同时恢复 `Hermes-Taken-At` 与测试 profile 名 `Hermes`。展示文案保持 `Kouri Harness`。

### 本轮已提交

- `c5008cb41c` `fix(tui_gateway): stop split-module placeholders shadowing server globals`：`methods_sync.py` 的 `_ok` / `_profile_home` / `_session_profile_runtime_scope` 改为 `TYPE_CHECKING` 声明；`tests/tui_gateway/test_methods_sync_profile_guard.py` 加回归测试，已证明修复前 4 个用例全部报 `TypeError: 'NoneType' object is not callable`，修复后 4/4 通过。
- `f8555d380c` `fix(pm): drop orphaned wecom extra anchor removed upstream`：删除 `pm/extras.py` 中上游已删除的 `wecom` extra 锚点，`tests/pm/test_extras.py` 20/20 通过，`uv sync` 不再因旧生成携带未定义 extra 失败。
- `6b45d92d33` `feat(desktop): restore single-bot Bots page in portal shell`：新增 portal 插件页 `/bots` 与侧栏入口（`$portalPreferred` 门控，仅 portal shell 注册），复用单机器人规则、`BotRow`、`EditProfileDialog`、SDK 导出的 `PageHeader`/`PageCard`。
- `2faa8e5f92` `feat(desktop): restore Memory entry in portal rail`：portal rail 加回记忆入口（`book` 图标、`/memory` 路由），导航测试 49 通过。
- `c8426e444f` `test(desktop): cover portal Bots page registration`：补 portal-only 注册测试，`plugin-panes.test.tsx` 10 通过。
- `bc02baa6e3` `fix(desktop): align portal Bots page stage with redesigned pages`：Bots 页根节点补 `data-page-surface`，内层 `.page-stage[data-scrolls]` 对齐 `page-stage` 列宽/内边距契约。
- `owned/`：未跟踪，测试/运行生成的 Hermes home 残留（仅 `SOUL.md` 与空缓存目录），上游 `707cf0fde0` 已特意取消跟踪；不要提交。

### 本机运行环境事实

- `github.com` 与 `nousresearch.github.io` 当前网络不可达（curl 超时/拒绝）；PyPI 可走 TUNA，`~/.config/pip/pip.conf` 已设 `https://mirrors.tuna.tsinghua.edu.cn/pypi/web/simple`。
- 运行 `source ./activate`、PM 工具/运行时安装时需加 `HERMES_PM_DOWNLOAD_MIRROR=https://gh-proxy.com/`（用户已指定），否则 PM 卡在 GitHub 下载。上次还遇到旧 `pm/launch.py install` 进程占着 `/home/funnyawm/.hermes/tools/.install.lock`，需先确认/结束残留进程。
- pre-commit hook（lefthook）要求 `source ./activate` 完成后的环境；环境未就绪时提交需 `--no-verify` 并说明。
- 运行日志：`~/.hermes/logs/errors.log`、`gateway.log`。

### 已定位的根因证据

`~/.hermes/logs/errors.log` 在 2026-12-24 16:43–17:13 大量报错：

```
ERROR tui_gateway.server: pool RPC handler failed for method='i18n.catalog'
TypeError: 'NoneType' object is not callable   # tui_gateway/server.py:505 _session_profile_runtime_scope
ERROR tui_gateway.ws: ws dispatch crash method=plugins.manage
TypeError: 'NoneType' object is not callable   # tui_gateway/ws_legacy_fallback.py:98 server._profile_home
ERROR tui_gateway.server: ... method='subagent.roster' ...
TypeError: 'NoneType' object is not callable   # _ok
```

受影响方法包括 `plugins.manage`、`i18n.catalog`、`i18n.languages`、`display.status`、`billing.state`、`subscription.state`、`pet.info`、`mcp.servers.*`、`subagent.roster` 等。

## 待办（用户 2026-12-24 分配）

### T-24-01 修复 `methods_sync` 覆盖 server 全局函数（进行中）

- [x] 定位根因并修改 `tui_gateway/methods_sync.py`（`TYPE_CHECKING` 声明）。
- [x] 补回归测试，断言导入并注册后 `server._ok`、`server._profile_home`、`server._session_profile_runtime_scope` 可调用；先证明修复前失败（`tests/tui_gateway/test_methods_sync_profile_guard.py`）。
- [x] 跑 `scripts/run_tests.sh tests/tui_gateway/test_methods_sync_profile_guard.py`（4 通过）及 server 相关定向测试。
- [x] 提交并重建 `/opt/kouri-harness` 包，新 deb/rpm 已生成并校验包内 `methods_sync.py` 为 `TYPE_CHECKING` 版本、桌面 asar 含 Bots/Memory 代码。
- [ ] 用 `sudo dpkg -i /home/funnyawm/hermes-python-build/HermesBundled-0.4.0-linux-amd64.deb` 安装新包并实机确认启动日志无 `NoneType` 报错（需要用户输入 sudo 密码）。

### T-24-02 插件市场插件无法加载（internal error）

- 现象：桌面加载插件市场插件时提示 internal error。
- 已定位：`plugins.manage` RPC 因 T-24-01 的全局覆盖崩溃；后端定向测试 `test_plugins_manage_settings.py` / `test_plugins_manage_inspect.py` / `test_plugins_catalog_lookup.py` / `test_memory_docs_router.py` 共 26 通过。
- 另需确认：Capabilities → Plugins 目录列表由渲染进程直接 `fetch` `https://nousresearch.github.io/hermes-agent/docs/api/plugins.json`（`apps/desktop/src/app/capabilities/catalog/catalog-data.ts`）。切换直连网络后 `curl` 已确认该 URL HTTP 200，暂不需要镜像/缓存兜底；待安装新包后实机复验。

### T-24-03 Super Agent 插件缺失

- 现状：`plugins/super_agent/`（后端插件、`plugin.yaml` `settings_page: {location: root, title: Super Agent, icon: hubot, order: 85}`）已在源码与 `/opt/kouri-harness/resources/agent-payload/hermes-agent/plugins/super_agent` 中；桌面设置入口由 `plugins.manage` 列表驱动的 `pluginSettingsTopLevelNav` 提供。
- 已定位：`plugins.manage` 崩溃导致列表为空，Super Agent 设置页与其他插件一起消失；T-24-01 修复后复验 Capabilities → Plugins 与 Settings 根菜单中的 Super Agent 入口。
- 另：`workspace_root` 在 `plugins/super_agent/plugin.yaml` 中 `required: true`，`hermes_cli/plugins_manifest.py::validate_config_schema` 只记 warning、永不阻止加载；Desktop `pluginSettingsTopLevelNav` 只按 `settings_page.location === 'root'` 过滤，不依赖 `workspace_root` 是否已配置。待安装新包后实机确认设置根菜单与配置表单。

### T-24-04 加回原先的 Bot 功能（注意：使用现有元素样式与界面 Schema）

- 现状：`apps/desktop/src/plugins/hermes-bots/` 完整存在，fork 单机器人规则仍在经典 `BotsPane`（`single-bot.ts::singleBotRoster`、`roster-pane.tsx`、`roster-pane-toolbar.tsx`、`bot-row.tsx`、`roster-pane-derivation.ts`）。
- 新默认 Shell 问题：上游 v1.1.0 `PORTAL_SHELL_RELEASE_ENABLED = true`（`apps/shared/src/portal-shell-flag.ts`），`$botsInAgentsPage` 为真时 `apps/desktop/src/app/contrib/bots-pane-shell.ts` 将 `$botsPaneHosted` 置 false 并剪掉经典 Bots pane；portal rail（`apps/desktop/src/app/chat/sidebar/simplified-global-nav.tsx`）没有 Bots 入口，Bots 被并入上游 Agents/Profiles 页面，原来的机器人板块（单 default 机器人、主会话入口）不可见。
- 已实现：新增 portal 插件页 `/bots` 与 rail 入口（仅 `$portalPreferred` 为真时注册），复用单机器人规则、`BotRow`、`EditProfileDialog`、SDK 导出的 `PageHeader`/`PageCard`；页面根节点 `data-page-surface` + `.page-stage[data-scrolls]`，不恢复 classic CSS 布局。
- 验证：`bots-page.test.tsx`、`plugin-panes.test.tsx`（10 通过）、portal nav 测试（61 通过合计含 Bots/Memory）；待安装新包后实机点击。

### T-24-05 加回记忆界面

- 现状：`apps/desktop/src/app/memory/*` 与 `MEMORY_ROUTE='/memory'` 在源码中完整存在，`apps/desktop/src/app/contrib/surfaces.tsx` 也已路由；但 portal rail 的 `movable` 列表没有 memory 项，只有经典 `SIDEBAR_NAV`（`apps/desktop/src/app/chat/sidebar/nav-items.tsx`）有。因此新默认 UI 无法从导航进入记忆页面。
- 已完成：portal rail `movable` 加回 `memory` 项（`book` 图标、`/memory`、`active: view === 'memory'`）；导航与记忆页面测试通过。
- 验证：`simplified-global-nav.test.tsx`、`apps/desktop/src/app/memory/index.test.tsx`（6 通过）、`tests/hermes_cli/test_memory_docs_router.py` 通过；待安装新包后实机验证读写。

## 验证命令参考

```bash
HERMES_PM_DOWNLOAD_MIRROR=https://gh-proxy.com/ source ./activate
scripts/run_tests.sh tests/tui_gateway/test_methods_sync_profile_guard.py
cd apps/desktop && ./node_modules/.bin/vitest run <相关测试文件> && ./node_modules/.bin/tsc --noEmit -p .
python scripts/check
```

## 未验证边界

- 新包已构建并校验内容，但尚未安装到 `/opt/kouri-harness`（需要 sudo 密码）；实机日志与界面交互仍待验证。
- 构建使用国内镜像：`npmmirror`（Electron/npm）与 `gh-proxy`（electron-builder 二进制/PM 下载）；`uv` 仍走 `https://pypi.org/simple`（TUNA 对 `defusedxml` 缺 upload time）。
- 插件市场目录源直连已 HTTP 200，待安装后实机确认 Capabilities → Plugins 加载。
- Bot/记忆界面在 portal Shell 下的最终交互与样式待安装后实机验收。