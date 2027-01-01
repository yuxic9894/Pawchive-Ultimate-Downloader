# Changelog

All notable changes will be documented here.

## License — 2026-12-27

- 许可变更：项目许可由 MIT 改为 GNU General Public License v3.0（GPL-3.0-only）；本项目所有版本（包括此前已发布的版本）均以 GPL-3.0 授权（仓库仅 yuxic9894 一位作者，无 tag / release，不重写 git 历史）。新增 `LICENSE`（GNU GPL v3.0 官方全文，逐字取自 gnu.org），脚本头部 `@license` 改为 `GPL-3.0-only`，`README.md` License 段改为 GPL-3.0 并指向 `LICENSE`。

## [0.3.16] - 2027-01-01

- 修复面板滚动穿透页面：为面板内滚动容器 `.nav`、`.main-scroll`（已有）、`.lb-canvas`、`.split-list`、`.split-detail`、`.log-list` 与移动端 `.main-scroll.is-split-view` 添加 `overscroll-behavior: contain`，滚动到边界时不再带动外层页面。
- 在 `.pud-wrap` 上挂载 `wheel`（`passive: false`）、`touchstart`（`passive: true`，记录起点）与 `touchmove`（`passive: false`）监听（不挂在 shadow root 上，兼容 Safari / WebKit）：从事件目标向上查找最近的可滚动元素（`overflow-y` 为 `auto` / `scroll` / `overlay` 且内容溢出），若该元素在当前滚动方向还能滚动则不拦截，否则 `preventDefault()`；非滚动区域、遮罩背景、灯箱、确认框与滚动到边界的情况都不会带动页面滚动；`deltaMode` 为行 / 页时只按方向判断；不可取消的事件不拦截；面板关闭后页面滚动不受影响。
- 更新 `docs/TESTING.md`（新增「面板滚动不穿透页面」检查项）。

## [0.3.15] - 2026-12-28

- 下载清单「复制选中链接 (n)」按钮文案改为「复制所选链接 (n)」（i18n `cartCopySelected` 中文改为 `复制所选链接 ({n})`，title 改为「复制所选条目的下载链接（每行一个）」；英文保持 `Copy selected links ({n})`）；功能不变。
- 更新 `docs/TESTING.md` 检查项文案。

## [0.3.14] - 2026-12-28

- 创作者视图 ↔ 帖子视图选中状态同步：新增 `exportPostSelection(post)`（文件按 name、fallback url；链接按 url）与 `applyPostSelection(post, sel)`（匹配项设为选中，其余设为未选中）；`openPostFromCreator` 把选中状态经 `opts.selection` 传给 `loadPost`，`loadPost` 在 API / DOM 归一化后应用（保持「打开原帖默认不选中」）。
- 返回同步：`goBackFromPost` 的创作者分支与 `handleRouteChange` 从帖子路由切到创作者路由（浏览器后退 / popstate）时，在清空 `state.post` 前把选中状态写回 `state.creator` 与 `state.creatorCache` 中对应帖子；缓存未命中走 `loadCreator` 时经 `opts.selection` 传入并在加载完成后应用。
- 浏览器前进 / 后退到帖子路由：`handleRouteChange` 帖子分支从 `state.creator` 或 `state.creatorCache` 找到对应帖子并应用其选中状态（缓存命中的帖子同样覆盖）。
- 下载清单工具栏新增「复制选中链接 (n)」按钮（`cart-copy-selected`）：复制选中条目的下载链接（文件用下载直链、链接用其 URL），每行一个、按选中顺序去重；成功提示「已复制 N 个链接」，失败提示错误，日志记录 `copy-url`；无选中时禁用。
- 新增 zh/en 文案 `cartCopySelected` / `cartCopySelectedTitle`；更新 `docs/TESTING.md`（选中状态同步、复制选中链接检查项）。
- 创作者分栏详情中的「打开原帖」按钮改名为「预览原帖」（新增 i18n `workPreviewPost`，en `Preview post`）；帖子视图顶部真正打开站点帖子页的「打开原帖」（`workOpenPost`）保持不变。

## [0.3.13] - 2026-12-27

- 修复分栏视图返回创作者后左侧列表未定位到选中作品：新增 `state.splitScrollToActive` 标志与 `scrollSplitListToActive()`，`renderView()` 渲染后若标志为 true 且分栏激活，找到 `.split-list` 中的 `.split-row.is-active` 行，仅调整 `.split-list.scrollTop`（居中；已完全可见时不滚动，不调用 `scrollIntoView`，不带动外层 `.main-scroll`），然后清除标志。
- 设置标志的时机：`restoreCreatorFromCache`（点「返回」/ 浏览器后退恢复创作者）、`loadCreator` 带 `splitKey` 完成、`creator-filter`、`work-filter`（帖子视图分类）。
- 创作者分栏切换分类：选中的作品在筛选后的可见列表中时列表滚动到该作品行；不在该分类中时详情仍保留、列表不滚动；普通点击选中行不跳动。
- 帖子视图分栏切换分类：不再清空 `state.splitKey`，选中的条目仍在可见列表中时详情保持该条目并滚动到该条目行；不在可见列表中时回退到筛选结果第一条。
- 更新 `docs/TESTING.md`（分栏返回滚动定位、切换分类滚动定位、帖子视图分栏切换分类检查项）。

## [0.3.12] - 2026-12-27

- 范围卡片移至创作者列表底部：顶部不再显示范围卡片，列表底部（搜索 / 工具栏 / 帖子列表之后）显示一张范围卡片，合并原来的范围文字、输入框、「加载」「加载更多」「加载全部」、进度 / 取消与错误行；范围文字简化为「第 51–100 帖 · 共 1046 帖」（去掉「站点第 N 页」）。
- 新增「从第 [A] 帖 到第 [B] 帖」范围加载：`loadCreatorRange(a, b)` / `loadCreatorRangeFromInputs()`，默认 A = `offset + 1`、B = min(总数, 已加载末尾 + 50)；1 ≤ A ≤ B ≤ 总数，A > B 自动交换，超出总数收敛到总数；按 50 帖一页对齐加载覆盖 A..B 的所有页（`floor((A-1)/50)` 到 `floor((B-1)/50)`），按 offset 升序合并去重并替换当前列表；加载后 `creator.offset = 页起始 offset`，范围文字显示实际页范围（如 A=60、B=150 → 第 51–150 帖）；`hasMore` 按已加载末尾与总数计算；若从第 1 帖开始且 B 不超过已加载末尾则不发请求并提示「已加载到第 N 帖」。
- 范围加载进度 / 取消 / 错误：加载中显示「已加载 X / Y 帖」（Y = B − 起始 offset）与「取消」，节流渲染；取消或出错且尚未收到任何响应时保留原列表；出错保留输入值可重试；完成后提示「已加载第 A'–B' 帖」。
- 全部加载完（`offset = 0` 且无更多页）时卡片右侧显示「已加载全部 N 帖」并隐藏输入框与按钮；空状态（`offset > 0` 且无帖子）同样显示底部范围卡片与「加载全部」；「加载更多」从已加载末尾继续 50 帖，「加载全部」仍从第 1 页加载所有页。
- 新增 i18n 文案（`workRangeFrom` / `workRangeTo` / `workRangeSuffix` / `workRangeLoad` / `workRangeLoadTitle` / `workRangeAlreadyLoaded` / `workLoadingRangeProgress` / `workLoadRangeDone` / `workLoadRangeCancelled` / `workAllLoaded`）与底部范围卡片样式；输入框支持回车触发加载。
- 更新 `docs/TESTING.md`（底部范围卡片、按范围加载、进度 / 取消 / 错误、空状态范围卡片检查项与已知限制）。

## [0.3.11] - 2026-12-27

- 清空 / 删除操作立即持久化：新增 `saveHistoryNow`，`saveQueueNow` / `saveHistoryNow` / `saveSettingsNow` / `saveCartNow` / `saveLogsNow` / `saveArtistsNow` 统一清除对应防抖计时器并立即写入；`clearHistory`、`removeHistory`、`addHistory`、`clearFinishedTasks`、`removeTask`、`onQueueChanged`（暂停 / 继续 / 取消 / 重试等）、入队 / 再次下载 / 临时链接刷新、清空下载清单与移除条目均改为立即保存，清空后立刻刷新或关闭页面不再恢复旧数据。
- 页面卸载兜底：新增 `flushPendingSaves()`，在 `pagehide`、`beforeunload` 与 `visibilitychange`（hidden）时把待保存的队列 / 历史 / 清单 / 设置 / 日志 / 创作者缓存立即 flush。
- 下载队列新增「清空队列」按钮（带确认框「清空下载队列？」）：中止所有进行中任务并移除全部任务，历史记录不受影响；保留「清除已完成」。
- 设置页并发数 / 下载方式切换改为立即保存。
- 更新 `docs/TESTING.md`（清空队列、清空立即持久化与页面卸载兜底检查项）。

## [0.3.10] - 2026-12-27

- 修复「加载全部」只从当前 offset 往后加载的问题：`loadAllCreatorPosts` 改为从 `?o=0` 开始按站点顺序（offset 升序）加载全部页并合并（含第 1 页、当前页与之后所有页），完成后 `creator.offset = 0`、范围文字显示「第 1–N 帖 · 共 N 帖（站点第 1 页）」，URL 保持用户当前站点页不变；取消保留已加载帖子，出错保留重试。
- 简化分页 UI：范围栏只保留范围文字与「加载全部」进度 / 取消 / 错误；移除范围栏的「上一页 / 下一页 / 回到第 1 页 / 加载更多（下一 50 帖）」按钮与空状态「回到第 1 页」按钮（空状态改为「加载全部」）；列表底部只保留「加载更多」与「加载全部」两个按钮（加载中底部同时显示进度与取消）。
- 「加载全部」按钮显示条件改为 `c.hasMore || (c.offset || 0) > 0`（最后一页 `offset > 0` 时也能加载前面的页）；进度文案改为「已加载 X / 共 N 帖」。
- 加载全部循环节流渲染（约 450ms 或每 3 页 `render()` 一次，结束再渲染一次），缩略图保持 `loading="lazy"`，创作者帖子仅保存在内存。
- 更新 `docs/TESTING.md`（分页同步、底部加载更多 / 加载全部、取消 / 重试检查项与已知限制）。

## [0.3.9] - 2026-12-27

- 支持 `preview_only` / `deferred` 临时链接文件：`normalizePost` 与 `normalizeCreatorPost` 改用 `buildFileEntry`，接受只有 `temp_url`（无 `server`）的文件（`url = temp_url`、`altUrl = ''`，保留 `path` / `server` / `tempUrl` / `tempExpires` / `previewOnly` / `deferred`）；`raw.file` 为 `{}` 时跳过；有 `path` 的图片用 `buildThumbUrl(path)` 生成缩略图，无 `path` 的 deferred 文件留空用图标占位；封面取第一个有缩略图的图片。
- 临时链接自动刷新：新增 `isTempUrl` / `refreshTempUrl` / `refreshTempTaskUrl` / `isTempExpiredError`；`runTask` 下载前若任务 URL 是临时链接（`t*.pawchive.pw` 或带 `e=`+`s=`）先请求 `/api/v1/{service}/user/{userId}/post/{postId}` 按文件名匹配最新 `temp_url`；下载返回 403/410 时刷新后重试一次（XHR 与 GM_download 路径均支持）；覆盖队列恢复的暂停任务、下载清单与历史记录再次下载。
- 文件行新增「临时链接」标记（`tempLinkBadgeHtml`，悬停提示「临时链接，过期前请下载」），覆盖帖子页列表 / 分栏行、分栏详情、创作者展开与分栏详情。
- 更新 `docs/TESTING.md`（临时链接文件显示、缩略图 / 占位、自动刷新检查项与已知限制）。

## [0.3.8] - 2026-12-27

- 创作者页分页同步站点 `?o=N`：`parseRoute` 读取地址栏 `o` 参数（默认 0）作为起始 offset，`loadCreator` 请求 `?o={offset}`；范围栏显示「第 51–100 帖 · 共 1046 帖（站点第 2 页）」（总数取页面 `Showing x - y of z`，无总数时显示已加载范围）。
- 范围栏操作：`上一页` / `下一页`（`pushState` 同步 `?o=`，浏览器前进 / 后退与站点自身分页变化都会同步面板）、`回到第 1 页`（清除 `o` 参数）、`加载更多（下一 50 帖）`（追加下一页）、`加载全部剩余（N 帖）`（每批 50 帖顺序加载剩余页、约 200ms 间隔、显示「正在加载 x / y…」进度并可取消；返回不足 50 帖即停止、自动去重；出错显示「加载全部中断…可重试」并保留重试按钮）。
- 范围缓存：`creatorCache` 按 `service:userId@offset` 缓存，切换范围或浏览器前进 / 后退时恢复对应范围已加载的帖子；`loadCreator` 重置筛选 / 搜索 / 分栏选中作品。
- 「下载全部帖子」仍只包含已加载帖子，确认框提示改为「已加载 N 帖 / 共 M 帖，可先加载全部。」；筛选 / 搜索作用于已加载帖子。
- 修复分栏选中作品丢失：`cacheCreator` 保存 `splitKey`，`openPostFromCreator` 的返回栈记录 `splitKey`，`restoreCreatorFromCache` 恢复选中作品（不在当前帖子列表中才回退第一条）；从帖子页「返回」、浏览器后退 / 前进、刷新创作者页后分栏仍选中之前的作品。
- 更新 `docs/TESTING.md`（分页同步、范围栏操作、加载更多 / 加载全部 / 取消 / 重试检查项与已知限制）。

## [0.3.7] - 2026-12-27

- 修复作品封面缩略图：新增 `postCoverThumb(post)`，按文件顺序查找第一个 `kind === 'image'` 且 `thumb` 非空的文件作为封面；列表视图帖子行、分栏列表行、分栏详情预览统一使用（视频 / 压缩包排在前面时不再因首文件缩略图 404 而空白）；无图片作品显示占位图标、不出现破图。
- 仅给图片文件生成缩略图：`normalizePost`（API 与 DOM 回退路径）与 `normalizeCreatorPost` 只对 `kind === 'image'` 设置 `thumb`，视频 / 压缩包 / 其它不再生成缩略图 URL，避免 404 请求与破图；帖子页、下载清单、历史记录中视频等条目显示类型图标占位（`fileRowLabelHtml` 占位图标补充图片类型）。
- 修复 `buildThumbUrl` 路径规则：首段长度 > 2 时去掉第一个字符（`/2f2/32/...` → `f2/32/...`），首段为 2 字符时原样保留（`/62/ff/...` → `62/ff/...`，原规则会变成 `2/ff/...` → 404）。
- 更新 `docs/TESTING.md`（文件行缩略图与占位、作品封面缩略图、下载清单缩略图占位检查项）。

## [0.3.6] - 2026-12-27

- 默认视图改为分栏：`DEFAULT_SETTINGS.viewMode = 'split'`；新增 `viewModeRev: 2` 版本标记，`loadPersisted` 发现旧设置缺少该标记时一次性将已保存的 `list` 默认值切到 `split` 并写回，之后用户手动切换「列表 / 分栏」会被保留。
- 切换分类不改变分栏选中作品：`creator-filter` 不再清空 `state.splitKey`；`creatorSplitHtml` 优先从 `state.creator.posts`（全部帖子）按 `splitKey` 查找当前作品，即使它不在当前筛选结果中也继续显示其详情，只有 `splitKey` 为空或对应帖子不存在时才回退到筛选结果第一个。
- 创作者作品详情按分类分组显示全部条目：`creatorPostContent` 返回全部 files + links，新增 `creatorFilteredContent` 供筛选感知选择使用（`postSelection`、`handlePostSelect`、`togglePostSelectAll`、`creatorSelectVisible`、`creatorInvertVisible` 仍只作用于当前筛选类型）；分栏详情与列表展开按 图片 / 视频 / 压缩包 / 链接 / 其它 分组（图标 + 分类名 + 数量 + 条目行，空组跳过），当前筛选分类排第一，其余按默认顺序；筛选只决定哪些作品有该分类。
- 更新 `docs/TESTING.md`（默认分栏、切换分类保留选中作品、分组显示与筛选感知选择检查项）。

## [0.3.5] - 2026-12-27

- 修复中文输入法 BUG：`cart-query` / `creator-query` / `post-query` 搜索框在 IME 组合期间不再触发 `renderView()` 重建输入框，拼音不会混入查询（如「银狼」不再变成「银狼langlanlalyinyingyinyiy」）。
- 新增 shadow root 级 `compositionstart` / `compositionend` 监听：组合期间忽略 `input` 事件（同时检查 `e.isComposing`），不更新 state、不重建输入框；`compositionend` 后通过 `setTimeout(0)` 读取输入框当前值统一应用查询并 `renderView()`，恢复焦点与光标位置（兼容 Safari 下 `compositionend` 与 `input` 的先后顺序）。
- 普通输入改为 120ms 防抖：输入时先更新 state，防抖结束后再 `renderView()` 并恢复焦点/光标；清空按钮、匹配计数与筛选逻辑保持正常。
- 更新 `docs/TESTING.md`（三个搜索框的中文输入法检查项）。

## [0.3.4] - 2026-12-27

- 自定义模板默认值改为 `[{artist}] {title} [{user_id}_{post_id}]`：`DEFAULT_SETTINGS.template`、设置页「自定义模板」输入框默认值、实时预览与「恢复默认」统一使用该模板；默认模式（保持原始文件名）行为不变。
- 旧设置迁移：`DEFAULT_SETTINGS` 新增 `templateRev: 2`；`loadPersisted` 发现已保存设置缺少 `templateRev: 2` 时忽略旧模板、采用新默认 `[{artist}] {title} [{user_id}_{post_id}]` 并写回 `templateRev: 2`，之后的自定义模板保留。
- 设置页自定义模板说明补充默认模板文案（中英文同步）；更新 `docs/TESTING.md` 与 `README.md`。
- 下载清单显示当前保存文件名：新增 `cartSavedName`（复用 `formatFilename`），行视图与卡片视图主文件名显示按当前设置计算的保存文件名，与原名不同时显示「原名：xxx」并悬停提示原名；链接条目保持原名；预览 / 灯箱保留原名。
- 下载队列文件名刷新：新增 `refreshPendingFilenames`，模板模式切换、模板提交、模板输入（防抖）与恢复默认时刷新 `queued` / `paused` 任务的 `filename`（`uniqueFilename(formatFilename(task), task.id)`），已下载 / 下载中 / 失败任务保持原文件名；`loadPersisted` 重新加载时也只重算 `paused`（含恢复的排队/下载中）任务的文件名，已下载 / 失败 / 已取消任务保留原 `filename`；从下载清单加入队列时 `makeTask` 与清单显示一致。

## [0.3.3] - 2026-12-27

- 帖子页默认不选中：打开帖子页（含从创作者页进入）后文件与链接均未勾选，由用户自行勾选后再加入下载清单或下载。
- 「历史」改名「历史记录」：左侧导航、页面标题、清空按钮、确认框、空状态、计数与设置页文案统一改为「历史记录」（英文 History / Download History）。
- 历史记录缩略图：每条记录左侧显示 40×40 圆角缩略图（`object-fit: cover`），任务与历史记录保存 `thumb`，从下载清单、历史记录「再次下载」、灯箱下载产生的记录同样带缩略图；旧记录、无封面或加载失败时回退为按类型的图标占位，不出现破图。
- 更新 `docs/TESTING.md` 测试清单（默认不选中、历史记录改名、历史记录缩略图与回退）。

## [0.3.2] - 2026-12-27

- 分栏视图：`.view--split` 精确适配外层高度（`box-sizing: border-box` + 分栏时 `.main-scroll` 不滚动），只让 `.split-list` / `.split-detail` 内部滚动，选中帖子不再把头部卡片与搜索框顶出视野。
- 分栏视图：`renderView` 保存/恢复 `.split-list` 与 `.split-detail` 的 `scrollTop`，选中帖子或勾选条目后左列不再跳回顶部；切换选中帖子时详情回到顶部。
- 分栏视图长标题：`.split-row-name` 改为 `display: block` 并确保 `.split-row-copy` / `.split-row` `min-width: 0`，列表行省略号截断；`.split-detail-title`、`.post-card-title`、`.post-title`、`.work-title` 均不溢出盒子。
- 当前作品工具栏「移除所选」改为「取消所选 (n)」（英文 Deselect (n)）：只取消当前作品中已选中的文件与链接，不再改动下载清单；无选中时禁用；下载清单自己的「移除所选」保留。

## [0.3.1] - 2026-12-27

- 筛选感知选择：创作者视图筛选生效时，帖子复选框 / 全选 / 反选只作用于当前筛选类型，帖子选中状态按筛选后的条目计算。
- 创作者视图链接可选中：展开列表与分栏详情中的链接行增加复选框，可加入下载清单或随「下载所选」复制链接。
- 下载清单按作品分组：组头显示创作者 + 帖子标题/ID + 条目数，支持组内全选、下载本组、移除本组、折叠/展开；新增作品筛选（全部作品 / 指定作品），与类型筛选、布尔搜索组合生效。
- 修复：创作者页名称/头像/总数未从页面 DOM 读取（路由 key 不匹配）；下载清单搜索支持 `#帖子ID`；从下载清单跳转来源帖子后返回按钮正确显示「返回下载清单」；进度日志节流避免冲掉启动/接口日志；日志列表显示全部条目。
- 移除首页，导航改为 当前作品 / 下载清单 / 下载队列 / 历史 / 设置；新增「移除所选」、帖子标题筛选、分栏视图独立滚动与标题截断。
- 新增 `docs/TESTING.md`（Safari + Tampermonkey 安装、测试清单、日志导出、已知限制）。

## [0.3.0] - 2026-12-27

- 持久化下载清单（购物车）、列表/分栏视图、布尔关键词搜索、文件名模板、下载日志。

## [0.2.0] - 2026-12-27

- 下载队列、历史记录、创作者视图、诊断日志。

## [0.1.0] - 2026-12-27

- 项目初始化与 MVP 脚本。
