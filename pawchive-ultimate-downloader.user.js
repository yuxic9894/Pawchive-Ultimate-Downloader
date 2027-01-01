// ==UserScript==
// @name         Pawchive Ultimate Downloader
// @name:zh-CN   Pawchive Ultimate Downloader
// @namespace    https://github.com/yuxic9894/Pawchive-Ultimate-Downloader
// @homepageURL  https://github.com/yuxic9894/Pawchive-Ultimate-Downloader
// @supportURL   https://github.com/yuxic9894/Pawchive-Ultimate-Downloader/issues
// @version      0.3.16
// @icon         https://pawchive.pw/static/favicon.png
// @updateURL    https://raw.githubusercontent.com/yuxic9894/Pawchive-Ultimate-Downloader/main/pawchive-ultimate-downloader.user.js
// @downloadURL  https://raw.githubusercontent.com/yuxic9894/Pawchive-Ultimate-Downloader/main/pawchive-ultimate-downloader.user.js
// @description         A Pawchive download workbench for Safari + Tampermonkey: post/creator detection, persistent Download List, list/split views, filename templates, concurrent queue, history and diagnostics log.
// @description:zh-CN   面向 Safari + Tampermonkey 的 Pawchive 下载工作台：帖子/创作者识别、下载清单、列表/分栏视图、文件名模板、并发下载队列、历史记录与诊断日志。
// @description:en      A Pawchive download workbench for Safari + Tampermonkey: post/creator detection, persistent Download List, list/split views, filename templates, concurrent queue, history and diagnostics log.
// @compatible   safari
// @author       yuxic9894
// @match        https://pawchive.pw/*
// @match        https://pawchive.st/*
// @run-at       document-idle
// @grant        GM_info
// @grant        GM_download
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      pawchive.pw
// @connect      *.pawchive.pw
// @connect      img.pawchive.pw
// @connect      pawchive.st
// @connect      *.pawchive.st
// @noframes
// @license      GPL-3.0-only
// ==/UserScript==

(() => {
  'use strict';

  const VERSION = '0.3.16';
  const HOST_ID = 'pawchive-ultimate-downloader-root';
  const LOG_PREFIX = '[Pawchive Ultimate Downloader]';
  const KEYS = {
    settings: 'pud:settings:v1',
    queue: 'pud:queue:v1',
    history: 'pud:history:v1',
    logs: 'pud:logs:v1',
    artists: 'pud:artists:v1',
    cart: 'pud:cart:v1',
  };
  const DEFAULT_SETTINGS = {
    template: '[{artist}] {title} [{user_id}_{post_id}]',
    templateRev: 2,
    templateMode: 'default',
    concurrency: 2,
    lang: 'zh-CN',
    theme: 'auto',
    downloadMode: 'auto',
    viewMode: 'split',
    viewModeRev: 2,
  };
  const TEMPLATE_TOKENS = ['{artist}', '{user_id}', '{service}', '{post_id}', '{title}', '{page}', '{name}', '{ext}', '{date}'];
  const TEMPLATE_VARS = [
    { token: '{artist}', meaningKey: 'tplArtistMeaning', sourceKey: 'tplArtistSource' },
    { token: '{user_id}', meaningKey: 'tplUserIdMeaning', sourceKey: 'tplUserIdSource' },
    { token: '{service}', meaningKey: 'tplServiceMeaning', sourceKey: 'tplServiceSource' },
    { token: '{post_id}', meaningKey: 'tplPostIdMeaning', sourceKey: 'tplPostIdSource' },
    { token: '{title}', meaningKey: 'tplTitleMeaning', sourceKey: 'tplTitleSource' },
    { token: '{page}', meaningKey: 'tplPageMeaning', sourceKey: 'tplPageSource' },
    { token: '{name}', meaningKey: 'tplNameMeaning', sourceKey: 'tplNameSource' },
    { token: '{ext}', meaningKey: 'tplExtMeaning', sourceKey: 'tplExtSource' },
    { token: '{date}', meaningKey: 'tplDateMeaning', sourceKey: 'tplDateSource' },
  ];
  const CREATOR_PAGE_SIZE = 50;
  const MAX_HISTORY = 500;
  const MAX_LOGS = 800;
  const MAX_CACHE = 24;
  const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'heic', 'heif', 'svg', 'jfif'];
  const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi', 'ts'];
  const ARCHIVE_EXTS = ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'tgz', 'zst', 'lz4', 'iso'];
  const LINK_PROVIDERS = [
    { id: 'mega', label: 'Mega', re: /(^|\.)mega\.(nz|co\.nz)$/i },
    { id: 'gdrive', label: 'Google Drive', re: /(^|\.)(drive|docs)\.google\.com$/i },
    { id: 'dropbox', label: 'Dropbox', re: /(^|\.)dropbox(usercontent)?\.com$/i },
    { id: 'pixeldrain', label: 'Pixeldrain', re: /(^|\.)pixeldrain\.com$/i },
    { id: 'mediafire', label: 'MediaFire', re: /(^|\.)mediafire\.com$/i },
  ];

  // ---------------------------------------------------------------------------
  // i18n
  // ---------------------------------------------------------------------------

  const I18N = {
    'zh-CN': {
      appName: 'Pawchive 下载器',
      appFullName: 'Pawchive Ultimate Downloader',
      navWork: '当前作品',
      navManager: '下载清单',
      navQueue: '下载队列',
      navHistory: '历史记录',
      navSettings: '设置',
      navLabel: '工作台导航',
      close: '关闭',
      cancel: '取消',
      confirm: '确认',
      retry: '重试',
      refresh: '刷新',
      loading: '加载中…',
      open: '打开',
      remove: '移除',
      clear: '清空',
      untitled: '无标题',
      unknownArtist: '未知创作者',
      creatorLabel: '创作者',
      launcherSelected: '已选 {n}',
      launcherQueue: '队列 {n}',
      launcherActive: '下载中 {n}',
      launcherTitle: '打开 Pawchive 下载器',
      menuOpen: '打开 Pawchive 下载器',
      menuQueue: '查看下载队列',
      workEmptyTitle: '在 pawchive.pw 打开帖子或创作者页面',
      workEmptyDesc: '脚本会自动识别当前帖子或创作者页面。请直接浏览 pawchive.pw，打开任意帖子或创作者页面后回到这里。',
      workEmptyRefresh: '重新识别当前页面',
      workTitle: '当前作品',
      workSubtitlePost: '帖子 · {service} / {uid}',
      workSubtitleCreator: '创作者 · {service} / {uid}',
      workSubtitleNone: '未识别到帖子或创作者页面',
      workLoadingPost: '正在读取帖子信息…',
      workLoadingCreator: '正在读取创作者帖子列表…',
      workLoadError: '读取失败',
      workLoadErrorHint: '请检查网络连接或稍后重试。',
      workOpenPost: '打开原帖',
      workPreviewPost: '预览原帖',
      workOpenCreator: '打开创作者主页',
      workPublished: '发布于 {time}',
      workPostId: '帖子 #{id}',
      workFilesCount: '{n} 个文件',
      workNoFiles: '该帖子没有可下载的文件',
      workNoFilesDesc: '帖子可能只有文字内容，或文件尚未同步。',
      workNoContent: '（无正文）',
      workExpand: '展开',
      workCollapse: '收起',
      workPrevPost: '上一帖',
      workNextPost: '下一帖',
      backToCreator: '返回创作者',
      backToCreatorNamed: '返回 {name}',
      backToView: '返回{view}',
      backToPost: '返回上一帖',
      viewQueue: '下载队列',
      viewHistory: '历史记录',
      viewManager: '下载清单',
      viewWork: '当前作品',
      filterAll: '全部',
      filterImage: '图片',
      filterVideo: '视频',
      filterArchive: '压缩包',
      filterLink: '链接',
      filterOther: '其它',
      selectAll: '全选',
      invertSelection: '反选',
      clearSelection: '取消选择',
      selectedCount: '已选 {n}',
      downloadSelected: '下载所选 ({n})',
      downloadSelectedShort: '下载所选',
      noSelection: '请先勾选要下载的文件',
      queuedToast: '已加入队列：{n} 个文件',
      filterEmpty: '当前筛选下没有条目',
      filterEmptyDesc: '切换到「全部」查看所有条目。',
      workSearchPostsPlaceholder: '筛选帖子标题…',
      workSearchFilesPlaceholder: '筛选文件名…',
      workSearchClear: '清空筛选',
      workSearchMatchPosts: '匹配 {shown} / {total} 篇',
      workSearchMatchFiles: '匹配 {shown} / {total} 项',
      workSearchEmptyTitle: '没有匹配的帖子',
      workSearchEmptyDesc: '调整关键词或类型筛选，或清空筛选。',
      workSearchEmptyFilesTitle: '没有匹配的文件',
      workDomFallback: '接口读取失败，已使用页面数据。',
      workCreatorPosts: '帖子列表',
      workCreatorTotal: '共 {n} 个帖子',
      workCreatorLoaded: '已加载 {n} 个',
      workLoadMore: '加载更多',
      workLoadingMore: '正在加载…',
      workNoMore: '已加载全部帖子',
      workRangeInfo: '第 {start}–{end} 帖 · 共 {total} 帖',
      workRangeInfoNoTotal: '第 {start}–{end} 帖',
      workRangeInfoEmpty: '第 {start} 帖起 · 共 {total} 帖',
      workRangeInfoEmptyNoTotal: '第 {start} 帖起',
      workRangeFrom: '从第',
      workRangeTo: '帖 到第',
      workRangeSuffix: '帖',
      workRangeLoad: '加载',
      workRangeLoadTitle: '加载所选范围内的帖子',
      workRangeAlreadyLoaded: '已加载到第 {n} 帖',
      workLoadingRangeProgress: '已加载 {loaded} / {total} 帖',
      workLoadRangeDone: '已加载第 {start}–{end} 帖',
      workLoadRangeCancelled: '已取消范围加载（本次新增 {n} 帖）',
      workAllLoaded: '已加载全部 {n} 帖',
      workLoadAll: '加载全部',
      workLoadAllTitle: '从第 1 帖开始加载全部帖子',
      workLoadAllCancel: '取消',
      workLoadingAllProgress: '已加载 {loaded} / 共 {total} 帖',
      workLoadingAllProgressNoTotal: '已加载 {loaded} 帖…',
      workLoadAllError: '加载全部中断：{msg}，可重试。',
      workLoadAllCancelled: '已取消加载全部（本次新增 {n} 帖）',
      workLoadAllDone: '已加载全部剩余帖子（新增 {n} 帖）',
      tempLinkBadge: '临时链接',
      tempLinkHint: '临时链接，过期前请下载',
      workDownloadPost: '下载本帖',
      workDownloadAllPosts: '下载全部帖子',
      workExpandPost: '展开文件',
      workCollapsePost: '收起文件',
      workPostFiles: '{n} 个文件',
      workPostNoFiles: '没有文件',
      workPostTextOnly: '纯文字帖子',
      confirmDownloadAllTitle: '下载全部已加载帖子？',
      confirmDownloadAllBody: '将把已加载的 {posts} 个帖子中的 {files} 个文件加入下载队列。',
      confirmDownloadAllMore: '已加载 {loaded} 帖 / 共 {total} 帖，可先加载全部。',
      confirmDownloadAllOk: '全部加入队列',
      creatorEmpty: '没有读取到帖子',
      creatorEmptyDesc: '该创作者可能没有公开帖子，或接口暂时不可用。',
      creatorSelectPost: '选择本帖全部文件',
      creatorFilesLoading: '正在读取文件…',
      viewModeLabel: '视图切换',
      viewList: '列表',
      viewSplit: '分栏',
      splitSelectHint: '点击左侧条目查看详情',
      splitNoSelection: '未选择条目',
      splitSelectPostHint: '点击左侧帖子查看详情与文件',
      managerTitle: '下载清单',
      managerSubtitle: '从任意作品加入的条目会保存在这里，切换作品或刷新页面都不会丢失',
      managerEmpty: '下载清单为空',
      managerEmptyDesc: '在「当前作品」勾选文件、链接或帖子，然后点击「加入下载清单」，条目会保存在这里。',
      managerCount: '共 {total} 项 · 匹配 {shown} 项 · 已选 {selected}',
      managerDownloaded: '已下载',
      managerInQueue: '队列中',
      sectionArchives: '压缩包与其它文件',
      sectionLinks: '链接',
      itemDownload: '下载',
      itemCopyLink: '复制链接',
      itemOpen: '打开',
      itemOriginalName: '原名：{name}',
      itemPreview: '预览',
      itemDownloadFile: '下载此文件',
      itemOpenOriginal: '打开原文件',
      itemSourcePost: '帖子 #{id}',
      itemSourceContent: '正文',
      itemSourceEmbed: 'embed',
      linkCopied: '链接已复制',
      linkCopyFailed: '复制失败，请手动复制',
      postMetaType: '类型',
      postMetaSize: '大小',
      postMetaSource: '来源',
      postMetaPage: '页码',
      postMetaStatus: '状态',
      postMetaUrl: '链接地址',
      postMetaProvider: '网盘',
      lbKicker: '预览',
      lbPrev: '上一张',
      lbNext: '下一张',
      lbZoomIn: '放大到原始尺寸',
      lbZoomOut: '适应窗口',
      lbSelect: '选择此文件',
      lbSelected: '已选择',
      lbDownload: '下载当前',
      lbOpenOriginal: '打开原文件',
      lbOtherFile: '此文件类型不支持内嵌预览',
      lbNoPreview: '无法加载预览',
      lbVideoTag: '视频',
      queueTitle: '下载队列',
      queueSubtitle: '并发 {n} · 下载方式：{mode}',
      queueEmpty: '队列为空',
      queueEmptyDesc: '在当前作品中勾选文件并点击「下载所选」，任务会出现在这里。',
      queuePauseAll: '全部暂停',
      queueResumeAll: '全部继续',
      queueClearDone: '清除已完成',
      queueClearAll: '清空队列',
      queueClearAllConfirmTitle: '清空下载队列？',
      queueClearAllConfirmBody: '将中止并移除全部 {n} 个任务，历史记录不受影响。',
      queueCleared: '下载队列已清空',
      queueClearDoneConfirmTitle: '清除已完成任务？',
      queueClearDoneConfirmBody: '将从队列中移除 {n} 个已完成或已取消的任务，历史记录不受影响。',
      queueSummary: '下载中 {active} · 排队 {queued} · 已完成 {done} · 失败 {failed} · 已暂停 {paused}',
      queuePausedBanner: '队列已全部暂停，点击「全部继续」恢复下载。',
      queueRestoredBanner: '有 {n} 个已暂停的任务（来自上次会话），点击「全部继续」恢复下载。',
      queueViewLog: '查看日志',
      statusQueued: '排队中',
      statusDownloading: '下载中',
      statusDone: '已完成',
      statusError: '失败',
      statusPaused: '已暂停',
      statusCanceled: '已取消',
      taskPause: '暂停',
      taskResume: '继续',
      taskCancel: '取消',
      taskRetry: '重试',
      taskRemove: '移除',
      taskPostLink: '帖子 #{id}',
      taskUnknownSize: '大小未知',
      taskModeGm: 'GM_download',
      taskModeXhr: '浏览器保存',
      taskQueuedHint: '等待空闲下载槽位',
      taskDoneHint: '已保存到下载文件夹',
      taskPausedHint: '点击继续重新开始下载',
      taskErrorHint: '失败原因：{reason}',
      taskDownloadingUnknown: '下载中…',
      concurrencyLabel: '并发数',
      concurrencyOption: '{n} 个',
      historyTitle: '历史记录',
      historySubtitle: '下载完成与失败的记录',
      historyEmpty: '还没有历史记录',
      historyEmptyDesc: '下载完成或失败后，历史记录会保存在这里，可随时再次下载。',
      historyCount: '共 {n} 条历史记录',
      historyClear: '清空历史记录',
      historyClearConfirmTitle: '清空全部历史记录？',
      historyClearConfirmBody: '将删除 {n} 条历史记录，不会删除已下载到本地的文件。',
      historyRedownload: '再次下载',
      historyRemove: '删除记录',
      historyTime: '时间',
      historyFile: '文件',
      historySize: '大小',
      historySource: '来源',
      historyStatus: '状态',
      historyActions: '操作',
      historyRedownloadToast: '已重新加入队列：{name}',
      historyCleared: '历史记录已清空',
      settingsTitle: '设置',
      settingsSubtitle: '修改后立即生效并自动保存',
      settingsDownloadSection: '下载',
      settingsTemplateLabel: '文件名模板',
      settingsTemplateHelper: '可用变量如下，文件扩展名会自动补全。',
      settingsTemplatePreview: '预览：{name}',
      settingsTemplateReset: '恢复默认',
      settingsConcurrencyLabel: '并发下载数',
      settingsConcurrencyHelper: '同时下载的文件数量（1–4）。Safari 建议 2。',
      settingsModeLabel: '下载方式',
      settingsModeAuto: '自动（优先浏览器保存，进度更准）',
      settingsModeGm: '仅 GM_download（系统下载）',
      settingsModeXhr: 'GM_xmlhttpRequest + 浏览器保存',
      settingsModeHelper: '自动模式优先用 GM_xmlhttpRequest 读取文件并通过浏览器保存（可显示准确进度与大小），失败时回退到 GM_download。',
      settingsAppearanceSection: '外观与语言',
      settingsLangLabel: '界面语言',
      settingsLangZh: '简体中文',
      settingsLangEn: 'English',
      settingsThemeLabel: '主题',
      settingsThemeAuto: '跟随系统',
      settingsThemeLight: '浅色',
      settingsThemeDark: '深色',
      settingsDataSection: '数据',
      settingsClearHistoryLabel: '清空下载历史记录',
      settingsClearHistoryHelper: '当前共 {n} 条历史记录。',
      settingsClearQueueLabel: '清除已完成任务',
      settingsClearQueueHelper: '从队列中移除已完成、已取消的任务。',
      settingsStorageLabel: '存储方式',
      settingsStorageGm: 'Tampermonkey 存储（GM_getValue / GM_setValue）',
      settingsStorageLocal: '浏览器本地存储（localStorage 回退）',
      settingsLogSection: '下载日志',
      settingsLogHelper: '记录脚本启动、接口请求、下载进度与错误。反馈问题时请复制或导出日志发给开发者。',
      logCount: '{n} 条',
      logCopy: '复制日志',
      logExport: '导出日志',
      logClear: '清空日志',
      logCopied: '日志已复制到剪贴板',
      logCopyFailed: '复制失败，请尝试导出日志',
      logExported: '日志已导出：{name}',
      logExportFailed: '导出失败：{reason}',
      logClearConfirmTitle: '清空全部日志？',
      logClearConfirmBody: '将删除 {n} 条诊断日志。',
      logCleared: '日志已清空',
      logEmpty: '暂无日志。',
      settingsAboutSection: '关于',
      settingsAboutVersion: '版本 {v} · 测试版',
      settingsAboutDesc: '面向 Safari + Tampermonkey 的 Pawchive 下载工作台。',
      settingsAboutNote: '下载行为取决于 Tampermonkey 的 GM_download / GM_xmlhttpRequest 实现；若保存失败，脚本会自动回退到另一种方式。',
      settingsLangChanged: '界面语言已切换',
      settingsTemplateInvalid: '模板不能为空，已恢复默认。',
      errNetwork: '网络请求失败，请检查网络连接。',
      errHttp: '接口返回 HTTP {status}',
      errTimeout: '请求超时',
      errEmpty: '服务器返回了空文件',
      errUnknown: '未知错误',
      errNoXhr: 'GM_xmlhttpRequest 不可用，请检查 Tampermonkey 权限。',
      errNoGm: 'GM_download 不可用',
      errAborted: '已取消',
      errGmFailed: 'GM_download 失败：{reason}',
      errSaveBlob: '浏览器保存失败：{reason}',
      errNotFound: '文件不存在（HTTP 404）',
      errParse: '返回数据格式异常',
      fileKindImage: '图片',
      fileKindVideo: '视频',
      fileKindArchive: '压缩包',
      fileKindLink: '链接',
      fileKindOther: '文件',
      settingsSaved: '设置已保存',
      cartAdd: '加入下载清单 ({n})',
      cartAdded: '已加入下载清单：{n} 项',
      cartAddedDup: '已在下载清单中：{n} 项',
      cartAddedPartial: '已加入下载清单：新增 {added} 项，{dup} 项已存在',
      cartNoSelection: '请先选择要加入下载清单的条目',
      cartRemoveSelected: '移除所选 ({n})',
      workDeselect: '取消所选 ({n})',
      workDeselectTitle: '取消当前作品中所有已选条目',
      workDeselected: '已取消所选 {n} 项',
      cartUndo: '撤销',
      cartRestored: '已恢复 {n} 项',
      cartClear: '清空下载清单',
      cartClearConfirmTitle: '清空下载清单？',
      cartClearConfirmBody: '将移除下载清单中的 {n} 个条目，不会删除已下载到本地的文件。',
      cartCleared: '下载清单已清空',
      cartRemoved: '已移除 {n} 项',
      cartRemove: '移除',
      cartDownloadSelected: '下载所选 ({n})',
      cartDownloadAll: '下载全部 ({n})',
      cartDownloadAllTitle: '下载当前筛选下的全部条目',
      cartLinksCopied: '已复制 {n} 个链接',
      cartLinksCopyFailed: '复制链接失败，请手动复制',
      cartCopySelected: '复制所选链接 ({n})',
      cartCopySelectedTitle: '复制所选条目的下载链接（每行一个）',
      cartSearchPlaceholder: '搜索：关键词 与/或/非，例如 mega 与 (视频 或 压缩包) 非 草稿',
      cartSearchClear: '清空搜索',
      cartSearchHint: '支持布尔逻辑：与 / 或 / 非（AND / OR / NOT、&& / || / !）和括号；匹配文件名、帖子标题、链接 URL、类型、来源帖子 ID 等。',
      cartSearchError: '搜索语法有误：{detail}（已暂时忽略关键词）',
      cartSearchEmpty: '没有匹配的条目',
      cartSearchEmptyDesc: '调整关键词或类型筛选，或清空搜索。',
      cartSource: '来源',
      cartOpenPost: '打开来源帖子',
      cartWorkFilterLabel: '作品筛选',
      cartWorkAll: '全部作品 ({n})',
      cartWorkCount: '{n} 个作品',
      cartUnknownWork: '未知作品',
      cartGroupCount: '{n} 项',
      cartGroupSelect: '选择本组条目',
      cartGroupDownload: '下载本组 ({n})',
      cartGroupRemove: '移除本组 ({n})',
      cartGroupCollapse: '折叠本组',
      cartGroupExpand: '展开本组',
      cartResetWorkFilter: '查看全部作品',
      cartPreview: '预览',
      cartLinkBadge: '帖',
      linkSelect: '选择此链接',
      linkUnselect: '取消选择',
      cartEmptyAction: '去当前作品挑选',
      workPostFilesLinks: '{files} 个文件 · {links} 个链接',
      workPostLinks: '{n} 个链接',
      workPostNoLinks: '没有链接',
      settingsTemplateModeLabel: '文件名模式',
      settingsTemplateModeDefault: '默认（保持原始文件名）',
      settingsTemplateModeCustom: '自定义模板',
      settingsTemplateModeHelper: '默认模式不修改原始文件名，仅清理非法字符并处理重名；自定义模式按模板重命名。',
      settingsTemplateDefaultHelper: '保持原始文件名，仅清理非法字符并处理重名（重复时自动追加 (2)、(3)…）。',
      settingsTemplateCustomHelper: '可用变量如下，文件扩展名会自动补全。默认模板：[{artist}] {title} [{user_id}_{post_id}]。',
      settingsTemplateVarsTitle: '可用变量',
      settingsTemplateColVar: '变量',
      settingsTemplateColMeaning: '含义',
      settingsTemplateColSource: '来源',
      tplArtistMeaning: '创作者名',
      tplArtistSource: '帖子页创作者信息 / 创作者 API',
      tplUserIdMeaning: '创作者 ID',
      tplUserIdSource: 'URL / API user',
      tplServiceMeaning: '服务名（如 patreon、fanbox、subscribestar）',
      tplServiceSource: 'URL / API service',
      tplPostIdMeaning: '帖子 ID',
      tplPostIdSource: 'URL / API id',
      tplTitleMeaning: '帖子标题',
      tplTitleSource: 'API title',
      tplPageMeaning: '文件序号（当前帖子内第几个文件，从 1 开始）',
      tplPageSource: '文件列表顺序',
      tplNameMeaning: '原始文件名',
      tplNameSource: 'API file.name / attachments[].name',
      tplExtMeaning: '扩展名（不含点，如 jpg）',
      tplExtSource: '原始文件名',
      tplDateMeaning: '发布日期（YYYY-MM-DD）',
      tplDateSource: 'API published',
      confirmOk: '确认',
      confirmCancel: '取消',
    },
    en: {
      appName: 'Pawchive Downloader',
      appFullName: 'Pawchive Ultimate Downloader',
      navWork: 'Current',
      navManager: 'Download List',
      navQueue: 'Queue',
      navHistory: 'History',
      navSettings: 'Settings',
      navLabel: 'Workbench navigation',
      close: 'Close',
      cancel: 'Cancel',
      confirm: 'Confirm',
      retry: 'Retry',
      refresh: 'Refresh',
      loading: 'Loading…',
      open: 'Open',
      remove: 'Remove',
      clear: 'Clear',
      untitled: 'Untitled',
      unknownArtist: 'Unknown creator',
      creatorLabel: 'Creator',
      launcherSelected: '{n} selected',
      launcherQueue: 'Queue {n}',
      launcherActive: '{n} downloading',
      launcherTitle: 'Open Pawchive Downloader',
      menuOpen: 'Open Pawchive Downloader',
      menuQueue: 'Open download queue',
      workEmptyTitle: 'Open a post or creator page on pawchive.pw',
      workEmptyDesc: 'The script detects the current post or creator page automatically. Browse pawchive.pw, open any post or creator page, then come back here.',
      workEmptyRefresh: 'Detect current page',
      workTitle: 'Current Work',
      workSubtitlePost: 'Post · {service} / {uid}',
      workSubtitleCreator: 'Creator · {service} / {uid}',
      workSubtitleNone: 'No post or creator detected',
      workLoadingPost: 'Loading post…',
      workLoadingCreator: 'Loading creator posts…',
      workLoadError: 'Failed to load',
      workLoadErrorHint: 'Check your connection and try again.',
      workOpenPost: 'Open post',
      workPreviewPost: 'Preview post',
      workOpenCreator: 'Open creator page',
      workPublished: 'Published {time}',
      workPostId: 'Post #{id}',
      workFilesCount: '{n} files',
      workNoFiles: 'This post has no downloadable files',
      workNoFilesDesc: 'The post may contain text only, or files are not synced yet.',
      workNoContent: '(No text)',
      workExpand: 'More',
      workCollapse: 'Less',
      workPrevPost: 'Previous',
      workNextPost: 'Next',
      backToCreator: 'Back to creator',
      backToCreatorNamed: 'Back to {name}',
      backToView: 'Back to {view}',
      backToPost: 'Back to previous post',
      viewQueue: 'Queue',
      viewHistory: 'History',
      viewManager: 'Download List',
      viewWork: 'Current',
      filterAll: 'All',
      filterImage: 'Images',
      filterVideo: 'Videos',
      filterArchive: 'Archives',
      filterLink: 'Links',
      filterOther: 'Other',
      selectAll: 'Select all',
      invertSelection: 'Invert',
      clearSelection: 'Clear',
      selectedCount: '{n} selected',
      downloadSelected: 'Download selected ({n})',
      downloadSelectedShort: 'Download selected',
      noSelection: 'Select files to download first',
      queuedToast: 'Added {n} file(s) to queue',
      filterEmpty: 'No items in this filter',
      filterEmptyDesc: 'Switch to All to see every item.',
      workSearchPostsPlaceholder: 'Filter post titles…',
      workSearchFilesPlaceholder: 'Filter file names…',
      workSearchClear: 'Clear filter',
      workSearchMatchPosts: '{shown} of {total} posts matched',
      workSearchMatchFiles: '{shown} of {total} items matched',
      workSearchEmptyTitle: 'No matching posts',
      workSearchEmptyDesc: 'Adjust the keyword or type filter, or clear the filter.',
      workSearchEmptyFilesTitle: 'No matching files',
      workDomFallback: 'API failed; using page data instead.',
      workCreatorPosts: 'Posts',
      workCreatorTotal: '{n} posts',
      workCreatorLoaded: '{n} loaded',
      workLoadMore: 'Load more',
      workLoadingMore: 'Loading…',
      workNoMore: 'All posts loaded',
      workRangeInfo: 'Posts {start}–{end} of {total}',
      workRangeInfoNoTotal: 'Posts {start}–{end}',
      workRangeInfoEmpty: 'From post {start} of {total}',
      workRangeInfoEmptyNoTotal: 'From post {start}',
      workRangeFrom: 'From post',
      workRangeTo: 'to post',
      workRangeSuffix: '',
      workRangeLoad: 'Load',
      workRangeLoadTitle: 'Load posts in the chosen range',
      workRangeAlreadyLoaded: 'Already loaded through post {n}',
      workLoadingRangeProgress: 'Loaded {loaded} / {total} posts',
      workLoadRangeDone: 'Loaded posts {start}–{end}',
      workLoadRangeCancelled: 'Range load cancelled ({n} new posts)',
      workAllLoaded: 'All {n} posts loaded',
      workLoadAll: 'Load all',
      workLoadAllTitle: 'Load all posts starting from post 1',
      workLoadAllCancel: 'Cancel',
      workLoadingAllProgress: 'Loaded {loaded} / {total} posts',
      workLoadingAllProgressNoTotal: 'Loaded {loaded} posts…',
      workLoadAllError: 'Load all stopped: {msg}. You can retry.',
      workLoadAllCancelled: 'Load all cancelled ({n} new posts)',
      workLoadAllDone: 'Loaded all remaining posts ({n} new)',
      tempLinkBadge: 'Temp link',
      tempLinkHint: 'Temporary link — download before it expires',
      workDownloadPost: 'Download post',
      workDownloadAllPosts: 'Download all posts',
      workExpandPost: 'Show files',
      workCollapsePost: 'Hide files',
      workPostFiles: '{n} files',
      workPostNoFiles: 'No files',
      workPostTextOnly: 'Text only',
      confirmDownloadAllTitle: 'Download all loaded posts?',
      confirmDownloadAllBody: 'This adds {files} files from {posts} loaded posts to the download queue.',
      confirmDownloadAllMore: '{loaded} of {total} posts loaded; load all first to include the rest.',
      confirmDownloadAllOk: 'Add all to queue',
      creatorEmpty: 'No posts found',
      creatorEmptyDesc: 'This creator may have no public posts, or the API is unavailable.',
      creatorSelectPost: 'Select all files in this post',
      creatorFilesLoading: 'Loading files…',
      viewModeLabel: 'View mode',
      viewList: 'List',
      viewSplit: 'Split',
      splitSelectHint: 'Select an item on the left to see details',
      splitNoSelection: 'No item selected',
      splitSelectPostHint: 'Select a post on the left to see details and files',
      managerTitle: 'Download List',
      managerSubtitle: 'Items added from any work are kept here across work switches and reloads',
      managerEmpty: 'Download List is empty',
      managerEmptyDesc: 'Select files, links or posts in Current Work and click Add to Download List; items are saved here.',
      managerCount: '{total} items · {shown} matched · {selected} selected',
      managerDownloaded: 'Downloaded',
      managerInQueue: 'In queue',
      sectionArchives: 'Archives & other files',
      sectionLinks: 'Links',
      itemDownload: 'Download',
      itemCopyLink: 'Copy link',
      itemOpen: 'Open',
      itemOriginalName: 'Original: {name}',
      itemPreview: 'Preview',
      itemDownloadFile: 'Download file',
      itemOpenOriginal: 'Open original',
      itemSourcePost: 'Post #{id}',
      itemSourceContent: 'content',
      itemSourceEmbed: 'embed',
      linkCopied: 'Link copied',
      linkCopyFailed: 'Copy failed; copy it manually',
      postMetaType: 'Type',
      postMetaSize: 'Size',
      postMetaSource: 'Source',
      postMetaPage: 'Page',
      postMetaStatus: 'Status',
      postMetaUrl: 'URL',
      postMetaProvider: 'Host',
      lbKicker: 'Preview',
      lbPrev: 'Previous',
      lbNext: 'Next',
      lbZoomIn: 'Zoom to actual size',
      lbZoomOut: 'Fit to window',
      lbSelect: 'Select this file',
      lbSelected: 'Selected',
      lbDownload: 'Download current',
      lbOpenOriginal: 'Open original',
      lbOtherFile: 'Inline preview is not available for this file type',
      lbNoPreview: 'Preview unavailable',
      lbVideoTag: 'Video',
      queueTitle: 'Download Queue',
      queueSubtitle: 'Concurrency {n} · Method: {mode}',
      queueEmpty: 'Queue is empty',
      queueEmptyDesc: 'Select files in Current and click Download selected; tasks appear here.',
      queuePauseAll: 'Pause all',
      queueResumeAll: 'Resume all',
      queueClearDone: 'Clear finished',
      queueClearAll: 'Clear queue',
      queueClearAllConfirmTitle: 'Clear download queue?',
      queueClearAllConfirmBody: 'This aborts and removes all {n} tasks. History is not affected.',
      queueCleared: 'Download queue cleared',
      queueClearDoneConfirmTitle: 'Clear finished tasks?',
      queueClearDoneConfirmBody: 'Removes {n} completed or canceled tasks from the queue. History is kept.',
      queueSummary: 'Downloading {active} · Queued {queued} · Done {done} · Failed {failed} · Paused {paused}',
      queuePausedBanner: 'Queue is paused. Click Resume all to continue.',
      queueRestoredBanner: '{n} paused task(s) restored from the last session. Click Resume all to continue.',
      queueViewLog: 'View log',
      statusQueued: 'Queued',
      statusDownloading: 'Downloading',
      statusDone: 'Done',
      statusError: 'Failed',
      statusPaused: 'Paused',
      statusCanceled: 'Canceled',
      taskPause: 'Pause',
      taskResume: 'Resume',
      taskCancel: 'Cancel',
      taskRetry: 'Retry',
      taskRemove: 'Remove',
      taskPostLink: 'Post #{id}',
      taskUnknownSize: 'Size unknown',
      taskModeGm: 'GM_download',
      taskModeXhr: 'Browser save',
      taskQueuedHint: 'Waiting for a free download slot',
      taskDoneHint: 'Saved to the downloads folder',
      taskPausedHint: 'Resume to restart the download',
      taskErrorHint: 'Reason: {reason}',
      taskDownloadingUnknown: 'Downloading…',
      concurrencyLabel: 'Concurrency',
      concurrencyOption: '{n}',
      historyTitle: 'Download History',
      historySubtitle: 'Completed and failed downloads',
      historyEmpty: 'No download history yet',
      historyEmptyDesc: 'Completed and failed downloads are recorded here for re-download.',
      historyCount: '{n} history records',
      historyClear: 'Clear history',
      historyClearConfirmTitle: 'Clear all download history?',
      historyClearConfirmBody: 'Deletes {n} history records. Files already saved locally are not removed.',
      historyRedownload: 'Download again',
      historyRemove: 'Remove record',
      historyTime: 'Time',
      historyFile: 'File',
      historySize: 'Size',
      historySource: 'Source',
      historyStatus: 'Status',
      historyActions: 'Actions',
      historyRedownloadToast: 'Re-queued: {name}',
      historyCleared: 'Download history cleared',
      settingsTitle: 'Settings',
      settingsSubtitle: 'Changes apply immediately and are saved automatically',
      settingsDownloadSection: 'Downloads',
      settingsTemplateLabel: 'Filename template',
      settingsTemplateHelper: 'Available tokens below. Extension is appended automatically.',
      settingsTemplatePreview: 'Preview: {name}',
      settingsTemplateReset: 'Reset to default',
      settingsConcurrencyLabel: 'Concurrent downloads',
      settingsConcurrencyHelper: 'Files downloaded at once (1–4). 2 is recommended on Safari.',
      settingsModeLabel: 'Download method',
      settingsModeAuto: 'Auto (browser save first, accurate progress)',
      settingsModeGm: 'GM_download only (system download)',
      settingsModeXhr: 'GM_xmlhttpRequest + browser save',
      settingsModeHelper: 'Auto fetches via GM_xmlhttpRequest and saves through the browser (accurate progress and size), falling back to GM_download on failure.',
      settingsAppearanceSection: 'Appearance & Language',
      settingsLangLabel: 'Language',
      settingsLangZh: '简体中文',
      settingsLangEn: 'English',
      settingsThemeLabel: 'Theme',
      settingsThemeAuto: 'System',
      settingsThemeLight: 'Light',
      settingsThemeDark: 'Dark',
      settingsDataSection: 'Data',
      settingsClearHistoryLabel: 'Clear download history',
      settingsClearHistoryHelper: '{n} history records currently.',
      settingsClearQueueLabel: 'Clear finished tasks',
      settingsClearQueueHelper: 'Remove done and canceled tasks from the queue.',
      settingsStorageLabel: 'Storage',
      settingsStorageGm: 'Tampermonkey storage (GM_getValue / GM_setValue)',
      settingsStorageLocal: 'Browser local storage (localStorage fallback)',
      settingsLogSection: 'Download log',
      settingsLogHelper: 'Records startup, API requests, download progress and errors. Copy or export the log when reporting an issue.',
      logCount: '{n} entries',
      logCopy: 'Copy log',
      logExport: 'Export log',
      logClear: 'Clear log',
      logCopied: 'Log copied to clipboard',
      logCopyFailed: 'Copy failed; try exporting the log',
      logExported: 'Log exported: {name}',
      logExportFailed: 'Export failed: {reason}',
      logClearConfirmTitle: 'Clear all logs?',
      logClearConfirmBody: 'Deletes {n} diagnostic log entries.',
      logCleared: 'Log cleared',
      logEmpty: 'No log entries yet.',
      settingsAboutSection: 'About',
      settingsAboutVersion: 'Version {v} · Beta',
      settingsAboutDesc: 'A Pawchive download workbench for Safari + Tampermonkey.',
      settingsAboutNote: 'Download behavior depends on Tampermonkey’s GM_download / GM_xmlhttpRequest implementation; if saving fails, the script falls back to the other method.',
      settingsLangChanged: 'Language changed',
      settingsTemplateInvalid: 'Template cannot be empty; restored default.',
      errNetwork: 'Network request failed. Check your connection.',
      errHttp: 'API returned HTTP {status}',
      errTimeout: 'Request timed out',
      errEmpty: 'Server returned an empty file',
      errUnknown: 'Unknown error',
      errNoXhr: 'GM_xmlhttpRequest is unavailable. Check Tampermonkey permissions.',
      errNoGm: 'GM_download is unavailable',
      errAborted: 'Canceled',
      errGmFailed: 'GM_download failed: {reason}',
      errSaveBlob: 'Browser save failed: {reason}',
      errNotFound: 'File not found (HTTP 404)',
      errParse: 'Unexpected response format',
      fileKindImage: 'Image',
      fileKindVideo: 'Video',
      fileKindArchive: 'Archive',
      fileKindLink: 'Link',
      fileKindOther: 'File',
      settingsSaved: 'Settings saved',
      cartAdd: 'Add to Download List ({n})',
      cartAdded: 'Added {n} item(s) to Download List',
      cartAddedDup: 'Already in Download List: {n}',
      cartAddedPartial: 'Added {added} new item(s); {dup} already in list',
      cartNoSelection: 'Select items to add to the Download List first',
      cartRemoveSelected: 'Remove selected ({n})',
      workDeselect: 'Deselect ({n})',
      workDeselectTitle: 'Deselect all selected items in the current work',
      workDeselected: 'Deselected {n} item(s)',
      cartUndo: 'Undo',
      cartRestored: 'Restored {n} item(s)',
      cartClear: 'Clear Download List',
      cartClearConfirmTitle: 'Clear the Download List?',
      cartClearConfirmBody: 'Removes {n} items from the Download List. Files already saved locally are not deleted.',
      cartCleared: 'Download List cleared',
      cartRemoved: 'Removed {n} item(s)',
      cartRemove: 'Remove',
      cartDownloadSelected: 'Download selected ({n})',
      cartDownloadAll: 'Download all ({n})',
      cartDownloadAllTitle: 'Download all items in the current filter',
      cartLinksCopied: 'Copied {n} link(s)',
      cartLinksCopyFailed: 'Failed to copy links; copy them manually',
      cartCopySelected: 'Copy selected links ({n})',
      cartCopySelectedTitle: 'Copy download links of selected items (one per line)',
      cartSearchPlaceholder: 'Search: keywords with AND/OR/NOT, e.g. mega AND (video OR archive) NOT draft',
      cartSearchClear: 'Clear search',
      cartSearchHint: 'Boolean search: AND / OR / NOT (与 / 或 / 非, && / || / !) and parentheses; matches filename, post title, link URL, type, source post ID, etc.',
      cartSearchError: 'Search syntax error: {detail} (keywords ignored for now)',
      cartSearchEmpty: 'No matching items',
      cartSearchEmptyDesc: 'Adjust the keywords or type filter, or clear the search.',
      cartSource: 'Source',
      cartOpenPost: 'Open source post',
      cartWorkFilterLabel: 'Filter by work',
      cartWorkAll: 'All works ({n})',
      cartWorkCount: '{n} work(s)',
      cartUnknownWork: 'Unknown work',
      cartGroupCount: '{n} item(s)',
      cartGroupSelect: 'Select items in this group',
      cartGroupDownload: 'Download group ({n})',
      cartGroupRemove: 'Remove group ({n})',
      cartGroupCollapse: 'Collapse group',
      cartGroupExpand: 'Expand group',
      cartResetWorkFilter: 'Show all works',
      cartPreview: 'Preview',
      cartLinkBadge: 'P',
      linkSelect: 'Select link',
      linkUnselect: 'Deselect',
      cartEmptyAction: 'Pick items in Current Work',
      workPostFilesLinks: '{files} files · {links} links',
      workPostLinks: '{n} links',
      workPostNoLinks: 'No links',
      settingsTemplateModeLabel: 'Filename mode',
      settingsTemplateModeDefault: 'Default (keep original filename)',
      settingsTemplateModeCustom: 'Custom template',
      settingsTemplateModeHelper: 'Default keeps the original filename, only cleaning illegal characters and handling duplicates; Custom renames files using the template.',
      settingsTemplateDefaultHelper: 'Keeps the original filename; only illegal characters are cleaned and duplicates get (2), (3)…',
      settingsTemplateCustomHelper: 'Available variables below. Extension is appended automatically. Default template: [{artist}] {title} [{user_id}_{post_id}].',
      settingsTemplateVarsTitle: 'Available variables',
      settingsTemplateColVar: 'Variable',
      settingsTemplateColMeaning: 'Meaning',
      settingsTemplateColSource: 'Source',
      tplArtistMeaning: 'Creator name',
      tplArtistSource: 'Post page creator info / creator API',
      tplUserIdMeaning: 'Creator ID',
      tplUserIdSource: 'URL / API user',
      tplServiceMeaning: 'Service name (e.g. patreon, fanbox, subscribestar)',
      tplServiceSource: 'URL / API service',
      tplPostIdMeaning: 'Post ID',
      tplPostIdSource: 'URL / API id',
      tplTitleMeaning: 'Post title',
      tplTitleSource: 'API title',
      tplPageMeaning: 'File index within the post (starts at 1)',
      tplPageSource: 'File list order',
      tplNameMeaning: 'Original filename',
      tplNameSource: 'API file.name / attachments[].name',
      tplExtMeaning: 'Extension without dot (e.g. jpg)',
      tplExtSource: 'Original filename',
      tplDateMeaning: 'Published date (YYYY-MM-DD)',
      tplDateSource: 'API published',
      confirmOk: 'Confirm',
      confirmCancel: 'Cancel',
    },
  };

  let lang = DEFAULT_SETTINGS.lang;

  function t(key, vars) {
    const dict = I18N[lang] || I18N['zh-CN'];
    let text = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (I18N['zh-CN'][key] || key);
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m));
    }
    return text;
  }

  // ---------------------------------------------------------------------------
  // Storage (GM_getValue / GM_setValue with localStorage fallback)
  // ---------------------------------------------------------------------------

  const storageKind = (typeof GM_getValue === 'function' && typeof GM_setValue === 'function') ? 'gm' : 'local';

  function storeGet(key, fallback) {
    try {
      if (typeof GM_getValue === 'function') {
        const raw = GM_getValue(key, undefined);
        if (raw !== undefined && raw !== null) {
          return typeof raw === 'string' ? JSON.parse(raw) : raw;
        }
      }
    } catch (e) { /* fall through to localStorage */ }
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null && raw !== undefined) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return fallback;
  }

  function storeSet(key, value) {
    const json = JSON.stringify(value);
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, json);
        return true;
      }
    } catch (e) { /* fall through to localStorage */ }
    try {
      localStorage.setItem(key, json);
      return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const state = {
    settings: Object.assign({}, DEFAULT_SETTINGS),
    queue: [],
    history: [],
    logs: [],
    cart: [],
    cartQuery: '',
    artistCache: {},
    creatorCache: {},
    postCache: {},
    backStack: [],
    route: null,
    post: null,
    creator: null,
    postFilter: 'all',
    creatorFilter: 'all',
    creatorRangeA: '',
    creatorRangeB: '',
    managerFilter: 'all',
    cartWorkFilter: 'all',
    cartCollapsed: {},
    splitKey: '',
    splitScrollToActive: false,
    creatorQuery: '',
    postQuery: '',
    pageRouteKey: '',
    contentExpanded: false,
    view: 'work',
    panelOpen: false,
    paused: false,
    lightbox: null,
    confirm: null,
    loadSeq: 0,
  };

  const activeTasks = new Map();
  let els = null;
  let lastRenderedView = '';
  let lastSplitKey = '';
  let lastHref = location.href;
  let saveQueueTimer = 0;
  let saveHistoryTimer = 0;
  let saveSettingsTimer = 0;
  let saveLogsTimer = 0;
  let saveArtistsTimer = 0;
  let saveCartTimer = 0;
  let logListTimer = 0;

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------

  let uidCounter = 0;
  function uid(prefix) {
    uidCounter += 1;
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + uidCounter.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(value) {
    const s = String(value || '').trim();
    if (!/^https?:\/\//i.test(s)) return '';
    return esc(s);
  }

  function safeJson(value) {
    try {
      const s = JSON.stringify(value);
      return s && s.length > 600 ? s.slice(0, 600) + '…' : s;
    } catch (e) {
      return String(value);
    }
  }

  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function clampConcurrency(n) {
    const v = Math.round(Number(n));
    if (!isFinite(v)) return DEFAULT_SETTINGS.concurrency;
    return Math.min(4, Math.max(1, v));
  }

  function extOf(name) {
    const s = String(name || '');
    const i = s.lastIndexOf('.');
    if (i <= 0 || i === s.length - 1) return '';
    const ext = s.slice(i + 1).toLowerCase();
    return /^[a-z0-9]{1,8}$/.test(ext) ? ext : '';
  }

  function baseNameOf(name) {
    const s = String(name || '');
    const i = s.lastIndexOf('.');
    return i > 0 ? s.slice(0, i) : s;
  }

  function kindOf(name) {
    const ext = extOf(name);
    if (IMAGE_EXTS.indexOf(ext) >= 0) return 'image';
    if (VIDEO_EXTS.indexOf(ext) >= 0) return 'video';
    if (ARCHIVE_EXTS.indexOf(ext) >= 0) return 'archive';
    return 'other';
  }

  function kindLabel(kind) {
    if (kind === 'image') return t('fileKindImage');
    if (kind === 'video') return t('fileKindVideo');
    if (kind === 'archive') return t('fileKindArchive');
    if (kind === 'link') return t('fileKindLink');
    return t('fileKindOther');
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  function formatSpeed(bps) {
    const n = Number(bps) || 0;
    if (n <= 0) return '';
    return formatBytes(n) + '/s';
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function pad3(n) {
    return n < 10 ? '00' + n : (n < 100 ? '0' + n : String(n));
  }

  function formatDateTime(value) {
    if (typeof value === 'number') {
      const d = new Date(value);
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }
    const s = String(value || '').trim();
    if (!s) return '';
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(s);
    return m ? m[1] + ' ' + m[2] : s;
  }

  function formatFullTime(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function formatLogTime(ts) {
    const d = new Date(ts);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()) + '.' + pad3(d.getMilliseconds());
  }

  function formatShortTime(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function stripHtml(html) {
    const s = String(html || '');
    if (!s) return '';
    try {
      const doc = new DOMParser().parseFromString(s, 'text/html');
      return (doc.body ? doc.body.textContent || '' : '').replace(/\s+/g, ' ').trim();
    } catch (e) {
      return s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }
  }

  function serviceLabel(service) {
    const s = String(service || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  function sanitizeFilename(name) {
    let s = String(name || '');
    s = s.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '_');
    s = s.replace(/\s+/g, ' ').trim();
    s = s.replace(/^\.+/, '').replace(/[. ]+$/g, '');
    if (s.length > 180) {
      const ext = extOf(s);
      const base = ext ? s.slice(0, -(ext.length + 1)) : s;
      s = base.slice(0, Math.max(1, 180 - (ext ? ext.length + 1 : 0))) + (ext ? '.' + ext : '');
    }
    return s;
  }

  // ---------------------------------------------------------------------------
  // Diagnostics log (ring buffer, persisted, mirrored to console)
  // ---------------------------------------------------------------------------

  function log(level, event, message, data) {
    const entry = {
      t: Date.now(),
      level: level || 'info',
      event: event || 'log',
      message: String(message === undefined || message === null ? '' : message),
      data: data === undefined ? null : data,
    };
    state.logs.push(entry);
    if (state.logs.length > MAX_LOGS) state.logs.splice(0, state.logs.length - MAX_LOGS);
    saveLogsSoon();
    const line = LOG_PREFIX + ' [' + entry.event + '] ' + entry.message + (entry.data !== null ? ' ' + safeJson(entry.data) : '');
    try {
      if (level === 'error') console.error(line);
      else if (level === 'warn') console.warn(line);
      else if (level === 'debug') console.debug(line);
      else console.info(line);
    } catch (e) { /* ignore */ }
    if (els && state.panelOpen && state.view === 'settings') scheduleLogListRefresh();
  }

  function saveLogsSoon() {
    clearTimeout(saveLogsTimer);
    saveLogsTimer = setTimeout(saveLogsNow, 400);
  }

  function saveLogsNow() {
    clearTimeout(saveLogsTimer);
    saveLogsTimer = 0;
    storeSet(KEYS.logs, state.logs.slice(-MAX_LOGS));
  }

  function scheduleLogListRefresh() {
    clearTimeout(logListTimer);
    logListTimer = setTimeout(() => {
      if (!els || state.view !== 'settings') return;
      const list = els.shadow.getElementById('pud-log-list');
      if (list) list.innerHTML = logListHtml();
      const count = els.shadow.getElementById('pud-log-count');
      if (count) count.textContent = t('logCount', { n: state.logs.length });
    }, 250);
  }

  function buildLogText() {
    const info = (typeof GM_info !== 'undefined' && GM_info) ? GM_info : null;
    const lines = [];
    lines.push('Pawchive Ultimate Downloader 下载日志');
    lines.push('导出时间: ' + formatFullTime(Date.now()));
    lines.push('脚本版本: ' + VERSION);
    lines.push('页面 URL: ' + location.href);
    lines.push('浏览器 UA: ' + navigator.userAgent);
    lines.push('GM_info.scriptHandler: ' + (info && info.scriptHandler ? info.scriptHandler : '未知') + (info && info.version ? ' ' + info.version : ''));
    lines.push('GM_info.script.version: ' + (info && info.script && info.script.version ? info.script.version : VERSION));
    lines.push('下载方式: ' + state.settings.downloadMode + ' (' + modeLabel(state.settings.downloadMode) + ')');
    lines.push('并发数: ' + state.settings.concurrency);
    lines.push('存储方式: ' + storageKind);
    lines.push('日志条数: ' + state.logs.length);
    lines.push('----------------------------------------');
    state.logs.forEach((e) => {
      lines.push('[' + formatLogTime(e.t) + '] [' + String(e.level || 'info').toUpperCase() + '] [' + e.event + '] ' + e.message + (e.data !== null && e.data !== undefined ? ' ' + safeJson(e.data) : ''));
    });
    return lines.join('\n');
  }

  function copyText(text) {
    return new Promise((resolve) => {
      const fallback = () => {
        let ok = false;
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
          (document.body || document.documentElement).appendChild(ta);
          ta.focus();
          ta.select();
          ok = document.execCommand('copy');
          ta.remove();
        } catch (e) { ok = false; }
        resolve(ok);
      };
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(text).then(() => resolve(true), () => fallback());
          return;
        }
      } catch (e) { /* fall through */ }
      fallback();
    });
  }

  async function copyLog() {
    const ok = await copyText(buildLogText());
    toast(ok ? t('logCopied') : t('logCopyFailed'), ok ? 'success' : 'error');
    log(ok ? 'info' : 'warn', 'log-copy', ok ? '日志已复制到剪贴板' : '复制日志失败');
    return ok;
  }

  function exportLog() {
    const text = buildLogText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const d = new Date();
    const name = 'pawchive-downloader-log-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds()) + '.txt';
    saveBlob(blob, name).then(
      () => {
        toast(t('logExported', { name: name }), 'success');
        log('info', 'log-export', '日志已导出：' + name);
      },
      (e) => {
        const reason = (e && e.message) || String(e);
        toast(t('logExportFailed', { reason: reason }), 'error');
        log('error', 'log-export', '导出日志失败：' + reason);
      }
    );
  }

  // ---------------------------------------------------------------------------
  // Pawchive URL / data helpers
  // ---------------------------------------------------------------------------

  function creatorKey(service, userId) {
    return String(service || '') + ':' + String(userId || '');
  }

  function postKey(service, userId, postId) {
    return String(service || '') + ':' + String(userId || '') + ':' + String(postId || '');
  }

  function routeOffset() {
    try {
      const n = parseInt(new URLSearchParams(location.search).get('o') || '0', 10);
      return isFinite(n) && n > 0 ? Math.floor(n) : 0;
    } catch (e) {
      return 0;
    }
  }

  function parseRoute(pathname) {
    const p = String(pathname || location.pathname).replace(/\/+$/, '') || '/';
    let m = /^\/([A-Za-z0-9_-]+)\/user\/([A-Za-z0-9_-]+)\/post\/([A-Za-z0-9_-]+)$/.exec(p);
    if (m) {
      const service = m[1].toLowerCase();
      return { type: 'post', service: service, userId: m[2], postId: m[3], key: postKey(service, m[2], m[3]), offset: 0 };
    }
    m = /^\/([A-Za-z0-9_-]+)\/user\/([A-Za-z0-9_-]+)$/.exec(p);
    if (m) {
      const service = m[1].toLowerCase();
      return { type: 'creator', service: service, userId: m[2], key: creatorKey(service, m[2]), offset: routeOffset() };
    }
    return { type: 'other', key: 'other:' + p, offset: 0 };
  }

  function postPageUrl(service, userId, postId) {
    return location.origin + '/' + service + '/user/' + userId + '/post/' + postId;
  }

  function creatorPageUrl(service, userId) {
    return location.origin + '/' + service + '/user/' + userId;
  }

  function defaultAvatarUrl(service, userId) {
    return location.origin + '/icons/' + encodeURIComponent(service) + '/' + encodeURIComponent(userId);
  }

  function rememberArtist(service, userId, name, avatar) {
    const k = creatorKey(service, userId);
    const cur = state.artistCache[k] || {};
    const next = { name: name || cur.name || '', avatar: avatar || cur.avatar || '' };
    state.artistCache[k] = next;
    saveArtistsSoon();
    return next;
  }

  function saveArtistsSoon() {
    clearTimeout(saveArtistsTimer);
    saveArtistsTimer = setTimeout(saveArtistsNow, 300);
  }

  function saveArtistsNow() {
    clearTimeout(saveArtistsTimer);
    saveArtistsTimer = 0;
    storeSet(KEYS.artists, state.artistCache);
  }

  function artistNameFor(service, userId) {
    const a = state.artistCache[creatorKey(service, userId)];
    return a && a.name ? a.name : '';
  }

  function avatarFor(service, userId) {
    const a = state.artistCache[creatorKey(service, userId)];
    if (a && a.avatar) return a.avatar;
    return defaultAvatarUrl(service, userId);
  }

  function buildFileUrl(server, path, name) {
    const base = String(server || '').replace(/\/+$/, '');
    let p = String(path || '');
    if (!p) return '';
    if (p.charAt(0) !== '/') p = '/' + p;
    const full = base + (p.indexOf('/data/') === 0 ? p : '/data' + p);
    return full + '?f=' + encodeURIComponent(name || '');
  }

  function buildAltFileUrl(server, path, name) {
    const base = String(server || '').replace(/\/+$/, '');
    let p = String(path || '');
    if (!p) return '';
    if (p.charAt(0) !== '/') p = '/' + p;
    return base + p + '?f=' + encodeURIComponent(name || '');
  }

  function buildThumbUrl(path) {
    const p = String(path || '');
    const m = /^\/([^/]+)\/(.+)$/.exec(p);
    if (!m) return '';
    const first = m[1].length > 2 ? m[1].slice(1) : m[1];
    return 'https://img.pawchive.pw/thumbnail/data/' + first + '/' + m[2];
  }

  function isTempUrl(url) {
    const s = String(url || '').trim();
    if (!s) return false;
    try {
      const u = new URL(s, location.origin);
      if (/^t\d+\.pawchive\.pw$/i.test(u.hostname)) return true;
      return u.searchParams.has('e') && u.searchParams.has('s');
    } catch (e) {
      return /^https?:\/\/t\d+\.pawchive\.pw\//i.test(s);
    }
  }

  // ---------------------------------------------------------------------------
  // Link extraction (post content HTML + embed)
  // ---------------------------------------------------------------------------

  const URL_TEXT_RE = /https?:\/\/[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]+/gi;

  function trimUrlPunctuation(u) {
    return String(u || '').replace(/[).,;:!?\]}>'"，。；：！？）】》]+$/g, '');
  }

  function extractLinksFromHtml(html, source) {
    const out = [];
    const s = String(html || '');
    if (!s) return out;
    const push = (url, label) => {
      const u = trimUrlPunctuation(url);
      if (/^https?:\/\//i.test(u)) out.push({ url: u, label: label || '', source: source || 'content' });
    };
    try {
      const doc = new DOMParser().parseFromString(s, 'text/html');
      const anchors = doc.querySelectorAll('a[href]');
      Array.prototype.forEach.call(anchors, (a) => {
        const href = a.getAttribute('href') || '';
        if (/^https?:\/\//i.test(href)) push(href, (a.textContent || '').trim());
      });
      const body = doc.body;
      if (body) {
        const walker = doc.createTreeWalker(body, 4, null);
        let node;
        while ((node = walker.nextNode())) {
          const text = node.nodeValue || '';
          URL_TEXT_RE.lastIndex = 0;
          let m;
          while ((m = URL_TEXT_RE.exec(text))) push(m[0], '');
        }
      }
    } catch (e) {
      URL_TEXT_RE.lastIndex = 0;
      let m;
      while ((m = URL_TEXT_RE.exec(s))) push(m[0], '');
    }
    return out;
  }

  function extractLinksFromEmbed(embed) {
    const out = [];
    const walk = (val, depth) => {
      if (depth > 5 || val === null || val === undefined) return;
      if (typeof val === 'string') {
        const s = val.trim();
        if (!s) return;
        if (/^https?:\/\//i.test(s)) {
          out.push({ url: s, label: '', source: 'embed' });
          return;
        }
        URL_TEXT_RE.lastIndex = 0;
        let m;
        while ((m = URL_TEXT_RE.exec(s))) out.push({ url: trimUrlPunctuation(m[0]), label: '', source: 'embed' });
        return;
      }
      if (Array.isArray(val)) {
        val.forEach((v) => walk(v, depth + 1));
        return;
      }
      if (typeof val === 'object') {
        Object.keys(val).forEach((k) => walk(val[k], depth + 1));
      }
    };
    walk(embed, 0);
    return out;
  }

  function normalizeLinks(rawLinks) {
    const out = [];
    const seen = {};
    (rawLinks || []).forEach((l) => {
      if (!l || !l.url) return;
      let u;
      try { u = new URL(l.url); } catch (e) { return; }
      if (!/^https?:$/.test(u.protocol)) return;
      const host = u.hostname.toLowerCase();
      if (/(^|\.)pawchive\.(pw|st)$/.test(host)) return;
      const dedupe = (u.hostname + u.pathname + u.search).toLowerCase().replace(/\/+$/, '');
      if (seen[dedupe]) return;
      seen[dedupe] = 1;
      let provider = null;
      for (let i = 0; i < LINK_PROVIDERS.length; i += 1) {
        if (LINK_PROVIDERS[i].re.test(host)) { provider = LINK_PROVIDERS[i]; break; }
      }
      const rawLabel = String(l.label || '').trim();
      const label = (rawLabel && !/^https?:\/\//i.test(rawLabel) ? rawLabel : '') || (provider ? provider.label : host);
      out.push({
        key: 'link' + out.length + '_' + host,
        kind: 'link',
        name: label,
        url: u.href,
        host: host,
        provider: provider ? provider.id : '',
        providerLabel: provider ? provider.label : '',
        source: l.source || 'content',
        selected: false,
        page: 0,
      });
    });
    return out;
  }

  function extractPostLinks(raw, domInfo) {
    const rawLinks = [];
    if (raw) {
      extractLinksFromHtml(raw.content, 'content').forEach((l) => rawLinks.push(l));
      if (raw.embed && typeof raw.embed === 'object') extractLinksFromEmbed(raw.embed).forEach((l) => rawLinks.push(l));
    } else if (domInfo && domInfo.content) {
      extractLinksFromHtml(domInfo.content, 'content').forEach((l) => rawLinks.push(l));
    }
    return normalizeLinks(rawLinks);
  }

  // ---------------------------------------------------------------------------
  // DOM parsing (fallbacks)
  // ---------------------------------------------------------------------------

  function parsePostDom() {
    const files = [];
    const seen = {};
    const anchors = Array.prototype.slice.call(document.querySelectorAll('.post__files a.fileThumb'));
    anchors.forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!/^https?:\/\//i.test(href)) return;
      let name = a.getAttribute('download') || '';
      if (!name) {
        try { name = decodeURIComponent(new URL(href).searchParams.get('f') || ''); } catch (e) { name = ''; }
      }
      if (!name) name = 'file';
      const img = a.querySelector('img');
      let thumb = img ? (img.getAttribute('data-src') || img.getAttribute('src') || '') : '';
      if (!/^https?:\/\//i.test(thumb)) thumb = '';
      const dedupeKey = name + '|' + href;
      if (seen[dedupeKey]) return;
      seen[dedupeKey] = 1;
      files.push({ name: name, url: href, altUrl: '', thumb: thumb, kind: kindOf(name) });
    });
    const titleEl = document.querySelector('.post__title span') || document.querySelector('.post__title');
    const title = titleEl ? (titleEl.textContent || '').trim() : '';
    const artistEl = document.querySelector('.post__user-name');
    const artist = artistEl ? (artistEl.textContent || '').trim() : '';
    let published = '';
    const pubEl = document.querySelector('.post__published');
    if (pubEl) {
      const m = /(\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?)/.exec(pubEl.textContent || '');
      if (m) published = m[1];
    }
    if (!published) {
      const meta = document.querySelector('meta[name="published"]');
      if (meta) published = meta.getAttribute('content') || '';
    }
    const contentEl = document.querySelector('.post__content');
    const content = contentEl ? contentEl.innerHTML : '';
    let avatar = '';
    const avatarEl = document.querySelector('.post__user img[src*="/icons/"], .post__user-avatar img, .user-header__avatar img');
    if (avatarEl) {
      avatar = avatarEl.getAttribute('src') || '';
      if (avatar && !/^https?:\/\//i.test(avatar)) {
        try { avatar = new URL(avatar, location.origin).href; } catch (e) { avatar = ''; }
      }
    }
    return { title: title, artist: artist, published: published, content: content, files: files, avatar: avatar };
  }

  function parseCreatorMetaDom() {
    const nameEl = document.querySelector('.user-header__name [itemprop="name"]') || document.querySelector('.user-header__name');
    const avatarEl = document.querySelector('.user-header__avatar img');
    let avatar = avatarEl ? (avatarEl.getAttribute('src') || '') : '';
    if (avatar && !/^https?:\/\//i.test(avatar)) {
      try { avatar = new URL(avatar, location.origin).href; } catch (e) { avatar = ''; }
    }
    let total = null;
    const text = document.body ? (document.body.textContent || '') : '';
    const m = /Showing\s+[\d,]+\s*-\s*[\d,]+\s+of\s+([\d,]+)/i.exec(text);
    if (m) total = parseInt(m[1].replace(/,/g, ''), 10);
    return { name: nameEl ? (nameEl.textContent || '').trim() : '', avatar: avatar, total: total };
  }

  function parseCreatorDom(service, userId) {
    const posts = [];
    const seen = {};
    const cards = Array.prototype.slice.call(document.querySelectorAll('.post-card'));
    cards.forEach((card) => {
      const a = card.querySelector('a[href*="/post/"]') || card.querySelector('a');
      const href = a ? (a.getAttribute('href') || '') : '';
      const m = /\/post\/([^/?#]+)/.exec(href);
      const id = card.getAttribute('data-id') || (m ? m[1] : '');
      if (!id || seen[id]) return;
      seen[id] = 1;
      const titleEl = card.querySelector('.post-card__header');
      const timeEl = card.querySelector('time');
      const footer = card.querySelector('.post-card__footer');
      let fileCountHint = null;
      if (footer) {
        const fm = /(\d+)\s+attachments?/i.exec(footer.textContent || '');
        if (fm) fileCountHint = parseInt(fm[1], 10) + 1;
      }
      posts.push({
        id: id,
        title: titleEl ? (titleEl.textContent || '').trim() || t('untitled') : t('untitled'),
        published: timeEl ? (timeEl.getAttribute('datetime') || timeEl.textContent || '').trim() : '',
        content: '',
        files: [],
        links: [],
        filesLoaded: false,
        expanded: false,
        fileCountHint: fileCountHint,
        sourceUrl: postPageUrl(service, userId, id),
      });
    });
    return posts;
  }

  function buildFileEntry(f, idx, dom, keyIndex) {
    if (!f || typeof f !== 'object') return null;
    const path = typeof f.path === 'string' ? f.path.trim() : '';
    const server = typeof f.server === 'string' ? f.server.trim() : '';
    const tempUrl = typeof f.temp_url === 'string' ? f.temp_url.trim() : '';
    const name = String(f.name || '').trim() || (path ? baseNameOf(path) : '') || ('file_' + (idx + 1));
    let url = '';
    let altUrl = '';
    if (server && path) {
      url = buildFileUrl(server, path, name);
      altUrl = buildAltFileUrl(server, path, name);
    } else if (tempUrl) {
      url = tempUrl;
      altUrl = '';
    }
    if (!url && dom) { url = dom.url || ''; altUrl = ''; }
    if (!url) return null;
    const kind = kindOf(name);
    let thumb = '';
    if (kind === 'image') {
      if (path) thumb = buildThumbUrl(path);
      if (!thumb && dom) thumb = dom.thumb || '';
    }
    return {
      key: 'f' + keyIndex + '_' + name,
      name: name,
      path: path,
      server: server,
      url: url,
      altUrl: altUrl,
      thumb: thumb,
      kind: kind,
      tempUrl: tempUrl,
      tempExpires: String(f.temp_expires || ''),
      previewOnly: !!f.preview_only,
      deferred: !!f.deferred,
      selected: false,
      page: keyIndex + 1,
    };
  }

  function normalizePost(raw, ctx, domInfo) {
    const domByName = {};
    if (domInfo && domInfo.files) {
      domInfo.files.forEach((f) => { domByName[f.name] = f; });
    }
    const files = [];
    const push = (f, idx) => {
      if (!f || typeof f !== 'object') return;
      const name = String(f.name || '').trim() || (typeof f.path === 'string' && f.path ? baseNameOf(f.path) : '') || ('file_' + (idx + 1));
      const entry = buildFileEntry(f, idx, domByName[name], files.length);
      if (!entry) return;
      files.push(entry);
    };
    if (raw && raw.file) push(raw.file, 0);
    if (raw && Array.isArray(raw.attachments)) raw.attachments.forEach((a, i) => push(a, i + 1));
    if (!files.length && domInfo && domInfo.files && domInfo.files.length) {
      domInfo.files.forEach((f, i) => {
        const kind = f.kind || kindOf(f.name);
        files.push({
          key: 'd' + i + '_' + f.name,
          name: f.name,
          path: '',
          server: '',
          url: f.url,
          altUrl: '',
          thumb: kind === 'image' ? (f.thumb || '') : '',
          kind: kind,
          tempUrl: '',
          tempExpires: '',
          previewOnly: false,
          deferred: false,
          selected: false,
          page: i + 1,
        });
      });
    }
    const links = extractPostLinks(raw, domInfo);
    const title = String((raw && raw.title) || (domInfo && domInfo.title) || '').trim() || t('untitled');
    const artist = (domInfo && domInfo.artist) || ctx.artist || '';
    const published = String((raw && raw.published) || (domInfo && domInfo.published) || '');
    const content = (raw && typeof raw.content === 'string' && raw.content.trim()) ? raw.content : ((domInfo && domInfo.content) || '');
    return {
      type: 'post',
      service: ctx.service,
      userId: ctx.userId,
      postId: ctx.postId,
      title: title,
      artist: artist,
      artistAvatar: avatarFor(ctx.service, ctx.userId),
      published: published,
      content: content,
      files: files,
      links: links,
      next: raw && raw.next ? String(raw.next) : '',
      prev: raw && raw.prev ? String(raw.prev) : '',
      sourceUrl: postPageUrl(ctx.service, ctx.userId, ctx.postId),
      originCreator: ctx.originCreator || null,
      status: 'ready',
      error: '',
    };
  }

  function normalizeCreatorPost(raw, ctx) {
    const files = [];
    const push = (f, idx) => {
      if (!f || typeof f !== 'object') return;
      const entry = buildFileEntry(f, idx, null, files.length);
      if (!entry) return;
      files.push(entry);
    };
    if (raw && raw.file) push(raw.file, 0);
    if (raw && Array.isArray(raw.attachments)) raw.attachments.forEach((a, i) => push(a, i + 1));
    const rawLinks = [];
    if (raw) {
      extractLinksFromHtml(raw.content, 'content').forEach((l) => rawLinks.push(l));
      if (raw.embed && typeof raw.embed === 'object') extractLinksFromEmbed(raw.embed).forEach((l) => rawLinks.push(l));
    }
    const id = String((raw && raw.id) || '');
    return {
      id: id,
      title: String((raw && raw.title) || '').trim() || t('untitled'),
      published: String((raw && raw.published) || ''),
      content: raw && typeof raw.content === 'string' ? raw.content : '',
      files: files,
      links: normalizeLinks(rawLinks),
      filesLoaded: true,
      expanded: false,
      fileCountHint: files.length,
      sourceUrl: postPageUrl(ctx.service, ctx.userId, id),
    };
  }

  // ---------------------------------------------------------------------------
  // GM_xmlhttpRequest + API
  // ---------------------------------------------------------------------------

  function gmXhr(opts) {
    if (typeof GM_xmlhttpRequest === 'function') return GM_xmlhttpRequest(opts);
    if (typeof GM !== 'undefined' && GM && typeof GM.xmlHttpRequest === 'function') return GM.xmlHttpRequest(opts);
    throw new Error(t('errNoXhr'));
  }

  function apiGet(path) {
    const url = location.origin + path;
    const started = Date.now();
    log('info', 'api-request', 'GET ' + path, { url: url });
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, value) => { if (settled) return; settled = true; fn(value); };
      try {
        gmXhr({
          method: 'GET',
          url: url,
          headers: { Accept: 'application/json' },
          timeout: 30000,
          onload: (res) => {
            const ms = Date.now() - started;
            if (res.status >= 200 && res.status < 300) {
              let data;
              try {
                data = JSON.parse(res.responseText);
              } catch (e) {
                log('error', 'api-error', '响应解析失败：' + path, { status: res.status, ms: ms, error: (e && e.message) || String(e) });
                done(reject, new Error(t('errParse')));
                return;
              }
              log('info', 'api-response', 'HTTP ' + res.status + ' · ' + ms + 'ms · ' + path, { status: res.status, ms: ms, bytes: String(res.responseText || '').length });
              done(resolve, data);
            } else {
              log('error', 'api-error', 'HTTP ' + res.status + ' · ' + path, { status: res.status, ms: ms });
              done(reject, new Error(t('errHttp', { status: res.status })));
            }
          },
          onerror: (res) => {
            log('error', 'api-error', '网络错误 · ' + path, { status: res && res.status ? res.status : 0, ms: Date.now() - started });
            done(reject, new Error(t('errNetwork')));
          },
          ontimeout: () => {
            log('error', 'api-error', '请求超时 · ' + path, { ms: Date.now() - started });
            done(reject, new Error(t('errTimeout')));
          },
          onabort: () => {
            log('warn', 'api-error', '请求中止 · ' + path, { ms: Date.now() - started });
            done(reject, new Error(t('errAborted')));
          },
        });
      } catch (e) {
        log('error', 'api-error', '请求异常 · ' + path, { error: (e && e.message) || String(e) });
        done(reject, e);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Loading post / creator
  // ---------------------------------------------------------------------------

  function exportPostSelection(post) {
    const out = { files: {}, links: {} };
    if (!post) return out;
    (post.files || []).forEach((f) => {
      if (!f || !f.selected) return;
      const k = f.name || f.url || '';
      if (k) out.files[k] = 1;
    });
    (post.links || []).forEach((l) => {
      if (!l || !l.selected) return;
      const k = l.url || l.name || '';
      if (k) out.links[k] = 1;
    });
    return out;
  }

  function applyPostSelection(post, sel) {
    if (!post) return;
    const files = (sel && sel.files) || {};
    const links = (sel && sel.links) || {};
    (post.files || []).forEach((f) => {
      if (!f) return;
      const k = f.name || f.url || '';
      f.selected = !!(k && files[k]);
    });
    (post.links || []).forEach((l) => {
      if (!l) return;
      const k = l.url || l.name || '';
      l.selected = !!(k && links[k]);
    });
  }

  function findCreatorPost(service, userId, postId) {
    if (!service || !userId || !postId) return null;
    const match = (c) => {
      if (!c || c.service !== service || c.userId !== userId) return null;
      return (c.posts || []).find((p) => String(p.id) === String(postId)) || null;
    };
    const direct = match(state.creator);
    if (direct) return direct;
    const keys = Object.keys(state.creatorCache);
    for (let i = 0; i < keys.length; i += 1) {
      const entry = state.creatorCache[keys[i]];
      const hit = entry && entry.creator ? match(entry.creator) : null;
      if (hit) return hit;
    }
    return null;
  }

  function syncSelectionToCreator(service, userId, postId, sel) {
    if (!sel || !postId) return false;
    let hit = false;
    const applyTo = (c) => {
      if (!c || c.service !== service || c.userId !== userId) return;
      const target = (c.posts || []).find((p) => String(p.id) === String(postId));
      if (!target) return;
      applyPostSelection(target, sel);
      hit = true;
    };
    applyTo(state.creator);
    Object.keys(state.creatorCache).forEach((k) => {
      const entry = state.creatorCache[k];
      if (entry && entry.creator) applyTo(entry.creator);
    });
    return hit;
  }

  function cachePost(post) {
    if (!post || post.status !== 'ready') return;
    const k = postKey(post.service, post.userId, post.postId);
    state.postCache[k] = post;
    const keys = Object.keys(state.postCache);
    if (keys.length > MAX_CACHE) delete state.postCache[keys[0]];
  }

  function creatorCacheKey(service, userId, offset) {
    return creatorKey(service, userId) + '@' + (offset || 0);
  }

  function cacheCreator(creator, scrollTop, splitKey) {
    if (!creator || creator.status !== 'ready') return;
    const k = creatorCacheKey(creator.service, creator.userId, creator.offset || 0);
    state.creatorCache[k] = {
      creator: creator,
      scrollTop: typeof scrollTop === 'number' ? scrollTop : 0,
      splitKey: typeof splitKey === 'string' ? splitKey : (state.splitKey || ''),
    };
    const keys = Object.keys(state.creatorCache);
    if (keys.length > MAX_CACHE) delete state.creatorCache[keys[0]];
  }

  function domMatchesRoute(key) {
    return !!key && state.pageRouteKey === key;
  }

  async function loadPost(service, userId, postId, opts) {
    opts = opts || {};
    const token = ++state.loadSeq;
    const pk = postKey(service, userId, postId);
    const allowDom = opts.allowDom !== undefined ? !!opts.allowDom : domMatchesRoute(pk);
    const artistHint = opts.artist || artistNameFor(service, userId) || '';
    state.post = {
      type: 'post', service: service, userId: userId, postId: postId,
      status: 'loading', error: '', title: '', artist: artistHint, artistAvatar: avatarFor(service, userId),
      published: '', content: '', files: [], links: [], next: '', prev: '',
      sourceUrl: postPageUrl(service, userId, postId), originCreator: opts.originCreator || null,
    };
    state.postFilter = 'all';
    state.postQuery = '';
    state.contentExpanded = false;
    state.splitKey = '';
    render();
    let raw = null;
    let apiErr = null;
    try {
      raw = await apiGet('/api/v1/' + service + '/user/' + userId + '/post/' + postId);
    } catch (e) {
      apiErr = e;
    }
    if (token !== state.loadSeq) return;
    let domInfo = allowDom ? parsePostDom() : null;
    if (allowDom && !raw && (!domInfo.files || !domInfo.files.length)) {
      await sleep(700);
      if (token !== state.loadSeq) return;
      domInfo = parsePostDom();
    }
    const selection = opts.selection || null;
    if (raw) {
      const post = normalizePost(raw, { service: service, userId: userId, postId: postId, artist: artistHint, originCreator: opts.originCreator || null }, domInfo);
      if (selection) applyPostSelection(post, selection);
      state.post = post;
      cachePost(post);
      const domAvatar = (domInfo && domInfo.avatar) || '';
      if (post.artist || domAvatar) {
        const cached = state.artistCache[creatorKey(service, userId)];
        rememberArtist(service, userId, post.artist, domAvatar || (cached ? cached.avatar : ''));
      }
      post.artistAvatar = avatarFor(service, userId);
      log('info', 'post-loaded', '帖子：' + post.title, { id: postId, files: post.files.length, links: post.links.length, artist: post.artist, fromDom: false, domUsed: !!domInfo });
    } else {
      const domPost = allowDom ? normalizePost(null, { service: service, userId: userId, postId: postId, artist: artistHint, originCreator: opts.originCreator || null }, domInfo) : null;
      if (domPost && (domPost.files.length || domPost.links.length)) {
        if (selection) applyPostSelection(domPost, selection);
        state.post = domPost;
        cachePost(domPost);
        if (domPost.artist || (domInfo && domInfo.avatar)) rememberArtist(service, userId, domPost.artist, (domInfo && domInfo.avatar) || '');
        domPost.artistAvatar = avatarFor(service, userId);
        log('warn', 'post-loaded', '接口失败，使用页面数据：' + domPost.title, { id: postId, files: domPost.files.length, links: domPost.links.length, error: apiErr ? apiErr.message : '' });
        toast(t('workDomFallback'), 'info');
      } else {
        state.post.status = 'error';
        state.post.error = apiErr ? apiErr.message : t('errUnknown');
        state.post.title = (domPost && domPost.title) || t('untitled');
        state.post.artist = (domPost && domPost.artist) || artistHint;
        log('error', 'post-error', '读取帖子失败：' + postId, { error: state.post.error });
      }
    }
    render();
  }

  function creatorTotal(c) {
    if (!c) return 0;
    if (c.total) return c.total;
    const loaded = (c.offset || 0) + (c.fetched || 0);
    return loaded + (c.hasMore ? CREATOR_PAGE_SIZE : 0);
  }

  function creatorRangeLoaded(c) {
    return (c.offset || 0) + (c.fetched || 0);
  }

  async function loadCreator(service, userId, opts) {
    opts = opts || {};
    const offset = Math.max(0, parseInt(opts.offset || 0, 10) || 0);
    const token = ++state.loadSeq;
    const ck = creatorKey(service, userId);
    const allowDom = opts.allowDom !== undefined ? !!opts.allowDom : domMatchesRoute(ck);
    const cachedArtist = state.artistCache[ck] || {};
    const meta = allowDom ? parseCreatorMetaDom() : { name: '', avatar: '', total: null };
    state.creator = {
      type: 'creator', service: service, userId: userId, status: 'loading', error: '',
      name: meta.name || cachedArtist.name || artistNameFor(service, userId) || '',
      avatar: meta.avatar || cachedArtist.avatar || '',
      total: meta.total,
      offset: offset, fetched: 0, hasMore: false, posts: [], loadingMore: false,
      loadingAll: false, loadAllCancel: false, loadAllError: '', loadAllMode: '', loadAllRange: null,
    };
    state.creatorFilter = 'all';
    state.creatorQuery = '';
    state.creatorRangeA = '';
    state.creatorRangeB = '';
    state.splitKey = '';
    render();
    let list = null;
    let apiErr = null;
    try {
      list = await apiGet('/api/v1/' + service + '/user/' + userId + '?o=' + offset);
    } catch (e) {
      apiErr = e;
    }
    if (token !== state.loadSeq) return;
    const c = state.creator;
    if (allowDom) {
      const meta2 = parseCreatorMetaDom();
      if (meta2.name) c.name = meta2.name;
      if (meta2.avatar) c.avatar = meta2.avatar;
      if (meta2.total !== null) c.total = meta2.total;
    }
    if (Array.isArray(list)) {
      c.posts = list.map((p) => normalizeCreatorPost(p, { service: service, userId: userId }));
      c.fetched = list.length;
      c.hasMore = list.length >= CREATOR_PAGE_SIZE;
      if (c.total && offset + c.fetched >= c.total) c.hasMore = false;
      c.status = 'ready';
    } else {
      const domPosts = allowDom ? parseCreatorDom(service, userId) : [];
      if (domPosts.length) {
        c.posts = domPosts;
        c.fetched = domPosts.length;
        c.hasMore = false;
        c.status = 'ready';
        log('warn', 'creator-loaded', '接口失败，使用页面数据：' + c.name, { posts: c.posts.length, error: apiErr ? apiErr.message : '' });
        toast(t('workDomFallback'), 'info');
      } else {
        c.status = 'error';
        c.error = apiErr ? apiErr.message : t('errUnknown');
        log('error', 'creator-error', '读取创作者失败：' + service + '/' + userId, { error: c.error });
      }
    }
    if (!c.name) c.name = serviceLabel(service) + ' · ' + userId;
    if (c.status === 'ready') {
      const av = rememberArtist(service, userId, c.name, c.avatar || '');
      c.avatar = av.avatar || c.avatar || defaultAvatarUrl(service, userId);
      if (opts.selection && opts.selection.postId) {
        const target = c.posts.find((p) => String(p.id) === String(opts.selection.postId));
        if (target) applyPostSelection(target, opts.selection.sel);
      }
      if (opts.splitKey && c.posts.some((p) => 'post:' + p.id === opts.splitKey)) {
        state.splitKey = opts.splitKey;
        state.splitScrollToActive = true;
      }
      cacheCreator(c, 0);
      log('info', 'creator-loaded', '创作者：' + c.name, { posts: c.posts.length, offset: offset, hasMore: c.hasMore, total: c.total, domUsed: allowDom });
    }
    render();
  }

  function mergeCreatorPosts(c, arr) {
    const seen = {};
    c.posts.forEach((p) => { seen[p.id] = 1; });
    let added = 0;
    arr.forEach((raw) => {
      const p = normalizeCreatorPost(raw, { service: c.service, userId: c.userId });
      if (!p.id || seen[p.id]) return;
      seen[p.id] = 1;
      c.posts.push(p);
      added += 1;
    });
    return added;
  }

  async function loadMoreCreator() {
    const c = state.creator;
    if (!c || c.status !== 'ready' || c.loadingMore || c.loadingAll || !c.hasMore) return;
    c.loadingMore = true;
    c.loadAllError = '';
    render();
    try {
      const offset = creatorRangeLoaded(c);
      const list = await apiGet('/api/v1/' + c.service + '/user/' + c.userId + '?o=' + offset);
      if (state.creator !== c) return;
      const arr = Array.isArray(list) ? list : [];
      const added = mergeCreatorPosts(c, arr);
      c.fetched = (c.fetched || 0) + arr.length;
      c.hasMore = arr.length >= CREATOR_PAGE_SIZE && added > 0;
      if (c.total && creatorRangeLoaded(c) >= c.total) c.hasMore = false;
      c.loadingMore = false;
      state.creatorRangeA = '';
      state.creatorRangeB = '';
      cacheCreator(c, 0);
      log('info', 'creator-more', '加载更多帖子：+' + added, { offset: creatorRangeLoaded(c), total: c.posts.length, hasMore: c.hasMore });
      render();
    } catch (e) {
      if (state.creator !== c) return;
      c.loadingMore = false;
      const msg = (e && e.message) || t('errUnknown');
      log('error', 'creator-more', '加载更多失败：' + msg, { offset: creatorRangeLoaded(c) });
      toast(t('workLoadError') + '：' + msg, 'error');
      render();
    }
  }

  async function loadAllCreatorPosts() {
    const c = state.creator;
    if (!c || c.status !== 'ready' || c.loadingAll || c.loadingMore) return;
    if (!c.hasMore && !(c.offset || 0)) return;
    c.loadingAll = true;
    c.loadAllCancel = false;
    c.loadAllError = '';
    c.loadAllMode = 'all';
    c.loadAllRange = null;
    render();
    const existing = c.posts.slice();
    const existingIds = {};
    existing.forEach((p) => { existingIds[p.id] = 1; });
    const totalKnown = !!c.total;
    const total = creatorTotal(c);
    const collected = [];
    const seen = {};
    let offset = 0;
    let hasMore = true;
    let pages = 0;
    let lastRender = Date.now();
    const applyMerged = () => {
      const merged = collected.slice();
      existing.forEach((p) => { if (!seen[p.id]) merged.push(p); });
      c.posts = merged;
      c.offset = 0;
      c.fetched = merged.length;
    };
    try {
      while (state.creator === c && !c.loadAllCancel && hasMore) {
        if (totalKnown && offset >= total) { hasMore = false; break; }
        const list = await apiGet('/api/v1/' + c.service + '/user/' + c.userId + '?o=' + offset);
        if (state.creator !== c) return;
        if (c.loadAllCancel) break;
        const arr = Array.isArray(list) ? list : [];
        arr.forEach((raw) => {
          const p = normalizeCreatorPost(raw, { service: c.service, userId: c.userId });
          if (!p.id || seen[p.id]) return;
          seen[p.id] = 1;
          collected.push(p);
        });
        offset += arr.length;
        pages += 1;
        hasMore = arr.length >= CREATOR_PAGE_SIZE;
        if (totalKnown && offset >= total) hasMore = false;
        applyMerged();
        log('info', 'creator-load-all', '批量加载帖子：' + collected.length, { offset: offset, total: c.posts.length, hasMore: hasMore });
        const now = Date.now();
        if (now - lastRender >= 450 || pages % 3 === 0) {
          render();
          lastRender = now;
        }
        if (hasMore && state.creator === c && !c.loadAllCancel) await sleep(200);
      }
    } catch (e) {
      if (state.creator !== c) return;
      const msg = (e && e.message) || t('errUnknown');
      c.loadAllError = msg;
      log('error', 'creator-load-all', '批量加载失败：' + msg, { offset: offset });
      toast(t('workLoadError') + '：' + msg, 'error');
    }
    if (state.creator !== c) return;
    const cancelled = !!c.loadAllCancel;
    c.loadingAll = false;
    c.loadAllCancel = false;
    c.loadAllMode = '';
    c.loadAllRange = null;
    c.offset = 0;
    c.fetched = c.posts.length;
    c.hasMore = c.loadAllError ? hasMore : (cancelled ? true : hasMore);
    if (!c.loadAllError && c.total && c.fetched >= c.total) c.hasMore = false;
    if (!c.loadAllError) {
      state.creatorRangeA = '';
      state.creatorRangeB = '';
      cacheCreator(c, 0);
      let added = 0;
      c.posts.forEach((p) => { if (!existingIds[p.id]) added += 1; });
      if (cancelled) toast(t('workLoadAllCancelled', { n: added }), 'info');
      else if (added > 0) toast(t('workLoadAllDone', { n: added }), 'success');
    }
    render();
  }

  async function loadCreatorRange(aRaw, bRaw) {
    const c = state.creator;
    if (!c || c.status !== 'ready' || c.loadingAll || c.loadingMore) return;
    const totalKnown = !!c.total;
    const total = creatorTotal(c);
    const loadedEnd = creatorRangeLoaded(c);
    const defaultB = totalKnown ? Math.min(total, loadedEnd + CREATOR_PAGE_SIZE) : loadedEnd + CREATOR_PAGE_SIZE;
    let A = parseInt(aRaw, 10);
    let B = parseInt(bRaw, 10);
    if (!isFinite(A) || A < 1) A = (c.offset || 0) + 1;
    if (!isFinite(B) || B < 1) B = defaultB;
    A = Math.floor(A);
    B = Math.floor(B);
    if (A > B) { const tmp = A; A = B; B = tmp; }
    if (totalKnown) {
      A = Math.min(A, total);
      B = Math.min(B, total);
    }
    if (A < 1) A = 1;
    if (B < A) B = A;
    state.creatorRangeA = String(A);
    state.creatorRangeB = String(B);
    const pageStart = Math.floor((A - 1) / CREATOR_PAGE_SIZE) * CREATOR_PAGE_SIZE;
    const pageEnd = Math.floor((B - 1) / CREATOR_PAGE_SIZE) * CREATOR_PAGE_SIZE;
    if ((c.offset || 0) === 0 && A === 1 && loadedEnd >= B) {
      toast(t('workRangeAlreadyLoaded', { n: B }), 'info');
      render();
      return;
    }
    c.loadingAll = true;
    c.loadAllCancel = false;
    c.loadAllError = '';
    c.loadAllMode = 'range';
    c.loadAllRange = { a: A, b: B, pageStart: pageStart, pageEnd: pageEnd, loaded: 0 };
    render();
    const existingIds = {};
    c.posts.forEach((p) => { existingIds[p.id] = 1; });
    const collected = [];
    const seen = {};
    let offset = pageStart;
    let pages = 0;
    let lastFull = false;
    let applied = false;
    let lastRender = Date.now();
    const applyRange = () => {
      applied = true;
      c.posts = collected.slice();
      c.offset = pageStart;
      c.fetched = collected.length;
      if (c.loadAllRange) c.loadAllRange.loaded = collected.length;
    };
    try {
      while (state.creator === c && !c.loadAllCancel && offset <= pageEnd) {
        if (totalKnown && offset >= total) break;
        const list = await apiGet('/api/v1/' + c.service + '/user/' + c.userId + '?o=' + offset);
        if (state.creator !== c) return;
        if (c.loadAllCancel) break;
        const arr = Array.isArray(list) ? list : [];
        arr.forEach((raw) => {
          const p = normalizeCreatorPost(raw, { service: c.service, userId: c.userId });
          if (!p.id || seen[p.id]) return;
          seen[p.id] = 1;
          collected.push(p);
        });
        offset += arr.length;
        pages += 1;
        lastFull = arr.length >= CREATOR_PAGE_SIZE;
        applyRange();
        log('info', 'creator-load-range', '按范围加载帖子：' + collected.length, { from: A, to: B, offset: offset, total: c.posts.length });
        const now = Date.now();
        if (now - lastRender >= 450 || pages % 3 === 0) {
          render();
          lastRender = now;
        }
        if (!lastFull) break;
        if (offset <= pageEnd && state.creator === c && !c.loadAllCancel) await sleep(200);
      }
    } catch (e) {
      if (state.creator !== c) return;
      const msg = (e && e.message) || t('errUnknown');
      c.loadAllError = msg;
      log('error', 'creator-load-range', '按范围加载失败：' + msg, { from: A, to: B, offset: offset });
      toast(t('workLoadError') + '：' + msg, 'error');
    }
    if (state.creator !== c) return;
    const cancelled = !!c.loadAllCancel;
    c.loadingAll = false;
    c.loadAllCancel = false;
    c.loadAllMode = '';
    c.loadAllRange = null;
    if (applied) applyRange();
    if (!c.loadAllError) {
      const loadedNow = (c.offset || 0) + c.posts.length;
      c.hasMore = cancelled ? true : (totalKnown ? loadedNow < total : lastFull);
      state.creatorRangeA = '';
      state.creatorRangeB = '';
      cacheCreator(c, 0);
      let added = 0;
      c.posts.forEach((p) => { if (!existingIds[p.id]) added += 1; });
      if (cancelled) toast(t('workLoadRangeCancelled', { n: added }), 'info');
      else if (c.posts.length) toast(t('workLoadRangeDone', { start: (c.offset || 0) + 1, end: (c.offset || 0) + c.posts.length }), 'success');
    } else if (applied) {
      c.hasMore = true;
    }
    render();
  }

  function loadCreatorRangeFromInputs() {
    const c = state.creator;
    if (!c || c.status !== 'ready' || c.loadingAll || c.loadingMore) return;
    const aEl = els ? els.shadow.querySelector('[data-input="creator-range-a"]') : null;
    const bEl = els ? els.shadow.querySelector('[data-input="creator-range-b"]') : null;
    const aRaw = aEl ? aEl.value : state.creatorRangeA;
    const bRaw = bEl ? bEl.value : state.creatorRangeB;
    loadCreatorRange(aRaw, bRaw);
  }

  // ---------------------------------------------------------------------------
  // Filename template + download engine
  // ---------------------------------------------------------------------------

  function datePart(value) {
    if (typeof value === 'number' && isFinite(value)) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }
    const s = String(value || '').trim();
    if (!s) return '';
    const m = /^(\d{4}-\d{2}-\d{2})/.exec(s);
    return m ? m[1] : '';
  }

  function formatFilename(task) {
    const original = String(task.name || 'file');
    const ext = extOf(original);
    const mode = state.settings.templateMode === 'custom' ? 'custom' : 'default';
    if (mode === 'default') {
      let out = sanitizeFilename(original);
      if (!out) out = 'file' + (ext ? '.' + ext : '');
      if (ext && !new RegExp('\\.' + escapeRegExp(ext) + '$', 'i').test(out)) out += '.' + ext;
      return out;
    }
    const tpl = String(state.settings.template || DEFAULT_SETTINGS.template);
    const values = {
      artist: task.artist || t('unknownArtist'),
      user_id: task.userId || '',
      service: task.service || '',
      post_id: task.postId || '',
      title: task.title || '',
      page: String(task.page || 1),
      name: original,
      ext: ext || '',
      date: datePart(task.published),
    };
    let out = tpl.replace(/\{([a-z_]+)\}/gi, (m, k) => {
      const key = k.toLowerCase();
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : m;
    });
    out = sanitizeFilename(out);
    if (!out) out = sanitizeFilename(baseNameOf(original)) || 'file';
    if (ext && !new RegExp('\\.' + escapeRegExp(ext) + '$', 'i').test(out)) out += '.' + ext;
    return out;
  }

  function refreshPendingFilenames() {
    let changed = false;
    state.queue.forEach((task) => {
      if (task.status !== 'queued' && task.status !== 'paused') return;
      const next = uniqueFilename(formatFilename(task), task.id);
      if (next !== task.filename) {
        task.filename = next;
        changed = true;
      }
    });
    if (changed) saveQueueNow();
    return changed;
  }

  let templateRefreshTimer = 0;
  function scheduleTemplateRefresh() {
    clearTimeout(templateRefreshTimer);
    templateRefreshTimer = setTimeout(() => {
      refreshPendingFilenames();
      if (state.view === 'manager' || state.view === 'queue') renderView();
    }, 250);
  }

  function uniqueFilename(name, ignoreId) {
    const used = {};
    state.queue.forEach((task) => {
      if (task.id !== ignoreId && task.status !== 'canceled' && task.filename) {
        used[task.filename.toLowerCase()] = 1;
      }
    });
    if (!used[name.toLowerCase()]) return name;
    const ext = extOf(name);
    const base = ext ? name.slice(0, -(ext.length + 1)) : name;
    for (let i = 2; i < 10000; i += 1) {
      const candidate = base + ' (' + i + ')' + (ext ? '.' + ext : '');
      if (!used[candidate.toLowerCase()]) return candidate;
    }
    return base + ' (' + Date.now() + ')' + (ext ? '.' + ext : '');
  }

  function makeTask(file, ctx) {
    const task = {
      id: uid('t'),
      url: file.url,
      altUrl: file.altUrl || '',
      name: file.name || 'file',
      kind: file.kind || kindOf(file.name),
      service: ctx.service || '',
      userId: ctx.userId || '',
      postId: ctx.postId || '',
      title: ctx.title || '',
      artist: ctx.artist || '',
      published: ctx.published || '',
      page: file.page || 1,
      thumb: file.thumb || '',
      sourceUrl: ctx.sourceUrl || '',
      filename: '',
      status: 'queued',
      loaded: 0,
      total: 0,
      speed: 0,
      error: '',
      mode: '',
      createdAt: Date.now(),
      finishedAt: 0,
    };
    task.filename = uniqueFilename(formatFilename(task), task.id);
    return task;
  }

  function enqueueFiles(files, ctx) {
    const list = (files || []).filter((f) => f && f.url);
    if (!list.length) return 0;
    list.forEach((f) => {
      state.queue.push(makeTask(f, ctx));
    });
    log('info', 'enqueue', '加入队列：' + list.length + ' 个文件', { count: list.length, postId: ctx.postId || '', first: list[0].name || '' });
    saveQueueNow();
    pump();
    renderBackground();
    updateLauncher();
    toast(t('queuedToast', { n: list.length }), 'success');
    return list.length;
  }

  function pump() {
    if (state.paused) return;
    const limit = clampConcurrency(state.settings.concurrency);
    while (activeTasks.size < limit) {
      let next = null;
      for (let i = 0; i < state.queue.length; i += 1) {
        if (state.queue[i].status === 'queued') { next = state.queue[i]; break; }
      }
      if (!next) break;
      runTask(next);
    }
  }

  function isNotFoundError(err) {
    return !!err && (err.status === 404 || /404/.test(String(err.message || '')));
  }

  function downloadWithGM(task, hooks) {
    return new Promise((resolve, reject) => {
      if (typeof GM_download !== 'function') {
        log('warn', 'gm-call', 'GM_download 不可用');
        reject(new Error(t('errNoGm')));
        return;
      }
      let settled = false;
      let handle = null;
      let lastProgressLog = 0;
      const finish = (fn, value) => { if (settled) return; settled = true; fn(value); };
      log('info', 'gm-call', 'GM_download 调用：' + task.filename, { url: task.url, name: task.filename, saveAs: false });
      try {
        handle = GM_download({
          url: task.url,
          name: task.filename,
          saveAs: false,
          headers: { Referer: location.origin + '/' },
          onload: () => {
            log('info', 'gm-load', 'GM_download onload：' + task.filename);
            finish(resolve, { mode: 'gm', size: task.total || 0 });
          },
          onerror: (err) => {
            const reason = (err && (err.error || err.message)) || 'unknown';
            const details = err && err.details ? String(err.details) : '';
            log('error', 'gm-error', 'GM_download onerror：' + reason + (details ? ' (' + details + ')' : ''), { error: reason, details: details });
            finish(reject, new Error(t('errGmFailed', { reason: String(reason) + (details ? ' (' + details + ')' : '') })));
          },
          ontimeout: () => {
            log('error', 'gm-timeout', 'GM_download ontimeout：' + task.filename);
            finish(reject, new Error(t('errTimeout')));
          },
          onprogress: (ev) => {
            if (ev && typeof ev === 'object') {
              const now = Date.now();
              if (!lastProgressLog || now - lastProgressLog >= 1000) {
                lastProgressLog = now;
                log('debug', 'gm-progress', 'GM_download onprogress', { loaded: ev.loaded, total: ev.total, lengthComputable: ev.lengthComputable });
              }
              hooks.onProgress(ev.loaded || 0, ev.lengthComputable ? (ev.total || 0) : 0);
            } else {
              log('debug', 'gm-progress', 'GM_download onprogress（无事件对象）', { type: typeof ev });
            }
          },
        });
      } catch (e) {
        log('error', 'gm-error', 'GM_download 抛出异常：' + ((e && e.message) || String(e)));
        finish(reject, e);
      }
      hooks.setAbort(() => {
        try { if (handle && typeof handle.abort === 'function') handle.abort(); } catch (e) { /* ignore */ }
        log('warn', 'gm-abort', 'GM_download 中止：' + task.filename);
        finish(reject, new Error(t('errAborted')));
      });
    });
  }

  function saveBlob(blob, filename) {
    return new Promise((resolve, reject) => {
      let objectUrl = '';
      try {
        objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = filename;
        a.rel = 'noopener';
        a.style.display = 'none';
        (document.body || document.documentElement).appendChild(a);
        a.click();
        setTimeout(() => { try { a.remove(); } catch (e) { /* ignore */ } }, 1000);
        setTimeout(() => { try { URL.revokeObjectURL(objectUrl); } catch (e) { /* ignore */ } }, 120000);
        log('info', 'save-blob', '已触发浏览器保存：' + filename, { size: blob.size });
        resolve(true);
      } catch (e) {
        if (objectUrl) { try { URL.revokeObjectURL(objectUrl); } catch (e2) { /* ignore */ } }
        const reason = (e && e.message) || String(e);
        log('error', 'save-blob', '浏览器保存失败：' + reason, { filename: filename });
        reject(new Error(t('errSaveBlob', { reason: reason })));
      }
    });
  }

  function downloadWithXHR(task, hooks, url) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let req = null;
      let lastProgressLog = 0;
      const finish = (fn, value) => { if (settled) return; settled = true; fn(value); };
      log('info', 'xhr-call', 'GM_xmlhttpRequest 请求：' + task.filename, { url: url, responseType: 'blob' });
      try {
        req = gmXhr({
          method: 'GET',
          url: url,
          responseType: 'blob',
          timeout: 600000,
          headers: { Referer: location.origin + '/', Accept: '*/*' },
          onprogress: (ev) => {
            if (ev && typeof ev === 'object') {
              const now = Date.now();
              if (!lastProgressLog || now - lastProgressLog >= 1000) {
                lastProgressLog = now;
                log('debug', 'xhr-progress', 'GM_xmlhttpRequest onprogress', { loaded: ev.loaded, total: ev.total, lengthComputable: ev.lengthComputable });
              }
              hooks.onProgress(ev.loaded || 0, ev.lengthComputable ? (ev.total || 0) : 0);
            }
          },
          onload: (res) => {
            if (res.status < 200 || res.status >= 300) {
              const err = new Error(res.status === 404 ? t('errNotFound') : t('errHttp', { status: res.status }));
              err.status = res.status;
              log('error', 'xhr-load', 'GM_xmlhttpRequest HTTP ' + res.status, { status: res.status, url: url });
              finish(reject, err);
              return;
            }
            const blob = res.response;
            if (!blob || typeof blob.size !== 'number' || blob.size === 0) {
              log('error', 'xhr-load', 'GM_xmlhttpRequest 返回空文件', { status: res.status });
              finish(reject, new Error(t('errEmpty')));
              return;
            }
            log('info', 'xhr-load', 'GM_xmlhttpRequest 完成：HTTP ' + res.status, { status: res.status, size: blob.size, type: blob.type || '' });
            saveBlob(blob, task.filename).then(
              () => finish(resolve, { mode: 'xhr', size: blob.size }),
              (e) => finish(reject, e)
            );
          },
          onerror: (res) => {
            const status = res && res.status ? res.status : 0;
            const err = new Error(status ? t('errHttp', { status: status }) : t('errNetwork'));
            if (status) err.status = status;
            log('error', 'xhr-error', 'GM_xmlhttpRequest onerror', { status: status, url: url });
            finish(reject, err);
          },
          ontimeout: () => {
            log('error', 'xhr-timeout', 'GM_xmlhttpRequest ontimeout', { url: url });
            finish(reject, new Error(t('errTimeout')));
          },
          onabort: () => {
            log('warn', 'xhr-abort', 'GM_xmlhttpRequest onabort', { url: url });
            finish(reject, new Error(t('errAborted')));
          },
        });
      } catch (e) {
        log('error', 'xhr-error', 'GM_xmlhttpRequest 抛出异常：' + ((e && e.message) || String(e)));
        finish(reject, e);
      }
      hooks.setAbort(() => {
        try { if (req && typeof req.abort === 'function') req.abort(); } catch (e) { /* ignore */ }
        finish(reject, new Error(t('errAborted')));
      });
    });
  }

  function isTempExpiredError(e) {
    if (!e) return false;
    if (e.status === 403 || e.status === 410) return true;
    return /\b(403|410)\b/.test(String(e.message || e.error || e.details || ''));
  }

  async function refreshTempUrl(task) {
    if (!task || !task.service || !task.userId || !task.postId) return '';
    const data = await apiGet('/api/v1/' + task.service + '/user/' + task.userId + '/post/' + task.postId);
    const rawFiles = [];
    if (data && data.file && typeof data.file === 'object') rawFiles.push(data.file);
    if (data && Array.isArray(data.attachments)) data.attachments.forEach((a) => rawFiles.push(a));
    const want = String(task.name || '').trim();
    let hit = null;
    for (let i = 0; i < rawFiles.length; i += 1) {
      const f = rawFiles[i];
      if (!f || typeof f !== 'object') continue;
      const n = String(f.name || '').trim() || (typeof f.path === 'string' && f.path ? baseNameOf(f.path) : '');
      if (want && n === want) { hit = f; break; }
    }
    if (!hit) return '';
    const tempUrl = typeof hit.temp_url === 'string' ? hit.temp_url.trim() : '';
    if (tempUrl) return tempUrl;
    if (hit.server && hit.path) return buildFileUrl(hit.server, hit.path, want || hit.name || '');
    return '';
  }

  async function refreshTempTaskUrl(task, reason) {
    if (!task || !isTempUrl(task.url)) return false;
    if (!task.service || !task.userId || !task.postId) return false;
    try {
      const fresh = await refreshTempUrl(task);
      if (!fresh || fresh === task.url) return false;
      log('info', 'temp-refresh', '刷新临时链接：' + task.filename, { id: task.id, postId: task.postId, reason: reason || 'before-download' });
      task.url = fresh;
      saveQueueNow();
      return true;
    } catch (e) {
      log('warn', 'temp-refresh', '刷新临时链接失败：' + ((e && e.message) || String(e)), { id: task.id, postId: task.postId, reason: reason || 'before-download' });
      return false;
    }
  }

  async function runTask(task) {
    if (task.status !== 'queued') return;
    task.status = 'downloading';
    task.loaded = 0;
    task.total = 0;
    task.speed = 0;
    task.error = '';
    task.mode = '';
    task._lastT = 0;
    task._lastL = 0;
    task._lastPaint = 0;
    const ctrl = { aborted: false, abort: null };
    activeTasks.set(task.id, ctrl);
    onQueueChanged();
    const hooks = {
      onProgress: (loaded, total) => {
        if (ctrl.aborted) return;
        const now = Date.now();
        const l = Math.max(0, Number(loaded) || 0);
        if (total > 0) task.total = Number(total) || 0;
        task.loaded = l;
        if (task._lastT && now > task._lastT) {
          const dt = (now - task._lastT) / 1000;
          const inst = Math.max(0, (l - task._lastL) / dt);
          task.speed = task.speed ? task.speed * 0.65 + inst * 0.35 : inst;
        }
        task._lastT = now;
        task._lastL = l;
        if (now - task._lastPaint > 120) {
          task._lastPaint = now;
          paintTaskProgress(task);
        }
      },
      setAbort: (fn) => { ctrl.abort = fn; },
    };
    const mode = state.settings.downloadMode;
    const startedAt = Date.now();
    let result = null;
    let lastErr = null;
    const tryXhr = mode === 'auto' || mode === 'xhr';
    const tryGm = mode === 'auto' || mode === 'gm';
    log('info', 'task-start', '开始下载：' + task.filename, { id: task.id, mode: mode, url: task.url, filename: task.filename, postId: task.postId });
    if (isTempUrl(task.url)) await refreshTempTaskUrl(task, 'before-download');
    if (tryXhr) {
      try {
        result = await downloadWithXHR(task, hooks, task.url);
      } catch (e) {
        lastErr = e;
        if (!ctrl.aborted && isTempExpiredError(e) && await refreshTempTaskUrl(task, 'http-' + (e.status || 'expired'))) {
          try {
            result = await downloadWithXHR(task, hooks, task.url);
          } catch (e2) {
            lastErr = e2;
          }
        }
        if (!result && !ctrl.aborted && task.altUrl && task.altUrl !== task.url && isNotFoundError(e)) {
          log('warn', 'xhr-retry', '主地址 404，尝试备用地址', { altUrl: task.altUrl });
          try {
            result = await downloadWithXHR(task, hooks, task.altUrl);
          } catch (e2) {
            lastErr = e2;
          }
        }
      }
      if (!result && !ctrl.aborted && tryGm) {
        log('warn', 'fallback', 'GM_xmlhttpRequest 失败，回退 GM_download', { reason: (lastErr && lastErr.message) || '' });
        try {
          result = await downloadWithGM(task, hooks);
        } catch (e) {
          lastErr = e;
        }
      }
    } else if (tryGm) {
      try {
        result = await downloadWithGM(task, hooks);
      } catch (e) {
        lastErr = e;
        if (!ctrl.aborted && isTempExpiredError(e) && await refreshTempTaskUrl(task, 'gm-expired')) {
          try {
            result = await downloadWithGM(task, hooks);
          } catch (e2) {
            lastErr = e2;
          }
        }
      }
    }
    activeTasks.delete(task.id);
    if (ctrl.aborted) {
      task.speed = 0;
      log('info', 'task-abort', '任务已中止：' + task.filename, { id: task.id, status: task.status });
      onQueueChanged();
      pump();
      return;
    }
    if (result) {
      if (result.size) {
        task.loaded = result.size;
        task.total = result.size;
      } else if (task.total > 0) {
        task.loaded = task.total;
      }
      task.status = 'done';
      task.finishedAt = Date.now();
      task.speed = 0;
      task.mode = result.mode || '';
      log('success', 'task-done', '下载完成：' + task.filename, { id: task.id, mode: task.mode, size: task.loaded || 0, ms: Date.now() - startedAt });
      addHistory(task, 'done');
      toast(t('toastDone', { name: task.filename }), 'success');
    } else {
      task.status = 'error';
      task.finishedAt = Date.now();
      task.speed = 0;
      task.error = (lastErr && lastErr.message) || t('errUnknown');
      log('error', 'task-error', '下载失败：' + task.filename + ' · ' + task.error, { id: task.id, mode: mode, ms: Date.now() - startedAt });
      addHistory(task, 'error');
      toast(t('toastFailed', { name: task.filename, reason: task.error }), 'error');
    }
    onQueueChanged();
    pump();
  }

  function onQueueChanged() {
    saveQueueNow();
    renderBackground();
    updateLauncher();
  }

  function abortActive(id) {
    const ctrl = activeTasks.get(id);
    if (!ctrl) return;
    ctrl.aborted = true;
    try { if (typeof ctrl.abort === 'function') ctrl.abort(); } catch (e) { /* ignore */ }
    activeTasks.delete(id);
  }

  function pauseTask(id) {
    const task = state.queue.find((x) => x.id === id);
    if (!task) return;
    if (task.status === 'downloading') {
      task.status = 'paused';
      task.speed = 0;
      abortActive(id);
    } else if (task.status === 'queued') {
      task.status = 'paused';
    } else {
      return;
    }
    log('info', 'task-pause', '暂停任务：' + task.filename, { id: task.id });
    onQueueChanged();
    pump();
  }

  function resumeTask(id) {
    const task = state.queue.find((x) => x.id === id);
    if (!task) return;
    if (task.status !== 'paused' && task.status !== 'error' && task.status !== 'canceled') return;
    task.status = 'queued';
    task.error = '';
    task.loaded = 0;
    task.total = 0;
    task.speed = 0;
    log('info', 'task-resume', '继续任务：' + task.filename, { id: task.id });
    onQueueChanged();
    pump();
  }

  function cancelTask(id) {
    const task = state.queue.find((x) => x.id === id);
    if (!task) return;
    if (task.status === 'done' || task.status === 'error' || task.status === 'canceled') return;
    if (task.status === 'downloading') abortActive(id);
    task.status = 'canceled';
    task.speed = 0;
    log('info', 'task-cancel', '取消任务：' + task.filename, { id: task.id });
    onQueueChanged();
    pump();
  }

  function retryTask(id) {
    const task = state.queue.find((x) => x.id === id);
    if (!task) return;
    if (task.status === 'downloading' || task.status === 'queued') return;
    task.status = 'queued';
    task.error = '';
    task.loaded = 0;
    task.total = 0;
    task.speed = 0;
    log('info', 'task-retry', '重试任务：' + task.filename, { id: task.id });
    onQueueChanged();
    pump();
  }

  function removeTask(id) {
    const idx = state.queue.findIndex((x) => x.id === id);
    if (idx < 0) return;
    const task = state.queue[idx];
    if (task.status === 'downloading') abortActive(id);
    state.queue.splice(idx, 1);
    log('info', 'task-remove', '移除任务：' + task.filename, { id: task.id });
    onQueueChanged();
    pump();
  }

  function pauseAll() {
    state.paused = true;
    state.queue.forEach((task) => {
      if (task.status === 'queued') {
        task.status = 'paused';
      } else if (task.status === 'downloading') {
        task.status = 'paused';
        task.speed = 0;
        abortActive(task.id);
      }
    });
    log('info', 'queue-pause-all', '全部暂停');
    onQueueChanged();
  }

  function resumeAll() {
    state.paused = false;
    state.queue.forEach((task) => {
      if (task.status === 'paused') {
        task.status = 'queued';
        task.error = '';
        task.loaded = 0;
        task.total = 0;
        task.speed = 0;
      }
    });
    log('info', 'queue-resume-all', '全部继续');
    onQueueChanged();
    pump();
  }

  function clearFinishedTasks() {
    const before = state.queue.length;
    state.queue = state.queue.filter((task) => task.status !== 'done' && task.status !== 'canceled');
    log('info', 'queue-clear-finished', '清除已完成任务：' + (before - state.queue.length));
    onQueueChanged();
    saveQueueNow();
  }

  function clearQueue() {
    const before = state.queue.length;
    Array.from(activeTasks.keys()).forEach((id) => abortActive(id));
    state.queue = [];
    state.paused = false;
    log('info', 'queue-clear-all', '清空下载队列：' + before);
    saveQueueNow();
    renderBackground();
    updateLauncher();
    toast(t('queueCleared'), 'info');
  }

  // ---------------------------------------------------------------------------
  // History
  // ---------------------------------------------------------------------------

  function addHistory(task, status) {
    const rec = {
      id: uid('h'),
      time: Date.now(),
      filename: task.filename,
      name: task.name,
      size: task.loaded || task.total || 0,
      status: status,
      error: status === 'error' ? task.error : '',
      url: task.url,
      altUrl: task.altUrl || '',
      kind: task.kind,
      service: task.service,
      userId: task.userId,
      postId: task.postId,
      title: task.title,
      artist: task.artist,
      published: task.published || '',
      page: task.page,
      thumb: task.thumb || '',
      sourceUrl: task.sourceUrl,
    };
    state.history.unshift(rec);
    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
    saveHistoryNow();
  }

  function redownloadHistory(id) {
    const rec = state.history.find((h) => h.id === id);
    if (!rec) return;
    const task = makeTask(
      { url: rec.url, altUrl: rec.altUrl, name: rec.name, kind: rec.kind, page: rec.page, thumb: rec.thumb || '' },
      { service: rec.service, userId: rec.userId, postId: rec.postId, title: rec.title, artist: rec.artist, published: rec.published || '', sourceUrl: rec.sourceUrl }
    );
    state.queue.push(task);
    log('info', 'enqueue', '历史记录再次下载：' + task.filename, { count: 1, postId: rec.postId || '' });
    saveQueueNow();
    pump();
    renderBackground();
    updateLauncher();
    toast(t('historyRedownloadToast', { name: task.filename }), 'success');
  }

  function removeHistory(id) {
    state.history = state.history.filter((h) => h.id !== id);
    saveHistoryNow();
    renderBackground();
  }

  function clearHistory() {
    state.history = [];
    saveHistoryNow();
    renderBackground();
    toast(t('historyCleared'), 'info');
  }

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------

  function serializeTask(task) {
    const out = {};
    Object.keys(task).forEach((k) => {
      if (k.charAt(0) !== '_') out[k] = task[k];
    });
    return out;
  }

  function saveQueueNow() {
    clearTimeout(saveQueueTimer);
    saveQueueTimer = 0;
    storeSet(KEYS.queue, state.queue.map(serializeTask));
  }

  function saveQueueSoon() {
    clearTimeout(saveQueueTimer);
    saveQueueTimer = setTimeout(saveQueueNow, 250);
  }

  function saveHistoryNow() {
    clearTimeout(saveHistoryTimer);
    saveHistoryTimer = 0;
    storeSet(KEYS.history, state.history);
  }

  function saveHistorySoon() {
    clearTimeout(saveHistoryTimer);
    saveHistoryTimer = setTimeout(saveHistoryNow, 250);
  }

  function saveSettingsSoon() {
    clearTimeout(saveSettingsTimer);
    saveSettingsTimer = setTimeout(saveSettingsNow, 150);
  }

  function saveSettingsNow() {
    clearTimeout(saveSettingsTimer);
    saveSettingsTimer = 0;
    storeSet(KEYS.settings, state.settings);
  }

  function saveCartNow() {
    clearTimeout(saveCartTimer);
    saveCartTimer = 0;
    storeSet(KEYS.cart, state.cart);
  }

  function saveCartSoon() {
    clearTimeout(saveCartTimer);
    saveCartTimer = setTimeout(saveCartNow, 200);
  }

  function flushPendingSaves() {
    if (saveQueueTimer) saveQueueNow();
    if (saveHistoryTimer) saveHistoryNow();
    if (saveCartTimer) saveCartNow();
    if (saveSettingsTimer) saveSettingsNow();
    if (saveLogsTimer) saveLogsNow();
    if (saveArtistsTimer) saveArtistsNow();
  }

  function loadPersisted() {
    const s = storeGet(KEYS.settings, {});
    let migratedSettings = false;
    if (s && typeof s === 'object') {
      if (Number(s.templateRev) === DEFAULT_SETTINGS.templateRev) {
        if (typeof s.template === 'string' && s.template.trim()) state.settings.template = s.template.trim();
      } else {
        migratedSettings = true;
      }
      if (s.templateMode === 'custom' || s.templateMode === 'default') state.settings.templateMode = s.templateMode;
      if (s.concurrency !== undefined && isFinite(Number(s.concurrency))) state.settings.concurrency = clampConcurrency(Number(s.concurrency));
      if (s.lang === 'zh-CN' || s.lang === 'en') state.settings.lang = s.lang;
      if (s.theme === 'auto' || s.theme === 'light' || s.theme === 'dark') state.settings.theme = s.theme;
      if (s.downloadMode === 'auto' || s.downloadMode === 'gm' || s.downloadMode === 'xhr') state.settings.downloadMode = s.downloadMode;
      if (Number(s.viewModeRev) === DEFAULT_SETTINGS.viewModeRev) {
        if (s.viewMode === 'list' || s.viewMode === 'split') state.settings.viewMode = s.viewMode;
        else state.settings.viewMode = 'split';
      } else {
        state.settings.viewMode = 'split';
        migratedSettings = true;
      }
    }
    if (migratedSettings) storeSet(KEYS.settings, state.settings);
    lang = state.settings.lang;

    const artists = storeGet(KEYS.artists, {});
    if (artists && typeof artists === 'object') {
      Object.keys(artists).forEach((k) => {
        const a = artists[k];
        if (a && typeof a === 'object') state.artistCache[k] = { name: a.name || '', avatar: a.avatar || '' };
      });
    }

    const q = storeGet(KEYS.queue, []);
    state.queue = [];
    if (Array.isArray(q)) {
      q.forEach((x) => {
        if (!x || typeof x !== 'object' || !x.id || !x.url) return;
        const task = Object.assign({}, x);
        if (task.status === 'downloading' || task.status === 'queued') task.status = 'paused';
        if (task.status !== 'paused' && task.status !== 'done' && task.status !== 'error' && task.status !== 'canceled') task.status = 'paused';
        task.speed = 0;
        task.loaded = Number(task.loaded) || 0;
        task.total = Number(task.total) || 0;
        if (task.status === 'paused' || !task.filename) task.filename = uniqueFilename(formatFilename(task), task.id);
        state.queue.push(task);
      });
    }

    const h = storeGet(KEYS.history, []);
    if (Array.isArray(h)) {
      state.history = h.filter((x) => x && typeof x === 'object' && x.id && x.filename).slice(0, MAX_HISTORY);
    }

    const cart = storeGet(KEYS.cart, []);
    state.cart = [];
    if (Array.isArray(cart)) {
      const seen = {};
      cart.forEach((x) => {
        if (!x || typeof x !== 'object' || !x.url) return;
        const type = x.type === 'link' ? 'link' : 'file';
        const id = x.id || ((type === 'link' ? 'link:' : 'file:') + x.url);
        if (seen[id]) return;
        seen[id] = 1;
        state.cart.push({
          id: id,
          type: type,
          kind: type === 'link' ? 'link' : (x.kind || kindOf(x.name || '')),
          name: x.name || x.url,
          url: x.url,
          altUrl: x.altUrl || '',
          thumb: x.thumb || '',
          page: Number(x.page) || 1,
          host: x.host || '',
          provider: x.provider || '',
          providerLabel: x.providerLabel || '',
          linkSource: x.linkSource || x.source || 'content',
          service: x.service || '',
          userId: x.userId || '',
          postId: x.postId || '',
          postTitle: x.postTitle || x.title || '',
          artist: x.artist || '',
          published: x.published || '',
          sourceUrl: x.sourceUrl || '',
          addedAt: Number(x.addedAt) || Date.now(),
          selected: false,
        });
      });
    }

    const logs = storeGet(KEYS.logs, []);
    if (Array.isArray(logs)) {
      state.logs = logs.filter((x) => x && typeof x === 'object' && x.t).slice(-MAX_LOGS);
    }
  }

  // ---------------------------------------------------------------------------
  // UI: styles (Shadow DOM isolated)
  // ---------------------------------------------------------------------------

  const CSS = `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: block;
  pointer-events: none;
  color-scheme: light;
  --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans", "Helvetica Neue", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --bg-window: #ffffff;
  --bg-subtle: #f5f5f7;
  --bg-inset: #f0f0f3;
  --bg-hover: #e9e9ed;
  --bg-active: #dfdfe5;
  --border: #d2d2d7;
  --border-subtle: #e7e7ec;
  --border-strong: #aeaeb5;
  --text: #1d1d1f;
  --text-2: #515154;
  --text-3: #6e6e73;
  --accent: #0a66d8;
  --accent-hover: #0756b8;
  --accent-fill: #0a66d8;
  --accent-fill-hover: #0756b8;
  --on-accent: #ffffff;
  --accent-soft: #e8f2ff;
  --accent-soft-border: #b8d4fa;
  --success: #176b36;
  --success-bg: #e7f5eb;
  --warning: #7a4a00;
  --warning-bg: #fff2d6;
  --danger: #b42318;
  --danger-bg: #fdecea;
  --danger-fill: #b42318;
  --danger-fill-hover: #951a12;
  --thumb-bg: #ebebef;
  --seg-active: #ffffff;
  --overlay: rgba(0, 0, 0, 0.36);
  --focus: #0a66d8;
  --shadow-window: 0 16px 40px rgba(0, 0, 0, 0.14), 0 2px 6px rgba(0, 0, 0, 0.08);
  --shadow-dialog: 0 24px 64px rgba(0, 0, 0, 0.22), 0 2px 10px rgba(0, 0, 0, 0.1);
  --scroll-thumb: #b9b9c2;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 400;
  line-height: 1.45;
  text-align: start;
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
}

:host([data-theme="dark"]) {
  color-scheme: dark;
  --bg-window: #1c1c1e;
  --bg-subtle: #242426;
  --bg-inset: #151517;
  --bg-hover: #2c2c2f;
  --bg-active: #343438;
  --border: #3a3a3d;
  --border-subtle: #2b2b2e;
  --border-strong: #5c5c61;
  --text: #f5f5f7;
  --text-2: #c7c7cc;
  --text-3: #98989f;
  --accent: #6baeff;
  --accent-hover: #89c0ff;
  --accent-fill: #1769d2;
  --accent-fill-hover: #2a78df;
  --on-accent: #ffffff;
  --accent-soft: #142b46;
  --accent-soft-border: #27527e;
  --success: #6fd894;
  --success-bg: #153321;
  --warning: #f0c36b;
  --warning-bg: #3b2b12;
  --danger: #ff8f86;
  --danger-bg: #3a1b1a;
  --danger-fill: #b84038;
  --danger-fill-hover: #ca4a42;
  --thumb-bg: #151517;
  --seg-active: #353538;
  --overlay: rgba(0, 0, 0, 0.64);
  --focus: #6baeff;
  --shadow-window: 0 18px 46px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0, 0.28);
  --shadow-dialog: 0 28px 72px rgba(0, 0, 0, 0.62), 0 2px 10px rgba(0, 0, 0, 0.32);
  --scroll-thumb: #505057;
}

@media (prefers-color-scheme: dark) {
  :host(:not([data-theme="light"]):not([data-theme="dark"])) {
    color-scheme: dark;
    --bg-window: #1c1c1e;
    --bg-subtle: #242426;
    --bg-inset: #151517;
    --bg-hover: #2c2c2f;
    --bg-active: #343438;
    --border: #3a3a3d;
    --border-subtle: #2b2b2e;
    --border-strong: #5c5c61;
    --text: #f5f5f7;
    --text-2: #c7c7cc;
    --text-3: #98989f;
    --accent: #6baeff;
    --accent-hover: #89c0ff;
    --accent-fill: #1769d2;
    --accent-fill-hover: #2a78df;
    --on-accent: #ffffff;
    --accent-soft: #142b46;
    --accent-soft-border: #27527e;
    --success: #6fd894;
    --success-bg: #153321;
    --warning: #f0c36b;
    --warning-bg: #3b2b12;
    --danger: #ff8f86;
    --danger-bg: #3a1b1a;
    --danger-fill: #b84038;
    --danger-fill-hover: #ca4a42;
    --thumb-bg: #151517;
    --seg-active: #353538;
    --overlay: rgba(0, 0, 0, 0.64);
    --focus: #6baeff;
    --shadow-window: 0 18px 46px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0, 0.28);
    --shadow-dialog: 0 28px 72px rgba(0, 0, 0, 0.62), 0 2px 10px rgba(0, 0, 0, 0.32);
    --scroll-thumb: #505057;
  }
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

button,
input,
select,
textarea {
  margin: 0;
  color: inherit;
  font: inherit;
}

button {
  all: unset;
  appearance: none;
  -webkit-appearance: none;
  box-sizing: border-box;
}

a {
  color: var(--accent);
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

.sr-only {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: -1px !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}

.icon {
  display: inline-block;
  width: 16px;
  height: 16px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
  vertical-align: middle;
}

.icon.is-spinning {
  animation: pud-spin 1s linear infinite;
}

@keyframes pud-spin {
  to { transform: rotate(360deg); }
}

@keyframes pud-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes pud-rise-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Shared controls */

.btn,
.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.btn--md {
  height: 36px;
  padding: 0 14px;
  font-size: 12.5px;
  font-weight: 600;
}

.btn--sm {
  gap: 5px;
  height: 28px;
  padding: 0 8px;
  font-size: 11.5px;
}

.btn--primary {
  border-color: transparent;
  background: var(--accent-fill);
  color: var(--on-accent);
}

.btn--primary:hover:not(:disabled) {
  background: var(--accent-fill-hover);
}

.btn--primary:active:not(:disabled) {
  background: var(--accent-fill-hover);
  filter: brightness(0.94);
}

.btn--secondary {
  border-color: var(--border);
  background: var(--bg-window);
  color: var(--text);
}

.btn--secondary:hover:not(:disabled),
.btn--secondary[aria-expanded="true"] {
  border-color: var(--border-strong);
  background: var(--bg-hover);
}

.btn--subtle {
  border-color: var(--border);
  background: var(--bg-subtle);
  color: var(--text);
}

.btn--subtle:hover:not(:disabled) {
  border-color: var(--border-strong);
  background: var(--bg-hover);
}

.btn--secondary:active:not(:disabled),
.btn--subtle:active:not(:disabled) {
  background: var(--bg-active);
}

.btn--ghost {
  color: var(--text-2);
}

.btn--ghost:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text);
}

.btn--ghost:active:not(:disabled) {
  background: var(--bg-active);
  color: var(--text);
}

.btn--text {
  height: 28px;
  gap: 4px;
  padding: 0 6px;
  color: var(--accent);
  font-size: 11.5px;
  font-weight: 550;
}

.btn--text:hover:not(:disabled) {
  background: var(--accent-soft);
  color: var(--accent-hover);
}

.btn--danger {
  border-color: transparent;
  background: var(--danger-fill);
  color: #ffffff;
  font-weight: 600;
}

.btn--danger:hover:not(:disabled) {
  background: var(--danger-fill-hover);
}

.btn--danger-ghost {
  color: var(--danger);
}

.btn--danger-ghost:hover:not(:disabled) {
  background: var(--danger-bg);
  color: var(--danger);
}

.icon-button {
  width: 32px;
  height: 32px;
  padding: 0;
  color: var(--text-2);
}

.icon-button:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text);
}

.icon-button:active:not(:disabled) {
  background: var(--bg-active);
}

.icon-button--sm {
  width: 28px;
  height: 28px;
  border-radius: 6px;
}

.icon-button--sm .icon {
  width: 15px;
  height: 15px;
}

.btn:disabled,
.icon-button:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.btn:focus-visible,
.icon-button:focus-visible,
.nav-item:focus-visible,
.launcher:focus-visible,
.tab:focus-visible,
.media-button:focus-visible,
.post-thumb:focus-visible,
.lb-nav:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.btn.is-busy {
  pointer-events: none;
  opacity: 0.72;
}

.text-input,
.select-control,
.number-input {
  height: 32px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg-inset);
  color: var(--text);
  font-size: 12px;
  line-height: 1.2;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.text-input:hover,
.select-control:hover,
.number-input:hover {
  border-color: var(--border-strong);
}

.text-input:focus-visible,
.select-control:focus-visible,
.number-input:focus-visible,
.input-check:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.text-input,
.number-input {
  width: 100%;
  padding: 0 9px;
}

.text-input::placeholder,
.number-input::placeholder {
  color: var(--text-3);
  opacity: 1;
}

.select-control {
  appearance: none;
  -webkit-appearance: none;
  max-width: 100%;
  padding: 0 28px 0 9px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236E6E73' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 7px center;
  background-size: 14px;
  cursor: pointer;
}

.input-check {
  appearance: none;
  -webkit-appearance: none;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 16px;
  height: 16px;
  margin: 0;
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  background-color: var(--bg-window);
  background-position: center;
  background-repeat: no-repeat;
  background-size: 13px 13px;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.input-check:checked {
  border-color: var(--accent-fill);
  background-color: var(--accent-fill);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12 4.5 4.5L19 7'/%3E%3C/svg%3E");
}

.input-check:indeterminate {
  border-color: var(--accent-fill);
  background-color: var(--accent-fill);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.6' stroke-linecap='round'%3E%3Cpath d='M6 12h12'/%3E%3C/svg%3E");
}

.input-check:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.helper {
  margin: 0;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 1.5;
}

.mono {
  font-family: var(--font-mono);
}

.muted {
  color: var(--text-3);
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Launcher */

.launcher {
  position: absolute;
  right: 16px;
  bottom: 16px;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 32px);
  height: 42px;
  padding: 0 12px 0 8px;
  pointer-events: auto;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: var(--bg-window);
  color: var(--text);
  box-shadow: var(--shadow-window);
  cursor: pointer;
  transition: background-color 140ms ease, opacity 160ms ease, transform 160ms ease;
}

.launcher:hover {
  background: var(--bg-subtle);
}

.launcher:active {
  background: var(--bg-active);
}

.launcher.is-hidden {
  opacity: 0;
  pointer-events: none;
  transform: translateY(6px);
}

.brand-mark {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: var(--text);
  color: var(--bg-window);
}

.brand-mark .icon {
  width: 15px;
  height: 15px;
  stroke-width: 1.9;
}

.launcher-label {
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
}

.launcher-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--bg-inset);
  color: var(--text-2);
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.launcher-chip--accent {
  background: var(--accent-soft);
  color: var(--accent);
}

.launcher-chip--active {
  background: var(--success-bg);
  color: var(--success);
}

.launcher-chip .icon {
  width: 11px;
  height: 11px;
}

/* Backdrop + panel */

.backdrop {
  position: absolute;
  inset: 0;
  z-index: 15;
  pointer-events: auto;
  background: var(--overlay);
  animation: pud-fade-in 160ms ease;
}

.panel {
  position: absolute;
  top: 16px;
  right: 16px;
  bottom: 16px;
  z-index: 20;
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  width: min(1120px, calc(100% - 32px));
  overflow: hidden;
  pointer-events: auto;
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  background: var(--bg-window);
  color: var(--text);
  box-shadow: var(--shadow-dialog);
  outline: none;
  animation: pud-rise-in 180ms ease;
}

.sidebar {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-right: 1px solid var(--border-subtle);
  background: var(--bg-subtle);
}

.brand {
  display: flex;
  align-items: center;
  flex: none;
  gap: 9px;
  height: 56px;
  padding: 0 14px;
  border-bottom: 1px solid var(--border-subtle);
}

.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}

.brand-text strong {
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -0.015em;
}

.brand-text span {
  margin-top: 2px;
  overflow: hidden;
  color: var(--text-3);
  font-size: 9.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  padding: 10px 8px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  height: 34px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--text-2);
  font-size: 12.5px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
}

.nav-item:hover {
  background: var(--bg-hover);
  color: var(--text);
}

.nav-item:active {
  background: var(--bg-active);
}

.nav-item.is-active {
  border-color: var(--border-subtle);
  background: var(--bg-window);
  color: var(--text);
  font-weight: 650;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.07);
}

.nav-item.is-active .nav-icon {
  color: var(--accent);
}

.nav-icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 18px;
  height: 18px;
  color: var(--text-3);
}

.nav-icon .icon {
  width: 16px;
  height: 16px;
}

.nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-badge {
  display: inline-grid;
  place-items: center;
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--bg-inset);
  color: var(--text-2);
  font-size: 10px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.nav-item.is-active .nav-badge {
  background: var(--accent-soft);
  color: var(--accent);
}

.nav-badge--accent {
  background: var(--accent-fill);
  color: var(--on-accent);
}

.nav-item.is-active .nav-badge--accent {
  background: var(--accent-fill);
  color: var(--on-accent);
}

.sidebar-foot {
  display: flex;
  align-items: center;
  flex: none;
  gap: 8px;
  min-height: 48px;
  padding: 8px 10px 8px 14px;
  border-top: 1px solid var(--border-subtle);
}

.foot-status {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
}

.foot-status strong {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--text-2);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.foot-status span {
  overflow: hidden;
  color: var(--text-3);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.foot-dot {
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 50%;
  background: var(--text-3);
}

.foot-dot.is-active {
  background: var(--accent);
}

.foot-dot.is-paused {
  border-radius: 1px;
  background: var(--warning);
}

.foot-dot.is-done {
  background: var(--success);
}

.main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg-window);
}

.main-head {
  display: flex;
  align-items: center;
  flex: none;
  gap: 10px;
  min-height: 56px;
  padding: 8px 10px 8px 22px;
  border-bottom: 1px solid var(--border-subtle);
}

.main-heading {
  flex: 1;
  min-width: 0;
}

.main-title {
  margin: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 15px;
  font-weight: 650;
  line-height: 22px;
  letter-spacing: -0.012em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.main-sub {
  margin: 1px 0 0;
  overflow: hidden;
  color: var(--text-3);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.main-head-actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 6px;
}

.main-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--scroll-thumb) transparent;
  outline: none;
}

.main-scroll::-webkit-scrollbar,
.nav::-webkit-scrollbar,
.lb-canvas::-webkit-scrollbar,
.split-list::-webkit-scrollbar,
.split-detail::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.main-scroll::-webkit-scrollbar-thumb,
.nav::-webkit-scrollbar-thumb,
.lb-canvas::-webkit-scrollbar-thumb,
.split-list::-webkit-scrollbar-thumb,
.split-detail::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 8px;
  background: var(--scroll-thumb);
  background-clip: content-box;
}

.view {
  padding: 18px 22px 28px;
}

/* Common blocks */

.card {
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-window);
}

.card-pad {
  padding: 14px 16px;
}

.section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  margin-bottom: 8px;
}

.section-head h3 {
  margin: 0;
  color: var(--text);
  font-size: 12.5px;
  font-weight: 650;
  line-height: 18px;
}

.section-head .count {
  color: var(--text-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.section-head .spacer {
  flex: 1;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 21px;
  padding: 0 7px;
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 10.5px;
  font-weight: 550;
  line-height: 1;
  white-space: nowrap;
}

.chip--accent {
  border-color: var(--accent-soft-border);
  background: var(--accent-soft);
  color: var(--accent);
}

.chip--success {
  border-color: transparent;
  background: var(--success-bg);
  color: var(--success);
}

.chip--warning {
  border-color: transparent;
  background: var(--warning-bg);
  color: var(--warning);
}

.chip--danger {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.chip .icon {
  width: 11px;
  height: 11px;
}

.state-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 20px;
  padding: 0 7px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg-window);
  color: var(--text-2);
  font-size: 10px;
  font-weight: 550;
  line-height: 1;
  white-space: nowrap;
}

.state-pill::before {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--text-3);
  content: "";
}

.state-pill--active {
  border-color: var(--accent-soft-border);
  background: var(--accent-soft);
  color: var(--accent);
}

.state-pill--active::before {
  background: var(--accent);
}

.state-pill--done {
  border-color: transparent;
  background: var(--success-bg);
  color: var(--success);
}

.state-pill--done::before {
  background: var(--success);
}

.state-pill--error {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.state-pill--error::before {
  background: var(--danger);
}

.state-pill--paused {
  border-color: var(--border);
  color: var(--text-2);
}

.state-pill--paused::before {
  border-radius: 1px;
  background: var(--warning);
  box-shadow: 3px 0 0 var(--warning);
  transform: translateX(-1.5px);
}

.progress-track {
  position: relative;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--bg-inset);
}

.progress-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 180ms ease;
}

.progress-fill--done {
  background: var(--success);
}

.progress-fill--error {
  background: var(--danger);
}

.progress-fill--paused {
  background: var(--warning);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 320px;
  padding: 36px 24px;
  text-align: center;
}

.empty-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  margin-bottom: 13px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--text-3);
}

.empty-icon .icon {
  width: 21px;
  height: 21px;
}

.empty-state h3 {
  margin: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
  line-height: 20px;
}

.empty-state p {
  max-width: 360px;
  margin: 5px 0 0;
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 18px;
}

.empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 14px;
}

.banner {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 8px 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 11px;
  line-height: 16px;
}

.banner .icon {
  width: 14px;
  height: 14px;
  margin-top: 1px;
  flex: none;
}

.banner--info {
  border-color: var(--accent-soft-border);
  background: var(--accent-soft);
  color: var(--accent);
}

.banner--warning {
  border-color: transparent;
  background: var(--warning-bg);
  color: var(--warning);
}

.banner--danger {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.spinner {
  width: 15px;
  height: 15px;
  flex: none;
  border: 2px solid var(--border);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: pud-spin 0.8s linear infinite;
}

.loading-block {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 220px;
  color: var(--text-2);
  font-size: 12px;
}

/* Work view */

.work-head {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  padding: 14px 16px;
}

.work-avatar {
  position: relative;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  flex: none;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-inset);
  color: var(--text-3);
}

.work-avatar img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.work-avatar .icon {
  width: 22px;
  height: 22px;
}

.work-headinfo {
  flex: 1;
  min-width: 0;
}

.work-title {
  margin: 0;
  color: var(--text);
  font-size: 16px;
  font-weight: 650;
  line-height: 23px;
  letter-spacing: -0.012em;
  overflow-wrap: anywhere;
}

.work-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  margin-top: 6px;
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 17px;
}

.work-meta a {
  font-weight: 550;
}

.work-meta .dot {
  color: var(--border-strong);
}

.work-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  flex: none;
}

.work-content {
  margin: 0 16px 14px;
  padding-top: 11px;
  border-top: 1px solid var(--border-subtle);
  color: var(--text-2);
  font-size: 12px;
  line-height: 19px;
  overflow-wrap: anywhere;
}

.work-content p {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.work-content.is-expanded p {
  display: block;
  overflow: visible;
}

.work-content .btn {
  margin-top: 4px;
  margin-left: -6px;
}

.work-toolbar {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin: 0 -22px 14px;
  padding: 9px 22px;
  border-top: 1px solid var(--border-subtle);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-window);
}

.toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.toolbar-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
  min-width: 0;
}

.tab-list {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--bg-inset);
}

.tab {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--text-2);
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.tab:hover {
  background: var(--bg-hover);
  color: var(--text);
}

.tab[aria-selected="true"] {
  background: var(--seg-active);
  color: var(--text);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}

.tab-count {
  color: var(--text-3);
  font-size: 10.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.tab[aria-selected="true"] .tab-count {
  color: var(--text-2);
}

.selection-text {
  color: var(--text-2);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.selection-text strong {
  color: var(--text);
  font-weight: 650;
}

.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 13px 12px;
  align-items: start;
}

.art-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--bg-window);
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.art-card:hover {
  border-color: var(--border-strong);
}

.art-card.is-selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.media-button {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  padding: 0;
  overflow: hidden;
  border: 0;
  background: var(--thumb-bg);
  color: var(--text);
  cursor: zoom-in;
  transition: background-color 140ms ease;
}

.media-button:hover {
  background: var(--bg-hover);
}

.media-button img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.media-placeholder {
  position: absolute;
  inset: 0;
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-3);
  font-size: 10.5px;
}

.media-placeholder .icon {
  width: 26px;
  height: 26px;
}

.media-button.is-broken img,
.media-button.is-broken .play-badge {
  display: none;
}

.media-button.is-broken .media-placeholder {
  display: flex;
}

.play-badge {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.62);
  color: #ffffff;
  pointer-events: none;
}

.play-badge .icon {
  width: 13px;
  height: 13px;
  fill: currentColor;
  stroke: none;
  margin-left: 1px;
}

.card-select {
  position: absolute;
  top: 7px;
  left: 7px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.22);
  cursor: pointer;
}

.card-select input {
  appearance: none;
  -webkit-appearance: none;
  width: 20px;
  height: 20px;
  margin: 0;
  border: 1px solid rgba(29, 29, 31, 0.36);
  border-radius: 5px;
  background-color: #ffffff;
  background-position: center;
  background-repeat: no-repeat;
  background-size: 15px 15px;
  cursor: inherit;
}

.card-select input:checked {
  border-color: var(--accent-fill);
  background-color: var(--accent-fill);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12 4.5 4.5L19 7'/%3E%3C/svg%3E");
}

.card-select input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.card-caption {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 8px 9px 8px;
}

.card-title {
  overflow: hidden;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.card-meta .sep {
  color: var(--border-strong);
}

.card-status {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  font-weight: 600;
  white-space: nowrap;
}

.card-status--done { color: var(--success); }
.card-status--queue { color: var(--accent); }
.card-status--error { color: var(--danger); }

.card-status .icon {
  width: 11px;
  height: 11px;
}

/* Creator view */

.creator-head {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 14px 16px;
}

.creator-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
}

.creator-stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  margin-top: 6px;
  color: var(--text-2);
  font-size: 11.5px;
}

.creator-range {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
}

.creator-range-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.creator-range-info {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;
}

.creator-range-inputs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.creator-range-field {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}

.creator-range-suffix {
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}

.creator-range-num {
  width: 68px;
  height: 28px;
  padding: 0 6px;
  text-align: center;
  font-size: 12px;
}

.creator-range-done {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  color: var(--text-2);
  font-size: 12px;
}

.creator-range-progress {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 11.5px;
}

.creator-range-row .creator-range-progress {
  flex: 1 1 auto;
}

.creator-range-progress--error {
  color: var(--danger);
}

.creator-range-progress .btn {
  margin-left: auto;
}

.post-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.post-row {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-window);
  transition: border-color 140ms ease;
}

.post-row:hover {
  border-color: var(--border-strong);
}

.post-row.is-expanded {
  border-color: var(--border-strong);
}

.post-row-main {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
}

.post-check {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex: none;
  cursor: pointer;
}

.post-check input {
  width: 17px;
  height: 17px;
}

.post-thumb {
  position: relative;
  display: block;
  width: 86px;
  height: 64px;
  flex: none;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  background: var(--thumb-bg);
  cursor: pointer;
}

.post-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.post-thumb .media-placeholder {
  font-size: 0;
}

.post-thumb .media-placeholder .icon {
  width: 20px;
  height: 20px;
}

.post-thumb.is-broken img {
  display: none;
}

.post-thumb.is-broken .media-placeholder {
  display: flex;
}

.post-info {
  flex: 1;
  min-width: 0;
}

.post-title {
  margin: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  line-height: 19px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.post-title a {
  color: inherit;
}

.post-title a:hover {
  color: var(--accent);
  text-decoration: none;
}

.post-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 4px;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.post-actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 4px;
}

.post-files {
  padding: 8px 12px 10px 47px;
  border-top: 1px solid var(--border-subtle);
  background: var(--bg-subtle);
}

.post-files-empty {
  padding: 6px 0;
  color: var(--text-3);
  font-size: 11px;
}

.file-row {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 40px;
  padding: 4px 6px;
  border-radius: 7px;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.file-row:hover {
  background: var(--bg-hover);
}

.file-row + .file-row {
  margin-top: 2px;
}

.file-row-thumb {
  position: relative;
  width: 34px;
  height: 34px;
  flex: none;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: var(--thumb-bg);
}

.file-row-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.file-row-thumb.is-broken img {
  display: none;
}

.file-row-thumb .media-placeholder {
  display: none;
}

.file-row-thumb.is-broken .media-placeholder {
  display: flex;
}

.file-row-thumb .media-placeholder .icon {
  width: 15px;
  height: 15px;
}

.file-row-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-row-meta {
  flex: none;
  color: var(--text-3);
  font-size: 10.5px;
  white-space: nowrap;
}

.post-group + .post-group {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px dashed var(--border-subtle);
}

.post-group-head {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 6px 2px;
  color: var(--text-3);
  font-size: 10px;
  font-weight: 600;
  line-height: 15px;
}

.post-group-head .icon {
  width: 12px;
  height: 12px;
}

.post-group-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 15px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--bg-subtle);
  color: var(--text-3);
  font-size: 9.5px;
  font-weight: 600;
  line-height: 1;
}

.post-links {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px dashed var(--border-subtle);
}

.post-links-head {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 6px 2px;
  color: var(--text-3);
  font-size: 10px;
  font-weight: 600;
  line-height: 15px;
}

.post-links-head .icon {
  width: 12px;
  height: 12px;
}

.file-row--link {
  cursor: default;
  gap: 8px;
}

.file-row-link-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 1px solid var(--accent-soft-border);
  border-radius: 6px;
  background: var(--accent-soft);
  color: var(--accent);
}

.file-row-link-icon .icon {
  width: 15px;
  height: 15px;
}

.file-row-link-copy {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 1px;
}

.file-row-link-copy .file-row-name {
  flex: none;
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 600;
}

.file-row-url {
  overflow: hidden;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 9.5px;
  line-height: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-row-actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 2px;
}

.file-row-actions .btn {
  height: 26px;
  padding: 0 6px;
}

.load-more-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px 0 2px;
  color: var(--text-3);
  font-size: 11px;
}

.load-more-progress {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 11.5px;
}

/* Manager */

.manager-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: 14px 13px;
  align-items: start;
}

.manager-grid .media-button {
  aspect-ratio: 1 / 1;
}

.manager-grid .media-button img {
  object-fit: cover;
}

.manager-source {
  overflow: hidden;
  color: var(--text-3);
  font-size: 10px;
  line-height: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Download List (cart) */

.work-search {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.work-search .cart-search-box {
  flex: 1 1 auto;
  min-width: 0;
}

.work-search-count {
  flex: none;
  color: var(--text-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.cart-search {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 10px;
}

.cart-search-box {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
}

.cart-search-box > .icon {
  position: absolute;
  left: 10px;
  width: 14px;
  height: 14px;
  color: var(--text-3);
  pointer-events: none;
}

.cart-search-box .text-input {
  flex: 1;
  min-width: 0;
  height: 34px;
  padding-left: 30px;
  padding-right: 8px;
  font-size: 12px;
}

.cart-search-box .cart-search-clear {
  flex: none;
  height: 30px;
}

.cart-search-hint {
  margin: 0;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 15px;
}

.cart-search-error {
  margin: 0;
  padding: 5px 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 10.5px;
  line-height: 15px;
}

.cart-link-icon {
  position: relative;
  overflow: visible;
  margin-bottom: 8px;
}

.src-badge {
  position: absolute;
  left: 50%;
  bottom: -8px;
  transform: translateX(-50%);
  max-width: 46px;
  overflow: hidden;
  padding: 0 4px;
  border: 1px solid var(--bg-window);
  border-radius: 4px;
  background: var(--accent-fill);
  color: var(--on-accent);
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 600;
  line-height: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.src-badge:hover {
  background: var(--accent-fill-hover);
}

.cart-source-link,
.cart-source-text {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 16px;
  text-align: left;
}

.cart-source-link {
  color: var(--accent);
  cursor: pointer;
}

.cart-source-link:hover {
  text-decoration: underline;
}

.cart-source-link .icon,
.cart-source-text .icon {
  width: 11px;
  height: 11px;
}

.cart-source-link span,
.cart-source-text span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cart-row .item-meta {
  gap: 3px 6px;
}

.cart-card-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
}

.cart-card-actions .btn {
  height: 26px;
  padding: 0 7px;
  font-size: 10.5px;
}

.cart-card .manager-source {
  margin-top: 2px;
}

.file-row--link .item-check {
  margin-left: -2px;
}

.file-row--link.is-selected {
  background: var(--accent-soft);
}

.cart-work-filter {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cart-work-filter-label {
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: 4px;
  color: var(--text-2);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.cart-work-filter-label .icon {
  width: 13px;
  height: 13px;
}

.cart-work-filter .select-control {
  flex: 1 1 auto;
  min-width: 0;
  max-width: 520px;
}

.cart-work-filter-count {
  flex: none;
  color: var(--text-3);
  font-size: 10.5px;
  white-space: nowrap;
}

.cart-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cart-group {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-window);
}

.cart-group-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 42px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-subtle);
}

.cart-group.is-collapsed .cart-group-head {
  border-bottom: 0;
}

.cart-group-toggle {
  flex: none;
  width: 26px;
  height: 26px;
  padding: 0;
}

.cart-group-source {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11.5px;
  font-weight: 600;
}

.cart-group-count {
  flex: none;
  padding: 1px 6px;
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  background: var(--bg-window);
  color: var(--text-2);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  line-height: 16px;
  white-space: nowrap;
}

.cart-group-actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 4px;
}

.cart-group-actions .btn {
  height: 26px;
  padding: 0 7px;
  font-size: 10.5px;
}

.cart-group-body {
  padding: 10px;
}

/* Lightbox */

.lb-root {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  pointer-events: auto;
  background: rgba(0, 0, 0, 0.72);
  animation: pud-fade-in 140ms ease;
}

.lb-dialog {
  display: flex;
  flex-direction: column;
  width: min(1060px, 100%);
  height: min(840px, 100%);
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  background: var(--bg-window);
  color: var(--text);
  box-shadow: var(--shadow-dialog);
  outline: none;
}

.lb-head {
  display: flex;
  align-items: center;
  flex: none;
  gap: 8px;
  min-height: 46px;
  padding: 6px 8px 6px 14px;
  border-bottom: 1px solid var(--border);
}

.lb-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--text-3);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.055em;
  white-space: nowrap;
}

.lb-kicker .icon {
  width: 13px;
  height: 13px;
}

.lb-counter {
  color: var(--text);
  font-size: 11.5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.lb-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--text-2);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lb-canvas {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-height: 0;
  padding: 18px;
  overflow: hidden;
  overscroll-behavior: contain;
  background: var(--bg-inset);
}

.lb-canvas img {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 4px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.2);
  cursor: zoom-in;
}

.lb-canvas.is-zoomed {
  display: block;
  overflow: auto;
  text-align: center;
}

.lb-canvas.is-zoomed img {
  max-width: none;
  max-height: none;
  width: auto;
  height: auto;
  margin: 0 auto;
  cursor: zoom-out;
}

.lb-canvas video {
  display: block;
  max-width: 100%;
  max-height: 100%;
  border-radius: 4px;
  background: #000000;
  outline: none;
}

.lb-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 420px;
  padding: 24px;
  color: var(--text-2);
  font-size: 12px;
  text-align: center;
}

.lb-placeholder .icon {
  width: 34px;
  height: 34px;
  color: var(--text-3);
}

.lb-placeholder strong {
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 550;
  overflow-wrap: anywhere;
}

.lb-nav {
  position: absolute;
  top: 50%;
  z-index: 2;
  display: inline-grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-window);
  color: var(--text);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  transform: translateY(-50%);
  transition: background-color 140ms ease, opacity 140ms ease;
}

.lb-nav:hover:not(:disabled) {
  background: var(--bg-hover);
}

.lb-nav:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.lb-nav--prev { left: 12px; }
.lb-nav--next { right: 12px; }

.lb-foot {
  display: flex;
  align-items: center;
  flex: none;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding: 10px 14px;
  border-top: 1px solid var(--border);
  background: var(--bg-window);
}

.lb-copy {
  flex: 1;
  min-width: 180px;
}

.lb-copy strong {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lb-copy span {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--text-2);
  font-size: 10.5px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lb-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.lb-select {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 9px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg-window);
  color: var(--text);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.lb-select:hover {
  border-color: var(--border-strong);
  background: var(--bg-hover);
}

/* Queue */

.queue-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-bottom: 12px;
}

.queue-summary {
  flex: 1;
  min-width: 200px;
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
}

.queue-summary strong {
  color: var(--text);
  font-weight: 650;
}

.queue-banner {
  margin-bottom: 10px;
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-row {
  padding: 11px 13px 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-window);
  transition: border-color 140ms ease;
}

.task-row:hover {
  border-color: var(--border-strong);
}

.task-row[data-status="downloading"] {
  border-color: var(--accent-soft-border);
}

.task-row[data-status="error"] {
  border-color: var(--danger-bg);
}

.task-top {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.task-kind {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-2);
}

.task-kind .icon {
  width: 16px;
  height: 16px;
}

.task-copy {
  flex: 1;
  min-width: 0;
}

.task-name {
  overflow: hidden;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-source {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 7px;
  margin-top: 2px;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.task-source a {
  color: var(--text-2);
}

.task-source .dot {
  color: var(--border-strong);
}

.task-side {
  display: flex;
  align-items: center;
  flex: none;
  gap: 6px;
}

.task-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.task-actions .icon-button {
  width: 28px;
  height: 28px;
  border-radius: 6px;
}

.task-actions .icon-button .icon {
  width: 14px;
  height: 14px;
}

.task-progress {
  margin-top: 9px;
}

.task-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 3px 10px;
  margin-top: 6px;
  color: var(--text-2);
  font-size: 10.5px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}

.task-metrics strong {
  color: var(--text);
  font-weight: 650;
}

.task-metrics .task-error {
  color: var(--danger);
  overflow-wrap: anywhere;
}

.task-metrics .task-hint {
  color: var(--text-3);
}

/* History */

.history-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-bottom: 12px;
}

.history-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
}

.history-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 12px;
  background: var(--bg-window);
}

.history-row + .history-row {
  border-top: 1px solid var(--border-subtle);
}

.history-row:hover {
  background: var(--bg-subtle);
}

.history-thumb {
  position: relative;
  width: 40px;
  height: 40px;
  flex: none;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  background: var(--thumb-bg);
}

.history-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.history-thumb.is-broken img {
  display: none;
}

.history-thumb .media-placeholder {
  display: none;
}

.history-thumb.is-broken .media-placeholder {
  display: flex;
}

.history-thumb .media-placeholder .icon {
  width: 16px;
  height: 16px;
}

.history-time {
  flex: none;
  width: 104px;
  color: var(--text-3);
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  line-height: 16px;
}

.history-copy {
  flex: 1;
  min-width: 0;
}

.history-name {
  overflow: hidden;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 550;
  line-height: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-source {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 7px;
  margin-top: 1px;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.history-source a {
  color: var(--text-2);
}

.history-source .dot,
.creator-stats .dot {
  color: var(--border-strong);
}

.history-size {
  flex: none;
  width: 76px;
  color: var(--text-2);
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

.history-actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 2px;
}

.history-actions .icon-button {
  width: 28px;
  height: 28px;
}

.history-actions .icon-button .icon {
  width: 14px;
  height: 14px;
}

/* Settings */

.settings-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 760px;
}

.setting-card {
  padding: 14px 16px 15px;
}

.setting-card > h3 {
  margin: 0 0 10px;
  color: var(--text);
  font-size: 12.5px;
  font-weight: 650;
  line-height: 18px;
}

.setting-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.setting-field + .setting-field,
.setting-row + .setting-row,
.setting-field + .setting-row,
.setting-row + .setting-field {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}

.setting-field > label,
.setting-label {
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
  line-height: 17px;
}

.setting-field .text-input {
  height: 32px;
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.setting-field-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.setting-row-copy {
  flex: 1;
  min-width: 0;
}

.setting-row-copy .helper {
  margin-top: 2px;
}

.setting-row .select-control {
  width: 220px;
  flex: none;
}

.setting-row .select-control--sm {
  width: 110px;
}

.token-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 5px;
  margin-top: 1px;
  color: var(--text-3);
  font-size: 10px;
  line-height: 16px;
}

.token {
  padding: 1px 4px;
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 9.5px;
}

.preview-line {
  margin: 0;
  padding: 7px 9px;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 10.5px;
  line-height: 16px;
  overflow-wrap: anywhere;
}

.setting-field .select-control {
  width: 100%;
  height: 32px;
}

.tpl-vars {
  margin-top: 4px;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
}

.tpl-vars-title {
  padding: 6px 9px;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
}

.tpl-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10.5px;
  line-height: 15px;
}

.tpl-table th,
.tpl-table td {
  padding: 5px 9px;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
  vertical-align: top;
}

.tpl-table th {
  background: var(--bg-window);
  color: var(--text-3);
  font-size: 10px;
  font-weight: 600;
}

.tpl-table tr:last-child td {
  border-bottom: 0;
}

.tpl-table td:first-child {
  white-space: nowrap;
}

.tpl-table td:nth-child(2) {
  color: var(--text);
}

.tpl-table td:nth-child(3) {
  color: var(--text-3);
}

.about-line {
  margin: 0;
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 18px;
}

.about-line + .about-line {
  margin-top: 6px;
}

/* Confirm dialog */

.confirm-root {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  pointer-events: auto;
  background: var(--overlay);
  animation: pud-fade-in 140ms ease;
}

.confirm-dialog {
  width: min(430px, 100%);
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: var(--bg-window);
  color: var(--text);
  box-shadow: var(--shadow-dialog);
  outline: none;
}

.confirm-body {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 18px 18px 8px;
}

.confirm-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 8px;
  background: var(--danger-bg);
  color: var(--danger);
}

.confirm-icon .icon {
  width: 16px;
  height: 16px;
}

.confirm-icon--info {
  background: var(--accent-soft);
  color: var(--accent);
}

.confirm-copy {
  min-width: 0;
}

.confirm-copy h3 {
  margin: 2px 0 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
  line-height: 20px;
}

.confirm-copy p {
  margin: 5px 0 0;
  color: var(--text-2);
  font-size: 11.5px;
  line-height: 18px;
}

.confirm-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 8px 18px 0 59px;
  padding: 8px 9px;
  border-radius: 6px;
  background: var(--bg-subtle);
  color: var(--text-2);
  font-size: 10.5px;
  line-height: 16px;
}

.confirm-note .icon {
  width: 13px;
  height: 13px;
  margin-top: 1px;
  flex: none;
  color: var(--text-3);
}

.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 18px;
}

/* Toasts */

.toast-stack {
  position: absolute;
  left: 50%;
  bottom: 22px;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: min(520px, calc(100% - 32px));
  pointer-events: none;
  transform: translateX(-50%);
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  max-width: 100%;
  padding: 8px 12px;
  border-radius: 9px;
  background: var(--text);
  color: var(--bg-window);
  box-shadow: var(--shadow-window);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 17px;
  overflow-wrap: anywhere;
  animation: pud-rise-in 160ms ease;
}

.toast-dot {
  width: 7px;
  height: 7px;
  flex: none;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--accent);
}

.toast--success .toast-dot { background: #34c759; }
.toast--error .toast-dot { background: #ff453a; }
.toast--info .toast-dot { background: #64a8ff; }

/* Post navigation (back + breadcrumb) */

.post-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-bottom: 10px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
  color: var(--text-3);
  font-size: 11.5px;
  line-height: 17px;
}

.breadcrumb a {
  max-width: 46%;
  overflow: hidden;
  color: var(--text-2);
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.breadcrumb a:hover {
  color: var(--accent);
}

.crumb-sep {
  flex: none;
  color: var(--border-strong);
}

.crumb-current {
  min-width: 0;
  overflow: hidden;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* View mode switch */

.view-switch .tab {
  gap: 4px;
  padding: 0 8px;
}

.view-switch .tab .icon {
  width: 13px;
  height: 13px;
}

/* Item rows (archives / other files / links) */

.item-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.item-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--bg-window);
  transition: border-color 140ms ease, background-color 140ms ease;
}

.item-row:hover {
  border-color: var(--border-strong);
}

.item-row.is-selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.item-check {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex: none;
  cursor: pointer;
}

.item-icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex: none;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-2);
}

.item-icon .icon {
  width: 17px;
  height: 17px;
}

.item-icon--link {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: var(--accent-soft-border);
}

.item-icon--archive {
  background: var(--warning-bg);
  color: var(--warning);
  border-color: transparent;
}

.item-thumb {
  position: relative;
  display: block;
  width: 44px;
  height: 44px;
  flex: none;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  background: var(--thumb-bg);
}

.item-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-thumb .media-placeholder {
  display: none;
}

.item-thumb.is-broken img {
  display: none;
}

.item-thumb.is-broken .media-placeholder {
  display: flex;
}

.item-thumb .media-placeholder .icon {
  width: 16px;
  height: 16px;
}

.item-copy {
  flex: 1;
  min-width: 0;
}

.item-name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
  line-height: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-name .mono {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 550;
}

.item-original-name,
.card-original-name {
  overflow: hidden;
  color: var(--text-3);
  font-size: 10px;
  line-height: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-url {
  margin-top: 1px;
  overflow: hidden;
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 10.5px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 7px;
  margin-top: 2px;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.item-meta .dot {
  color: var(--border-strong);
}

.item-actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 4px;
}

.item-actions .btn {
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
}

.item-actions a.btn {
  text-decoration: none;
}

/* Split view */

.main-scroll.is-split-view {
  overflow-y: hidden;
}

.view--split {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.view--split > .post-nav,
.view--split > .card,
.view--split > .work-search,
.view--split > .work-toolbar {
  flex: none;
}

.view--split > .split-view {
  flex: 1 1 auto;
  min-height: 0;
}

.split-view {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 42%);
  gap: 14px;
  align-items: stretch;
  min-height: 0;
}

.split-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 4px;
  scrollbar-width: thin;
  scrollbar-color: var(--scroll-thumb) transparent;
}

.split-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding: 5px 7px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--bg-window);
  transition: border-color 140ms ease, background-color 140ms ease;
}

.split-row:hover {
  border-color: var(--border-strong);
}

.split-row.is-active {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.split-row-main {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 8px;
  min-width: 0;
  padding: 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.split-row-main:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.split-row-copy {
  display: block;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.split-row-name {
  display: block;
  max-width: 100%;
  overflow: hidden;
  color: var(--text);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.split-row-name.mono {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 550;
}

.split-row-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  margin-top: 1px;
  overflow: hidden;
  color: var(--text-3);
  font-size: 10px;
  line-height: 15px;
  white-space: nowrap;
}

.split-row-meta > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.split-detail {
  position: static;
  min-width: 0;
  min-height: 0;
  height: 100%;
  max-height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-window);
  scrollbar-width: thin;
  scrollbar-color: var(--scroll-thumb) transparent;
}

.split-detail-inner {
  padding: 12px;
}

.split-preview {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 16 / 10;
  max-height: 340px;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-inset);
  color: var(--text-3);
}

.split-preview img,
.split-preview video {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.split-preview .media-placeholder {
  position: static;
  display: flex;
  padding: 34px 12px;
}

.split-preview .media-placeholder .icon {
  width: 34px;
  height: 34px;
}

.split-detail-title {
  display: -webkit-box;
  max-width: 100%;
  min-width: 0;
  margin: 10px 0 0;
  overflow: hidden;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
  line-height: 19px;
  overflow-wrap: anywhere;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}

.split-detail-title--post {
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.split-detail-title.mono {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
}

.split-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px solid var(--border-subtle);
}

.meta-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 11px;
  line-height: 16px;
}

.meta-key {
  flex: none;
  width: 54px;
  color: var(--text-3);
}

.meta-val {
  flex: 1;
  min-width: 0;
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.meta-val.mono {
  font-family: var(--font-mono);
  font-size: 10.5px;
}

.split-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 11px;
}

.split-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 220px;
  padding: 20px;
  color: var(--text-3);
  font-size: 11.5px;
  text-align: center;
}

.split-empty .icon {
  width: 24px;
  height: 24px;
}

/* Creator post grid */

.post-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(206px, 1fr));
  gap: 12px;
  align-items: start;
}

.post-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-window);
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.post-card:hover {
  border-color: var(--border-strong);
}

.post-card.is-selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.post-card-media {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  padding: 0;
  overflow: hidden;
  border: 0;
  background: var(--thumb-bg);
  cursor: pointer;
}

.post-card-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.post-card-media.is-broken img {
  display: none;
}

.post-card-media.is-broken .media-placeholder {
  display: flex;
}

.post-card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px 9px;
}

.post-card-title {
  display: -webkit-box;
  min-height: 34px;
  max-width: 100%;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
  line-height: 17px;
  overflow-wrap: anywhere;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.post-card-title a {
  color: inherit;
}

.post-card-title a:hover {
  color: var(--accent);
  text-decoration: none;
}

.post-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 6px;
  color: var(--text-3);
  font-size: 10px;
  line-height: 15px;
}

.post-card-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
}

.post-card-actions .btn {
  height: 26px;
  padding: 0 7px;
  font-size: 10.5px;
}

.post-expanded-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
}

.post-expanded-block {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-window);
}

.post-expanded-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-subtle);
  font-size: 11.5px;
  font-weight: 600;
}

.post-expanded-head .spacer {
  flex: 1;
}

.post-expanded-body {
  padding: 6px 8px;
}

/* Diagnostics log */

.log-list {
  max-height: 300px;
  margin-top: 8px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-inset);
  scrollbar-width: thin;
  scrollbar-color: var(--scroll-thumb) transparent;
}

.log-row {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 5px 9px;
  color: var(--text-2);
  font-size: 10.5px;
  line-height: 15px;
}

.log-row + .log-row {
  border-top: 1px solid var(--border-subtle);
}

.log-time {
  flex: none;
  width: 78px;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-variant-numeric: tabular-nums;
}

.log-level {
  flex: none;
  width: 46px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.log-event {
  flex: none;
  max-width: 96px;
  overflow: hidden;
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 9.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.log-msg {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.log-row--debug { color: var(--text-3); }
.log-row--debug .log-level { color: var(--text-3); }
.log-row--info .log-level { color: var(--accent); }
.log-row--success .log-level { color: var(--success); }
.log-row--warn .log-level { color: var(--warning); }
.log-row--warn .log-msg { color: var(--warning); }
.log-row--error .log-level { color: var(--danger); }
.log-row--error .log-msg { color: var(--danger); }

.log-empty {
  padding: 16px 10px;
  color: var(--text-3);
  font-size: 11px;
  text-align: center;
}

.log-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

/* Indeterminate progress (total unknown, e.g. GM_download without onprogress) */

.progress-track.is-indeterminate .progress-fill {
  width: 38% !important;
  background: linear-gradient(90deg, transparent, var(--accent), transparent);
  animation: pud-indeterminate 1.15s ease-in-out infinite;
}

@keyframes pud-indeterminate {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(280%); }
}

/* Responsive */

@media (max-width: 900px) {
  .panel {
    top: 8px;
    right: 8px;
    bottom: 8px;
    width: calc(100% - 16px);
    grid-template-columns: 64px minmax(0, 1fr);
  }

  .brand {
    justify-content: center;
    padding: 0;
  }

  .brand-text,
  .nav-label,
  .nav-badge,
  .foot-status {
    display: none;
  }

  .nav-item {
    justify-content: center;
    padding: 0;
  }

  .sidebar-foot {
    justify-content: center;
    padding: 8px 0;
  }

  .main-head {
    padding-left: 16px;
  }

  .view {
    padding: 14px 16px 24px;
  }

  .work-toolbar {
    margin: 0 -16px 12px;
    padding: 8px 16px;
  }

  .work-head,
  .creator-head {
    flex-wrap: wrap;
  }

  .work-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .history-time {
    display: none;
  }

  .main-scroll.is-split-view {
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .view--split {
    display: block;
    height: auto;
    overflow: visible;
  }

  .view--split > .split-view {
    min-height: 0;
  }

  .split-view {
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
  }

  .split-list {
    overflow: visible;
    padding-right: 0;
  }

  .split-detail {
    position: static;
    height: auto;
    max-height: none;
    overflow: visible;
  }

  .item-row {
    flex-wrap: wrap;
  }

  .item-actions {
    width: 100%;
    justify-content: flex-end;
  }

  .setting-row {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .setting-row .select-control {
    width: 100%;
  }
}

@media (max-width: 560px) {
  .file-grid {
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  }

  .manager-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  }

  .post-files {
    padding-left: 12px;
  }

  .post-thumb {
    width: 64px;
    height: 52px;
  }

  .history-size {
    display: none;
  }

  .launcher-label {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
`;

  // ---------------------------------------------------------------------------
  // Extra i18n keys used by the UI layer
  // ---------------------------------------------------------------------------

  Object.assign(I18N['zh-CN'], {
    modeAuto: '自动',
    modeGm: 'GM_download',
    modeXhr: 'GM_xmlhttpRequest',
    footActive: '下载中 {n}',
    footPaused: '已暂停 {n}',
    footQueued: '排队 {n}',
    footDone: '已完成 {n}',
    footIdle: '队列空闲',
    footSubPaused: '点击继续恢复下载',
    footSubQueued: '等待空闲槽位',
    footSubDone: '没有进行中的任务',
    footSubIdle: '没有下载任务',
    toastDone: '已下载：{name}',
    toastFailed: '下载失败：{name}（{reason}）',
    postMetaDate: '发布日期',
    postMetaSelected: '已选',
    postMetaFiles: '文件列表',
    postMetaNone: '—',
    creatorPostCount: '共 {n} 个帖子',
  });
  Object.assign(I18N.en, {
    modeAuto: 'Auto',
    modeGm: 'GM_download',
    modeXhr: 'GM_xmlhttpRequest',
    footActive: '{n} downloading',
    footPaused: '{n} paused',
    footQueued: '{n} queued',
    footDone: '{n} done',
    footIdle: 'Queue idle',
    footSubPaused: 'Resume to continue',
    footSubQueued: 'Waiting for a free slot',
    footSubDone: 'Nothing in progress',
    footSubIdle: 'No download tasks',
    toastDone: 'Downloaded: {name}',
    toastFailed: 'Download failed: {name} ({reason})',
    postMetaDate: 'Published',
    postMetaSelected: 'Selected',
    postMetaFiles: 'Files',
    postMetaNone: '—',
    creatorPostCount: '{n} posts',
  });

  // ---------------------------------------------------------------------------
  // UI: icons (inline SVG, stroke-based)
  // ---------------------------------------------------------------------------

  const ICONS = {
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    layers: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M8 4v5"/>',
    images: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    columns: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sliders: '<path d="M4 6h10"/><path d="M18 6h2"/><circle cx="16" cy="6" r="2"/><path d="M4 12h2"/><path d="M10 12h10"/><circle cx="8" cy="12" r="2"/><path d="M4 18h10"/><path d="M18 18h2"/><circle cx="16" cy="18" r="2"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 9v5"/><path d="M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.07 0l2-2A5 5 0 0 0 12 4l-1 1"/><path d="M14 11a5 5 0 0 0-7.07 0l-2 2A5 5 0 0 0 12 20l1-1"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16"/><path d="M17 4v16"/><path d="M3 9h4"/><path d="M3 15h4"/><path d="M17 9h4"/><path d="M17 15h4"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 13h4"/>',
    'zoom-in': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6"/><path d="M8 11h6"/>',
    'zoom-out': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M8 11h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    loader: '<path d="M12 3a9 9 0 1 0 9 9"/>',
    inbox: '<path d="M4 13h4l1.5 3h5L16 13h4"/><path d="M5.5 5h13L21 13v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5z"/>',
    'arrow-left': '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.8a1 1 0 0 0 1-.8L21 8H6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  };

  function icon(name, cls) {
    const body = ICONS[name] || ICONS.file;
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  // ---------------------------------------------------------------------------
  // UI: mount + shell
  // ---------------------------------------------------------------------------

  const SCROLL_OVERFLOW_RE = /^(auto|scroll|overlay)$/;

  function scrollableAxis(el, axis) {
    if (!el || el.nodeType !== 1) return false;
    const cs = getComputedStyle(el);
    if (axis === 'y') {
      if (!SCROLL_OVERFLOW_RE.test(cs.overflowY)) return false;
      return el.scrollHeight > el.clientHeight + 1;
    }
    if (!SCROLL_OVERFLOW_RE.test(cs.overflowX)) return false;
    return el.scrollWidth > el.clientWidth + 1;
  }

  function canScrollAxis(el, axis, delta) {
    if (axis === 'y') {
      if (delta < 0) return el.scrollTop > 0;
      if (delta > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      return false;
    }
    if (delta < 0) return el.scrollLeft > 0;
    if (delta > 0) return el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    return false;
  }

  function shouldPreventScrollChain(target, dx, dy) {
    let node = target;
    while (node && node !== els.wrap) {
      if (node.nodeType === 1) {
        if (dy !== 0 && scrollableAxis(node, 'y')) {
          return !canScrollAxis(node, 'y', dy);
        }
        if (dy === 0 && dx !== 0 && scrollableAxis(node, 'x')) {
          return !canScrollAxis(node, 'x', dx);
        }
      }
      node = node.parentNode;
    }
    return true;
  }

  function onWrapWheel(e) {
    if (!e.cancelable) return;
    let dx = e.deltaX || 0;
    let dy = e.deltaY || 0;
    if (e.deltaMode !== 0) {
      dx = dx === 0 ? 0 : (dx < 0 ? -1 : 1);
      dy = dy === 0 ? 0 : (dy < 0 ? -1 : 1);
    }
    if (!dx && !dy) {
      e.preventDefault();
      return;
    }
    if (shouldPreventScrollChain(e.target, dx, dy)) e.preventDefault();
  }

  let wrapTouchStart = null;

  function onWrapTouchStart(e) {
    const t = e.touches && e.touches.length ? e.touches[0] : null;
    wrapTouchStart = t ? { x: t.clientX, y: t.clientY } : null;
  }

  function onWrapTouchMove(e) {
    if (!e.cancelable) return;
    const t = e.touches && e.touches.length ? e.touches[0] : null;
    if (!t || !wrapTouchStart) return;
    const scrollDx = -(t.clientX - wrapTouchStart.x);
    const scrollDy = -(t.clientY - wrapTouchStart.y);
    if (!scrollDx && !scrollDy) {
      e.preventDefault();
      return;
    }
    if (shouldPreventScrollChain(e.target, scrollDx, scrollDy)) e.preventDefault();
  }

  function mount() {
    if (document.getElementById(HOST_ID)) return false;
    const host = document.createElement('div');
    host.id = HOST_ID;
    document.documentElement.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);
    const wrap = document.createElement('div');
    wrap.className = 'pud-wrap';
    wrap.innerHTML =
      '<div class="backdrop" data-action="close-panel" hidden></div>' +
      '<section class="panel" role="dialog" aria-modal="true" aria-label="' + esc(t('appFullName')) + '" tabindex="-1" hidden>' +
        '<aside class="sidebar">' +
          '<div class="brand">' +
            '<span class="brand-mark">' + icon('download') + '</span>' +
            '<div class="brand-text"><strong>Pawchive</strong><span>Ultimate Downloader</span></div>' +
          '</div>' +
          '<nav class="nav" id="pud-nav" aria-label="' + esc(t('navLabel')) + '"></nav>' +
          '<div class="sidebar-foot" id="pud-foot"></div>' +
        '</aside>' +
        '<div class="main">' +
          '<header class="main-head">' +
            '<div class="main-heading">' +
              '<h2 class="main-title" id="pud-title"></h2>' +
              '<p class="main-sub" id="pud-sub"></p>' +
            '</div>' +
            '<div class="main-head-actions" id="pud-head-actions"></div>' +
            '<button class="icon-button" type="button" data-action="close-panel" aria-label="' + esc(t('close')) + '" title="' + esc(t('close')) + '">' + icon('x') + '</button>' +
          '</header>' +
          '<div class="main-scroll" id="pud-view" tabindex="-1"></div>' +
        '</div>' +
      '</section>' +
      '<button class="launcher" type="button" data-action="toggle-panel" aria-expanded="false" aria-label="' + esc(t('launcherTitle')) + '" title="' + esc(t('launcherTitle')) + '"></button>' +
      '<div class="lb-root" id="pud-lb" hidden></div>' +
      '<div class="confirm-root" id="pud-confirm" hidden></div>' +
      '<div class="toast-stack" id="pud-toasts" aria-live="polite"></div>';
    shadow.appendChild(wrap);
    els = {
      host: host,
      shadow: shadow,
      wrap: wrap,
      backdrop: shadow.querySelector('.backdrop'),
      panel: shadow.querySelector('.panel'),
      nav: shadow.getElementById('pud-nav'),
      foot: shadow.getElementById('pud-foot'),
      title: shadow.getElementById('pud-title'),
      sub: shadow.getElementById('pud-sub'),
      headActions: shadow.getElementById('pud-head-actions'),
      view: shadow.getElementById('pud-view'),
      launcher: shadow.querySelector('.launcher'),
      lb: shadow.getElementById('pud-lb'),
      confirm: shadow.getElementById('pud-confirm'),
      toasts: shadow.getElementById('pud-toasts'),
    };
    wrap.addEventListener('wheel', onWrapWheel, { passive: false });
    wrap.addEventListener('touchstart', onWrapTouchStart, { passive: true });
    wrap.addEventListener('touchmove', onWrapTouchMove, { passive: false });
    shadow.addEventListener('click', onClick);
    shadow.addEventListener('change', onChange);
    shadow.addEventListener('input', onInput);
    shadow.addEventListener('compositionstart', onCompositionStart);
    shadow.addEventListener('compositionend', onCompositionEnd);
    shadow.addEventListener('keydown', onKeydown);
    shadow.addEventListener('error', onImgError, true);
    document.addEventListener('keydown', onDocKeydown, true);
    return true;
  }

  // ---------------------------------------------------------------------------
  // UI: shared helpers
  // ---------------------------------------------------------------------------

  function syncTheme() {
    if (!els) return;
    const theme = state.settings.theme;
    if (theme === 'light' || theme === 'dark') els.host.setAttribute('data-theme', theme);
    else els.host.removeAttribute('data-theme');
  }

  function postItems(post) {
    const out = [];
    (post.files || []).forEach((f) => out.push({ type: 'file', kind: f.kind, file: f, post: post, key: f.key }));
    (post.links || []).forEach((l) => out.push({ type: 'link', kind: 'link', link: l, post: post, key: l.key }));
    return out;
  }

  function creatorItems(c) {
    const out = [];
    c.posts.forEach((p) => {
      postItems(p).forEach((it) => out.push(it));
    });
    return out;
  }

  function currentWorkItems() {
    if (state.post && state.post.status === 'ready') return postItems(state.post);
    if (state.creator && state.creator.status === 'ready') return creatorItems(state.creator);
    return [];
  }

  function currentWorkFiles() {
    if (state.post && state.post.status === 'ready') return state.post.files;
    if (state.creator && state.creator.status === 'ready') {
      const out = [];
      state.creator.posts.forEach((p) => { if (p.files && p.files.length) out.push.apply(out, p.files); });
      return out;
    }
    return [];
  }

  function itemCategories(items) {
    const counts = { all: items.length, image: 0, video: 0, archive: 0, link: 0, other: 0 };
    items.forEach((it) => { counts[it.kind] = (counts[it.kind] || 0) + 1; });
    return counts;
  }

  function postCounts(post) {
    const counts = { all: 0, image: 0, video: 0, archive: 0, link: 0, other: 0 };
    (post.files || []).forEach((f) => {
      counts[f.kind] = (counts[f.kind] || 0) + 1;
      counts.all += 1;
    });
    (post.links || []).forEach(() => {
      counts.link += 1;
      counts.all += 1;
    });
    return counts;
  }

  function postVisibleItems(post, filter) {
    const q = String(state.postQuery || '').trim().toLowerCase();
    const items = postItems(post);
    return items.filter((it) => {
      if (filter !== 'all' && it.kind !== filter) return false;
      if (!q) return true;
      const hay = it.type === 'file' ? it.file.name : (it.link.name + ' ' + it.link.url);
      return String(hay || '').toLowerCase().indexOf(q) >= 0;
    });
  }

  function selectedWorkItems() {
    const out = [];
    if (state.post && state.post.status === 'ready') {
      (state.post.files || []).forEach((f) => { if (f.selected) out.push({ type: 'file', file: f, post: state.post }); });
      (state.post.links || []).forEach((l) => { if (l.selected) out.push({ type: 'link', link: l, post: state.post }); });
    } else if (state.creator && state.creator.status === 'ready') {
      state.creator.posts.forEach((p) => {
        if (!p.filesLoaded) return;
        (p.files || []).forEach((f) => { if (f.selected) out.push({ type: 'file', file: f, post: p }); });
        (p.links || []).forEach((l) => { if (l.selected) out.push({ type: 'link', link: l, post: p }); });
      });
    }
    return out;
  }

  function countSelected() {
    return selectedWorkItems().length;
  }

  function selectedFileCount() {
    return selectedWorkItems().filter((it) => it.type === 'file').length;
  }

  function postSelection(post) {
    const content = creatorFilteredContent(post);
    const files = content.files;
    const links = content.links;
    const total = files.length + links.length;
    const sel = files.filter((f) => f.selected).length + links.filter((l) => l.selected).length;
    return { total: total, sel: sel, all: total > 0 && sel === total, some: sel > 0 && sel < total };
  }

  function postCountText(post) {
    const links = (post.links || []).length;
    if (!post.filesLoaded) {
      const hint = (post.fileCountHint !== null && post.fileCountHint !== undefined) ? '≈ ' + t('workPostFiles', { n: post.fileCountHint }) : '';
      if (links > 0) return (hint ? hint + ' · ' : '') + t('workPostLinks', { n: links });
      return hint;
    }
    const files = (post.files || []).length;
    if (links > 0 && files > 0) return t('workPostFilesLinks', { files: files, links: links });
    if (links > 0) return t('workPostLinks', { n: links });
    return t('workPostFiles', { n: files });
  }

  function creatorPostContent(post) {
    return { files: (post.files || []).slice(), links: (post.links || []).slice() };
  }

  function creatorFilteredContent(post) {
    const filter = state.creatorFilter || 'all';
    const files = (post.files || []).filter((f) => filter === 'all' || (filter !== 'link' && f.kind === filter));
    const links = (filter === 'all' || filter === 'link') ? (post.links || []) : [];
    return { files: files, links: links };
  }

  function findFileByKey(key) {
    return currentWorkFiles().find((f) => f.key === key) || null;
  }

  function findItemByKey(key) {
    return currentWorkItems().find((it) => it.key === key) || null;
  }

  function findCreatorPost(postId) {
    return state.creator ? state.creator.posts.find((p) => p.id === postId) : null;
  }

  // ---------------------------------------------------------------------------
  // Download List (persistent cart)
  // ---------------------------------------------------------------------------

  function cartItemKey(it) {
    return (it.type === 'link' ? 'link:' : 'file:') + String(it.url || '');
  }

  function cartItemFromFile(file, post, creator) {
    const svc = creator ? creator.service : (post.service || '');
    const uid = creator ? creator.userId : (post.userId || '');
    const pid = creator ? post.id : (post.postId || post.id || '');
    return {
      id: cartItemKey({ type: 'file', url: file.url }),
      type: 'file',
      kind: file.kind || kindOf(file.name),
      name: file.name || 'file',
      url: file.url,
      altUrl: file.altUrl || '',
      thumb: file.thumb || '',
      page: file.page || 1,
      service: svc,
      userId: uid,
      postId: pid,
      postTitle: post.title || '',
      artist: creator ? (creator.name || '') : (post.artist || artistNameFor(svc, uid) || ''),
      published: post.published || '',
      sourceUrl: post.sourceUrl || (svc && uid && pid ? postPageUrl(svc, uid, pid) : ''),
      addedAt: Date.now(),
      selected: false,
    };
  }

  function cartItemFromLink(link, post, creator) {
    const svc = creator ? creator.service : (post.service || '');
    const uid = creator ? creator.userId : (post.userId || '');
    const pid = creator ? post.id : (post.postId || post.id || '');
    return {
      id: cartItemKey({ type: 'link', url: link.url }),
      type: 'link',
      kind: 'link',
      name: link.name || link.url,
      url: link.url,
      host: link.host || '',
      provider: link.provider || '',
      providerLabel: link.providerLabel || '',
      linkSource: link.source || 'content',
      service: svc,
      userId: uid,
      postId: pid,
      postTitle: post.title || '',
      artist: creator ? (creator.name || '') : (post.artist || artistNameFor(svc, uid) || ''),
      published: post.published || '',
      sourceUrl: post.sourceUrl || (svc && uid && pid ? postPageUrl(svc, uid, pid) : ''),
      addedAt: Date.now(),
      selected: false,
    };
  }

  function addItemsToCart(items) {
    let added = 0;
    let dup = 0;
    const existing = {};
    state.cart.forEach((it) => { existing[it.id] = it; });
    (items || []).forEach((it) => {
      if (!it || !it.url) return;
      const cur = existing[it.id];
      if (cur) {
        if (!cur.thumb && it.thumb) cur.thumb = it.thumb;
        if (!cur.postTitle && it.postTitle) cur.postTitle = it.postTitle;
        if (!cur.artist && it.artist) cur.artist = it.artist;
        if (!cur.sourceUrl && it.sourceUrl) cur.sourceUrl = it.sourceUrl;
        dup += 1;
        return;
      }
      existing[it.id] = it;
      state.cart.push(it);
      added += 1;
    });
    if (added) saveCartNow();
    return { added: added, dup: dup };
  }

  function findCartItem(id) {
    return state.cart.find((it) => it.id === id) || null;
  }

  function cartWorkKey(it) {
    if (it.service && it.userId && it.postId) return it.service + ':' + it.userId + ':' + it.postId;
    if (it.sourceUrl) return 'url:' + it.sourceUrl;
    return 'unknown';
  }

  function cartWorkLabel(group) {
    const bits = [];
    if (group.artist) bits.push(group.artist);
    if (group.postTitle) bits.push(group.postTitle);
    if (group.postId) bits.push('#' + group.postId);
    return bits.join(' · ') || t('cartUnknownWork');
  }

  function cartWorkGroups(items) {
    const map = {};
    const order = [];
    (items || []).forEach((it) => {
      const key = cartWorkKey(it);
      if (!map[key]) {
        map[key] = {
          key: key,
          artist: it.artist || '',
          postTitle: it.postTitle || '',
          postId: it.postId || '',
          service: it.service || '',
          userId: it.userId || '',
          sourceUrl: it.sourceUrl || '',
          items: [],
        };
        order.push(key);
      }
      map[key].items.push(it);
    });
    return order.map((k) => map[k]);
  }

  function cartBaseItems() {
    const work = state.cartWorkFilter || 'all';
    const parsed = cartQueryState();
    const ast = parsed.ok ? parsed.ast : null;
    return state.cart.filter((it) => {
      if (work !== 'all' && cartWorkKey(it) !== work) return false;
      if (!ast) return true;
      return evalBoolean(ast, cartHaystack(it));
    });
  }

  function cartCounts() {
    const base = cartBaseItems();
    const counts = { all: base.length, image: 0, video: 0, archive: 0, link: 0, other: 0 };
    base.forEach((it) => { counts[it.kind] = (counts[it.kind] || 0) + 1; });
    return counts;
  }

  function tokenizeQuery(q) {
    const tokens = [];
    const s = String(q || '');
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i += 1; continue; }
      if (ch === '(' || ch === '（') { tokens.push({ type: '(' }); i += 1; continue; }
      if (ch === ')' || ch === '）') { tokens.push({ type: ')' }); i += 1; continue; }
      if (ch === '&' && s[i + 1] === '&') { tokens.push({ type: 'AND' }); i += 2; continue; }
      if (ch === '|' && s[i + 1] === '|') { tokens.push({ type: 'OR' }); i += 2; continue; }
      if (ch === '!' || ch === '！') { tokens.push({ type: 'NOT' }); i += 1; continue; }
      if (ch === '"' || ch === '“') {
        let j = i + 1;
        let buf = '';
        while (j < s.length && s[j] !== '"' && s[j] !== '”') { buf += s[j]; j += 1; }
        if (j < s.length) j += 1;
        if (buf.trim()) tokens.push({ type: 'TERM', value: buf.trim() });
        i = j;
        continue;
      }
      let j = i;
      while (j < s.length) {
        const c = s[j];
        if (/\s/.test(c) || c === '(' || c === ')' || c === '（' || c === '）' || c === '!' || c === '！') break;
        if ((c === '&' && s[j + 1] === '&') || (c === '|' && s[j + 1] === '|')) break;
        j += 1;
      }
      const word = s.slice(i, j);
      i = j;
      const up = word.toUpperCase();
      if (up === 'AND' || word === '与') tokens.push({ type: 'AND' });
      else if (up === 'OR' || word === '或') tokens.push({ type: 'OR' });
      else if (up === 'NOT' || word === '非') tokens.push({ type: 'NOT' });
      else if (word) tokens.push({ type: 'TERM', value: word });
    }
    return tokens;
  }

  function parseBooleanQuery(q) {
    const tokens = tokenizeQuery(q);
    if (!tokens.length) return { ok: true, ast: null, error: '' };
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    function parseOr() {
      let left = parseAnd();
      while (peek() && peek().type === 'OR') {
        next();
        const right = parseAnd();
        left = { op: 'or', left: left, right: right };
      }
      return left;
    }
    function parseAnd() {
      let left = parseNot();
      for (;;) {
        const tk = peek();
        if (!tk) break;
        if (tk.type === 'AND') {
          next();
          const right = parseNot();
          left = { op: 'and', left: left, right: right };
          continue;
        }
        if (tk.type === 'TERM' || tk.type === '(' || tk.type === 'NOT') {
          const right = parseNot();
          left = { op: 'and', left: left, right: right };
          continue;
        }
        break;
      }
      return left;
    }
    function parseNot() {
      const tk = peek();
      if (tk && tk.type === 'NOT') {
        next();
        return { op: 'not', expr: parseNot() };
      }
      return parsePrimary();
    }
    function parsePrimary() {
      const tk = peek();
      if (!tk) throw new Error('缺少关键词');
      if (tk.type === 'TERM') { next(); return { op: 'term', value: tk.value }; }
      if (tk.type === '(') {
        next();
        const expr = parseOr();
        const close = peek();
        if (!close || close.type !== ')') throw new Error('缺少右括号');
        next();
        return expr;
      }
      if (tk.type === ')') throw new Error('多余的右括号');
      if (tk.type === 'AND' || tk.type === 'OR') throw new Error('运算符位置不正确');
      throw new Error('无法解析');
    }
    try {
      const ast = parseOr();
      if (pos < tokens.length) {
        const tk = tokens[pos];
        if (tk.type === ')') throw new Error('多余的右括号');
        throw new Error('无法解析');
      }
      return { ok: true, ast: ast, error: '' };
    } catch (e) {
      return { ok: false, ast: null, error: (e && e.message) || '语法错误' };
    }
  }

  function evalBoolean(ast, haystack) {
    if (!ast) return true;
    if (ast.op === 'term') return haystack.indexOf(String(ast.value).toLowerCase()) >= 0;
    if (ast.op === 'not') return !evalBoolean(ast.expr, haystack);
    if (ast.op === 'and') return evalBoolean(ast.left, haystack) && evalBoolean(ast.right, haystack);
    if (ast.op === 'or') return evalBoolean(ast.left, haystack) || evalBoolean(ast.right, haystack);
    return true;
  }

  function cartHaystack(it) {
    const bits = [
      it.name, it.url, it.postTitle, it.artist, it.postId, it.postId ? '#' + it.postId : '', it.service, it.userId,
      it.kind, kindLabel(it.kind), it.providerLabel, it.host, it.linkSource,
      it.type === 'link' ? 'link 链接' : 'file 文件',
    ];
    return bits.filter(Boolean).join(' ').toLowerCase();
  }

  function cartQueryState() {
    return parseBooleanQuery(state.cartQuery);
  }

  function cartVisibleItems() {
    const filter = state.managerFilter;
    return cartBaseItems().filter((it) => filter === 'all' || it.kind === filter);
  }

  function cartSelectedVisible() {
    return cartVisibleItems().filter((it) => it.selected);
  }

  function modeLabel(mode) {
    if (mode === 'gm') return t('modeGm');
    if (mode === 'xhr') return t('modeXhr');
    return t('modeAuto');
  }

  function urlStatusBadge(url) {
    const task = state.queue.find((x) => x.url === url && (x.status === 'downloading' || x.status === 'queued' || x.status === 'paused' || x.status === 'done' || x.status === 'error'));
    if (task) {
      if (task.status === 'done') return '<span class="card-status card-status--done">' + icon('check') + esc(t('statusDone')) + '</span>';
      if (task.status === 'error') return '<span class="card-status card-status--error">' + icon('alert') + esc(t('statusError')) + '</span>';
      if (task.status === 'downloading') return '<span class="card-status card-status--queue">' + icon('loader', 'is-spinning') + esc(t('statusDownloading')) + '</span>';
      return '<span class="card-status card-status--queue">' + icon('clock') + esc(t('managerInQueue')) + '</span>';
    }
    const hist = state.history.find((h) => h.url === url && h.status === 'done');
    if (hist) return '<span class="card-status card-status--done">' + icon('check') + esc(t('managerDownloaded')) + '</span>';
    return '';
  }

  function fileStatusBadge(file) {
    return urlStatusBadge(file.url);
  }

  function knownFileSizeByUrl(url) {
    const task = state.queue.find((x) => x.url === url && (x.total > 0 || x.loaded > 0));
    if (task) return formatBytes(task.total || task.loaded);
    const hist = state.history.find((h) => h.url === url && h.size > 0);
    if (hist) return formatBytes(hist.size);
    return '';
  }

  function knownFileSize(file) {
    return knownFileSizeByUrl(file.url);
  }

  function updateLauncher() {
    if (!els) return;
    const sel = countSelected();
    const active = state.queue.filter((x) => x.status === 'downloading').length;
    const queued = state.queue.filter((x) => x.status === 'queued').length;
    const paused = state.queue.filter((x) => x.status === 'paused').length;
    let chips = '';
    if (sel > 0) chips += '<span class="launcher-chip launcher-chip--accent">' + icon('check') + esc(t('launcherSelected', { n: sel })) + '</span>';
    if (active > 0) chips += '<span class="launcher-chip launcher-chip--active">' + icon('loader', 'is-spinning') + esc(t('launcherActive', { n: active })) + '</span>';
    else if (queued + paused > 0) chips += '<span class="launcher-chip">' + icon('list') + esc(t('launcherQueue', { n: queued + paused })) + '</span>';
    els.launcher.innerHTML = '<span class="brand-mark">' + icon('download') + '</span><span class="launcher-label">' + esc(t('appName')) + '</span>' + chips;
    els.launcher.setAttribute('aria-expanded', state.panelOpen ? 'true' : 'false');
  }

  function renderSidebar() {
    if (!els) return;
    const route = state.route || parseRoute();
    const sel = countSelected();
    const workCount = state.post && state.post.status === 'ready'
      ? (state.post.files.length + (state.post.links || []).length)
      : (state.creator && state.creator.status === 'ready' ? state.creator.posts.length : 0);
    const qActive = state.queue.filter((x) => x.status === 'downloading' || x.status === 'queued').length;
    const paused = state.queue.filter((x) => x.status === 'paused').length;
    const items = [
      { view: 'work', icon: 'layers', label: t('navWork'), badge: (state.post || state.creator) ? (sel > 0 ? String(sel) : (workCount > 0 ? String(workCount) : '')) : '', accent: sel > 0 },
      { view: 'manager', icon: 'cart', label: t('navManager'), badge: state.cart.length > 0 ? String(state.cart.length) : '', accent: false },
      { view: 'queue', icon: 'list', label: t('navQueue'), badge: (qActive + paused) > 0 ? String(qActive + paused) : '', accent: qActive > 0 },
      { view: 'history', icon: 'clock', label: t('navHistory'), badge: state.history.length > 0 ? String(state.history.length) : '', accent: false },
      { view: 'settings', icon: 'sliders', label: t('navSettings'), badge: '', accent: false },
    ];
    els.nav.innerHTML = items.map((it) =>
      '<button class="nav-item' + (state.view === it.view ? ' is-active' : '') + '" type="button" data-action="nav" data-view="' + it.view + '" data-focus-key="nav-' + it.view + '"' + (state.view === it.view ? ' aria-current="page"' : '') + '>' +
        '<span class="nav-icon">' + icon(it.icon) + '</span>' +
        '<span class="nav-label">' + esc(it.label) + '</span>' +
        (it.badge ? '<span class="nav-badge' + (it.accent ? ' nav-badge--accent' : '') + '">' + esc(it.badge) + '</span>' : '') +
      '</button>'
    ).join('');

    const active = state.queue.filter((x) => x.status === 'downloading').length;
    const queued = state.queue.filter((x) => x.status === 'queued').length;
    const done = state.queue.filter((x) => x.status === 'done').length;
    let dotCls = '';
    let footTitle = '';
    let footSub = '';
    if (active > 0) {
      dotCls = 'is-active';
      footTitle = t('footActive', { n: active });
      footSub = t('footQueued', { n: queued }) + ' · ' + t('footDone', { n: done });
    } else if (state.paused || paused > 0) {
      dotCls = 'is-paused';
      footTitle = t('footPaused', { n: paused });
      footSub = t('footSubPaused');
    } else if (queued > 0) {
      dotCls = 'is-active';
      footTitle = t('footQueued', { n: queued });
      footSub = t('footSubQueued');
    } else if (done > 0) {
      dotCls = 'is-done';
      footTitle = t('footDone', { n: done });
      footSub = t('footSubDone');
    } else {
      footTitle = t('footIdle');
      footSub = t('footSubIdle');
    }
    let footBtn = '';
    if (state.paused) {
      footBtn = '<button class="icon-button icon-button--sm" type="button" data-action="queue-resume-all" aria-label="' + esc(t('queueResumeAll')) + '" title="' + esc(t('queueResumeAll')) + '">' + icon('play') + '</button>';
    } else if (active + queued > 0) {
      footBtn = '<button class="icon-button icon-button--sm" type="button" data-action="queue-pause-all" aria-label="' + esc(t('queuePauseAll')) + '" title="' + esc(t('queuePauseAll')) + '">' + icon('pause') + '</button>';
    } else if (paused > 0) {
      footBtn = '<button class="icon-button icon-button--sm" type="button" data-action="queue-resume-all" aria-label="' + esc(t('queueResumeAll')) + '" title="' + esc(t('queueResumeAll')) + '">' + icon('play') + '</button>';
    }
    els.foot.innerHTML =
      '<div class="foot-status">' +
        '<strong><span class="foot-dot ' + dotCls + '"></span>' + esc(footTitle) + '</strong>' +
        '<span>' + esc(footSub) + '</span>' +
      '</div>' + footBtn;
  }

  function renderHeader() {
    if (!els) return;
    const route = state.route || parseRoute();
    let title = '';
    let sub = '';
    let actions = '';
    if (state.view === 'work') {
      title = t('workTitle');
      if (state.post) sub = t('workSubtitlePost', { service: serviceLabel(state.post.service), uid: state.post.userId });
      else if (state.creator) sub = t('workSubtitleCreator', { service: serviceLabel(state.creator.service), uid: state.creator.userId });
      else sub = t('workSubtitleNone');
      if (state.post || state.creator || route.type === 'post' || route.type === 'creator') {
        actions = '<button class="btn btn--ghost btn--sm" type="button" data-action="work-refresh" data-focus-key="work-refresh">' + icon('refresh') + esc(t('refresh')) + '</button>';
      }
    } else if (state.view === 'manager') {
      title = t('managerTitle');
      sub = t('managerSubtitle');
    } else if (state.view === 'queue') {
      title = t('queueTitle');
      sub = t('queueSubtitle', { n: state.settings.concurrency, mode: modeLabel(state.settings.downloadMode) });
    } else if (state.view === 'history') {
      title = t('historyTitle');
      sub = t('historySubtitle');
    } else if (state.view === 'settings') {
      title = t('settingsTitle');
      sub = t('settingsSubtitle');
    }
    els.title.textContent = title;
    els.sub.textContent = sub;
    els.headActions.innerHTML = actions;
  }

  function render() {
    if (!els) return;
    syncTheme();
    updateLauncher();
    if (state.panelOpen) {
      els.panel.hidden = false;
      els.backdrop.hidden = false;
      els.launcher.classList.add('is-hidden');
    } else {
      els.panel.hidden = true;
      els.backdrop.hidden = true;
      els.launcher.classList.remove('is-hidden');
    }
    renderSidebar();
    renderHeader();
    renderView();
  }

  function renderBackground() {
    if (!els) return;
    updateLauncher();
    renderSidebar();
    renderHeader();
    if (state.view === 'queue' || state.view === 'history' || state.view === 'work' || state.view === 'manager') {
      renderView();
    }
  }

  function afterRender(focusKey) {
    if (!els) return;
    const inds = els.shadow.querySelectorAll('input[data-indeterminate="1"]');
    Array.prototype.forEach.call(inds, (el) => { el.indeterminate = true; });
    if (focusKey) {
      const safe = String(focusKey).replace(/"/g, '\\"');
      const el = els.shadow.querySelector('[data-focus-key="' + safe + '"]');
      if (el && typeof el.focus === 'function') {
        try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { /* ignore */ } }
      }
    }
  }

  function scrollSplitListToActive() {
    if (!els) return false;
    const list = els.view.querySelector('.split-list');
    if (!list) return false;
    const listRect = list.getBoundingClientRect();
    if (!listRect.height) return false;
    const row = list.querySelector('.split-row.is-active');
    if (!row) return true;
    const rowRect = row.getBoundingClientRect();
    if (!rowRect.height) return true;
    const rowTop = rowRect.top - listRect.top + list.scrollTop;
    const rowBottom = rowTop + rowRect.height;
    const viewTop = list.scrollTop;
    const viewBottom = viewTop + list.clientHeight;
    if (rowTop >= viewTop && rowBottom <= viewBottom) return true;
    const maxScroll = Math.max(0, list.scrollHeight - list.clientHeight);
    const target = rowTop - Math.max(0, (list.clientHeight - rowRect.height) / 2);
    list.scrollTop = Math.max(0, Math.min(target, maxScroll));
    return true;
  }

  function renderView() {
    if (!els) return;
    const sameView = lastRenderedView === state.view;
    const scrollTop = els.view.scrollTop;
    const prevList = els.view.querySelector('.split-list');
    const prevDetail = els.view.querySelector('.split-detail');
    const listScroll = prevList ? prevList.scrollTop : 0;
    const detailScroll = prevDetail ? prevDetail.scrollTop : 0;
    const prevSplitKey = lastSplitKey;
    const active = els.shadow.activeElement;
    let focusKey = '';
    if (active && active.getAttribute) focusKey = active.getAttribute('data-focus-key') || '';
    let html = '';
    if (state.view === 'work') html = viewWork();
    else if (state.view === 'manager') html = viewManager();
    else if (state.view === 'queue') html = viewQueue();
    else if (state.view === 'history') html = viewHistory();
    else if (state.view === 'settings') html = viewSettings();
    els.view.innerHTML = html;
    lastRenderedView = state.view;
    const splitActive = !!els.view.querySelector('.view--split');
    els.view.classList.toggle('is-split-view', splitActive);
    els.view.scrollTop = splitActive ? 0 : (sameView ? scrollTop : 0);
    if (splitActive && sameView) {
      const list = els.view.querySelector('.split-list');
      const detail = els.view.querySelector('.split-detail');
      if (list) list.scrollTop = listScroll;
      if (detail) detail.scrollTop = state.splitKey === prevSplitKey ? detailScroll : 0;
    }
    if (state.splitScrollToActive) {
      if (splitActive) {
        if (scrollSplitListToActive()) state.splitScrollToActive = false;
      } else {
        state.splitScrollToActive = false;
      }
    }
    lastSplitKey = state.splitKey;
    afterRender(focusKey);
    if (splitActive) els.view.scrollTop = 0;
  }

  // ---------------------------------------------------------------------------
  // UI: shared work-view pieces
  // ---------------------------------------------------------------------------

  function filterTabsHtml(active, counts, action) {
    const tabs = [
      ['all', t('filterAll')],
      ['image', t('filterImage')],
      ['video', t('filterVideo')],
      ['archive', t('filterArchive')],
      ['link', t('filterLink')],
      ['other', t('filterOther')],
    ];
    return '<div class="tab-list" role="tablist" aria-label="' + esc(t('filterAll')) + '">' + tabs.map((tab) =>
      '<button class="tab" type="button" role="tab" aria-selected="' + (active === tab[0] ? 'true' : 'false') + '" data-action="' + action + '" data-filter="' + tab[0] + '" data-focus-key="' + action + '-' + tab[0] + '">' + esc(tab[1]) + '<span class="tab-count">' + (counts[tab[0]] || 0) + '</span></button>'
    ).join('') + '</div>';
  }

  function viewSwitchHtml() {
    const mode = state.settings.viewMode === 'split' ? 'split' : 'list';
    const items = [['list', t('viewList'), 'list'], ['split', t('viewSplit'), 'columns']];
    return '<div class="tab-list view-switch" role="tablist" aria-label="' + esc(t('viewModeLabel')) + '">' + items.map((it) =>
      '<button class="tab" type="button" role="tab" aria-selected="' + (mode === it[0] ? 'true' : 'false') + '" data-action="work-view-mode" data-mode="' + it[0] + '" data-focus-key="view-mode-' + it[0] + '">' + icon(it[2]) + esc(it[1]) + '</button>'
    ).join('') + '</div>';
  }

  function fileCardHtml(file, opts) {
    const idx = opts.index;
    const fk = opts.focusPrefix || 'file';
    const badge = fileStatusBadge(file);
    const thumb = file.thumb ? '<img src="' + safeUrl(file.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
    const placeholder = '<span class="media-placeholder">' + icon(file.kind === 'video' ? 'film' : (file.kind === 'image' ? 'image' : (file.kind === 'archive' ? 'archive' : 'file'))) + '<span>' + esc(kindLabel(file.kind)) + '</span></span>';
    const play = file.kind === 'video' ? '<span class="play-badge">' + icon('play') + '</span>' : '';
    const size = knownFileSize(file);
    const meta = '<span>' + esc(kindLabel(file.kind)) + '</span>' + (size ? '<span class="sep">·</span><span>' + esc(size) + '</span>' : '') + badge;
    const source = opts.sourceLabel ? '<div class="manager-source">' + esc(opts.sourceLabel) + '</div>' : '';
    return '<article class="art-card' + (file.selected ? ' is-selected' : '') + '" data-file-card="' + esc(file.key) + '">' +
      '<div class="card-select"><input class="input-check" type="checkbox" data-change="file-select" data-key="' + esc(file.key) + '" data-focus-key="' + fk + '-' + idx + '"' + (file.selected ? ' checked' : '') + ' aria-label="' + esc(file.name) + '"></div>' +
      '<button class="media-button' + (file.thumb ? '' : ' is-broken') + '" type="button" data-action="open-preview" data-key="' + esc(file.key) + '" data-focus-key="preview-' + fk + '-' + idx + '" aria-label="' + esc(t('lbKicker') + ' ' + file.name) + '">' +
        thumb + placeholder + play +
      '</button>' +
      '<div class="card-caption">' +
        '<div class="card-title" title="' + esc(file.name) + '">' + esc(file.name) + '</div>' +
        '<div class="card-meta">' + meta + '</div>' +
        source +
      '</div>' +
    '</article>';
  }

  function fileRowHtml(item, idx) {
    const f = item.file;
    const post = item.post || {};
    const badge = fileStatusBadge(f);
    const size = knownFileSize(f);
    const pid = post.postId || post.id || '';
    const source = pid ? t('itemSourcePost', { id: pid }) : '';
    const iconName = f.kind === 'archive' ? 'archive' : (f.kind === 'image' ? 'image' : (f.kind === 'video' ? 'film' : 'file'));
    return '<div class="item-row' + (f.selected ? ' is-selected' : '') + '">' +
      '<label class="item-check"><input class="input-check" type="checkbox" data-change="file-select" data-key="' + esc(f.key) + '" data-focus-key="row-check-' + idx + '"' + (f.selected ? ' checked' : '') + ' aria-label="' + esc(f.name) + '"></label>' +
      '<span class="item-icon item-icon--' + esc(f.kind) + '">' + icon(iconName) + '</span>' +
      '<div class="item-copy">' +
        '<div class="item-name"><span class="mono" title="' + esc(f.name) + '">' + esc(f.name) + '</span></div>' +
        '<div class="item-meta"><span>' + esc(kindLabel(f.kind)) + '</span>' + (size ? '<span class="dot">·</span><span>' + esc(size) + '</span>' : '') + (source ? '<span class="dot">·</span><span>' + esc(source) + '</span>' : '') + badge + (tempLinkBadgeHtml(f) ? ' ' + tempLinkBadgeHtml(f) : '') + '</div>' +
      '</div>' +
      '<div class="item-actions">' +
        '<button class="btn btn--secondary btn--sm" type="button" data-action="item-download" data-key="' + esc(f.key) + '" data-focus-key="row-dl-' + idx + '">' + icon('download') + esc(t('itemDownload')) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="item-copy-url" data-key="' + esc(f.key) + '" data-focus-key="row-copy-' + idx + '">' + icon('copy') + esc(t('itemCopyLink')) + '</button>' +
        '<a class="btn btn--ghost btn--sm" href="' + safeUrl(f.url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('itemOpen')) + '</a>' +
      '</div>' +
    '</div>';
  }

  function linkRowHtml(item, idx) {
    const l = item.link;
    const post = item.post || {};
    const pid = post.postId || post.id || '';
    const source = (pid ? t('itemSourcePost', { id: pid }) + ' · ' : '') + (l.source === 'embed' ? t('itemSourceEmbed') : t('itemSourceContent'));
    return '<div class="item-row item-row--link">' +
      '<span class="item-icon item-icon--link">' + icon('link') + '</span>' +
      '<div class="item-copy">' +
        '<div class="item-name"><span title="' + esc(l.name) + '">' + esc(l.name) + '</span>' + (l.providerLabel ? '<span class="chip chip--accent">' + esc(l.providerLabel) + '</span>' : '') + '</div>' +
        '<div class="item-url" title="' + esc(l.url) + '">' + esc(l.url) + '</div>' +
        '<div class="item-meta"><span>' + esc(source) + '</span></div>' +
      '</div>' +
      '<div class="item-actions">' +
        '<button class="btn btn--secondary btn--sm" type="button" data-action="item-copy-url" data-key="' + esc(l.key) + '" data-focus-key="link-copy-' + idx + '">' + icon('copy') + esc(t('itemCopyLink')) + '</button>' +
        '<a class="btn btn--ghost btn--sm" href="' + safeUrl(l.url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('itemOpen')) + '</a>' +
      '</div>' +
    '</div>';
  }

  function itemRowsHtml(items) {
    return '<div class="item-list">' + items.map((it, i) => (it.type === 'link' ? linkRowHtml(it, i) : fileRowHtml(it, i))).join('') + '</div>';
  }

  function fileListRowHtml(item, idx, opts) {
    const f = item.file;
    const post = item.post || {};
    const badge = fileStatusBadge(f);
    const size = knownFileSize(f);
    const thumb = f.thumb ? '<img src="' + safeUrl(f.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
    const pid = post.postId || post.id || '';
    const metaBits = ['<span>' + esc(kindLabel(f.kind)) + '</span>'];
    if (size) metaBits.push('<span class="dot">·</span><span>' + esc(size) + '</span>');
    if (pid) metaBits.push('<span class="dot">·</span><span>' + esc(t('itemSourcePost', { id: pid })) + '</span>');
    const meta = metaBits.join('') + badge + (tempLinkBadgeHtml(f) ? ' ' + tempLinkBadgeHtml(f) : '');
    const isSplit = !!(opts && opts.split);
    const active = isSplit && state.splitKey === f.key;
    const isMedia = f.kind === 'image' || f.kind === 'video';
    const mainAction = isSplit ? 'split-select' : (isMedia ? 'open-preview' : 'item-download');
    const main = '<button class="split-row-main" type="button" data-action="' + mainAction + '" data-key="' + esc(f.key) + '" data-focus-key="' + (isSplit ? 'split-row-' : 'list-row-') + idx + '">' +
        '<span class="item-thumb' + (f.thumb ? '' : ' is-broken') + '">' + thumb + '<span class="media-placeholder">' + icon(f.kind === 'video' ? 'film' : (f.kind === 'image' ? 'image' : (f.kind === 'archive' ? 'archive' : 'file'))) + '</span></span>' +
        '<span class="split-row-copy"><span class="split-row-name mono" title="' + esc(f.name) + '">' + esc(f.name) + '</span><span class="split-row-meta">' + meta + '</span></span>' +
      '</button>';
    const actions = '<div class="item-actions">' +
        (isMedia ? '<button class="btn btn--ghost btn--sm" type="button" data-action="open-preview" data-key="' + esc(f.key) + '" data-focus-key="list-pv-' + idx + '" title="' + esc(t('itemPreview')) + '" aria-label="' + esc(t('itemPreview')) + '">' + icon('eye') + '</button>' : '') +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="item-download" data-key="' + esc(f.key) + '" data-focus-key="list-dl-' + idx + '" title="' + esc(t('itemDownload')) + '" aria-label="' + esc(t('itemDownload')) + '">' + icon('download') + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="item-copy-url" data-key="' + esc(f.key) + '" data-focus-key="list-copy-' + idx + '" title="' + esc(t('itemCopyLink')) + '" aria-label="' + esc(t('itemCopyLink')) + '">' + icon('copy') + '</button>' +
      '</div>';
    return '<div class="split-row' + (active ? ' is-active' : '') + '">' +
      '<label class="item-check"><input class="input-check" type="checkbox" data-change="file-select" data-key="' + esc(f.key) + '" data-focus-key="' + (isSplit ? 'split-check-' : 'list-check-') + idx + '"' + (f.selected ? ' checked' : '') + ' aria-label="' + esc(f.name) + '"></label>' +
      main + actions +
    '</div>';
  }

  function linkListRowHtml(item, idx, opts) {
    const l = item.link;
    const post = item.post || {};
    const pid = post.postId || post.id || '';
    const isSplit = !!(opts && opts.split);
    const active = isSplit && state.splitKey === l.key;
    const source = (pid ? t('itemSourcePost', { id: pid }) + ' · ' : '') + (l.source === 'embed' ? t('itemSourceEmbed') : t('itemSourceContent'));
    const inner = '<span class="item-icon item-icon--link">' + icon('link') + '</span>' +
      '<span class="split-row-copy"><span class="split-row-name" title="' + esc(l.name) + '">' + esc(l.name) + (l.providerLabel ? ' · ' + esc(l.providerLabel) : '') + '</span><span class="split-row-meta">' + esc(l.url) + ' · ' + esc(source) + '</span></span>';
    const main = isSplit
      ? '<button class="split-row-main" type="button" data-action="split-select" data-key="' + esc(l.key) + '" data-focus-key="split-row-' + idx + '">' + inner + '</button>'
      : '<div class="split-row-main">' + inner + '</div>';
    const actions = '<div class="item-actions">' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="copy-url" data-url="' + esc(l.url) + '" data-focus-key="list-link-copy-' + idx + '" title="' + esc(t('itemCopyLink')) + '" aria-label="' + esc(t('itemCopyLink')) + '">' + icon('copy') + '</button>' +
        '<a class="btn btn--ghost btn--sm" href="' + safeUrl(l.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(t('itemOpen')) + '" aria-label="' + esc(t('itemOpen')) + '">' + icon('external') + '</a>' +
      '</div>';
    return '<div class="split-row' + (active ? ' is-active' : '') + (l.selected ? ' is-selected' : '') + '">' +
      '<label class="item-check"><input class="input-check" type="checkbox" data-change="link-select" data-key="' + esc(l.key) + '" data-focus-key="' + (isSplit ? 'split-link-check-' : 'list-link-check-') + idx + '"' + (l.selected ? ' checked' : '') + ' aria-label="' + esc(l.name) + '"></label>' +
      main + actions + '</div>';
  }

  function splitDetailHtml(item) {
    if (!item) {
      return '<div class="split-detail"><div class="split-empty">' + icon('eye') + '<span>' + esc(t('splitSelectHint')) + '</span></div></div>';
    }
    const post = item.post || {};
    const pid = post.postId || post.id || '';
    const source = pid ? (t('itemSourcePost', { id: pid }) + (post.title ? ' · ' + post.title : '')) : '';
    if (item.type === 'link') {
      const l = item.link;
      return '<div class="split-detail"><div class="split-detail-inner">' +
        '<div class="split-preview"><span class="media-placeholder">' + icon('link') + '<span>' + esc(l.providerLabel || t('fileKindLink')) + '</span></span></div>' +
        '<h3 class="split-detail-title" title="' + esc(l.name) + '">' + esc(l.name) + '</h3>' +
        '<div class="split-meta">' +
          '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaUrl')) + '</span><span class="meta-val mono">' + esc(l.url) + '</span></div>' +
          (l.providerLabel ? '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaProvider')) + '</span><span class="meta-val">' + esc(l.providerLabel) + '</span></div>' : '') +
          '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaSource')) + '</span><span class="meta-val">' + esc(source + ' · ' + (l.source === 'embed' ? t('itemSourceEmbed') : t('itemSourceContent'))) + '</span></div>' +
        '</div>' +
        '<div class="split-actions">' +
          '<button class="btn btn--primary btn--md" type="button" data-action="copy-url" data-url="' + esc(l.url) + '" data-focus-key="split-copy">' + icon('copy') + esc(t('itemCopyLink')) + '</button>' +
          '<a class="btn btn--secondary btn--md" href="' + safeUrl(l.url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('itemOpen')) + '</a>' +
          '<button class="btn btn--secondary btn--md" type="button" data-action="link-select-toggle" data-key="' + esc(l.key) + '" data-focus-key="split-link-select">' + icon('check') + esc(l.selected ? t('linkUnselect') : t('linkSelect')) + '</button>' +
        '</div>' +
      '</div></div>';
    }
    const f = item.file;
    let preview = '';
    if (f.kind === 'image') {
      preview = '<img src="' + safeUrl(f.url) + '" alt="' + esc(f.name) + '" data-fallback-src="' + safeUrl(f.thumb) + '" data-split-img="1">';
    } else if (f.kind === 'video') {
      preview = '<video src="' + safeUrl(f.url) + '" poster="' + safeUrl(f.thumb) + '" controls preload="metadata" playsinline></video>';
    } else {
      preview = '<span class="media-placeholder">' + icon(f.kind === 'archive' ? 'archive' : 'file') + '<span>' + esc(kindLabel(f.kind)) + '</span></span>';
    }
    const size = knownFileSize(f);
    const badge = fileStatusBadge(f);
    return '<div class="split-detail"><div class="split-detail-inner">' +
      '<div class="split-preview">' + preview + '</div>' +
      '<h3 class="split-detail-title mono" title="' + esc(f.name) + '">' + esc(f.name) + '</h3>' +
      '<div class="split-meta">' +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaType')) + '</span><span class="meta-val">' + esc(kindLabel(f.kind)) + (tempLinkBadgeHtml(f) ? ' ' + tempLinkBadgeHtml(f) : '') + '</span></div>' +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaSize')) + '</span><span class="meta-val">' + esc(size || t('taskUnknownSize')) + '</span></div>' +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaSource')) + '</span><span class="meta-val">' + esc(source) + '</span></div>' +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaPage')) + '</span><span class="meta-val">' + esc(String(f.page || 1)) + '</span></div>' +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaStatus')) + '</span><span class="meta-val">' + (badge || '<span class="muted">' + esc(t('postMetaNone')) + '</span>') + '</span></div>' +
      '</div>' +
      '<div class="split-actions">' +
        '<button class="btn btn--primary btn--md" type="button" data-action="item-download" data-key="' + esc(f.key) + '" data-focus-key="split-download">' + icon('download') + esc(t('itemDownloadFile')) + '</button>' +
        (f.kind === 'image' || f.kind === 'video' ? '<button class="btn btn--secondary btn--md" type="button" data-action="open-preview" data-key="' + esc(f.key) + '" data-focus-key="split-preview-btn">' + icon('eye') + esc(t('itemPreview')) + '</button>' : '') +
        '<button class="btn btn--secondary btn--md" type="button" data-action="item-copy-url" data-key="' + esc(f.key) + '" data-focus-key="split-copy">' + icon('copy') + esc(t('itemCopyLink')) + '</button>' +
        '<a class="btn btn--secondary btn--md" href="' + safeUrl(f.url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('itemOpenOriginal')) + '</a>' +
      '</div>' +
    '</div></div>';
  }

  // ---------------------------------------------------------------------------
  // UI: Work view (post)
  // ---------------------------------------------------------------------------

  function viewWork() {
    if (state.post) return viewPost();
    if (state.creator) return viewCreator();
    return '<div class="view"><div class="card empty-state"><div class="empty-icon">' + icon('layers') + '</div><h3>' + esc(t('workEmptyTitle')) + '</h3><p>' + esc(t('workEmptyDesc')) + '</p><div class="empty-actions"><button class="btn btn--primary btn--md" type="button" data-action="work-refresh" data-focus-key="work-refresh-empty">' + icon('refresh') + esc(t('workEmptyRefresh')) + '</button></div></div></div>';
  }

  function backLabel() {
    const top = state.backStack[state.backStack.length - 1];
    if (top) {
      if (top.type === 'creator') return t('backToCreatorNamed', { name: top.name || t('creatorLabel') });
      if (top.type === 'view') {
        const map = { queue: t('viewQueue'), history: t('viewHistory'), manager: t('viewManager'), work: t('viewWork') };
        return t('backToView', { view: map[top.view] || top.view });
      }
      if (top.type === 'post') return t('backToPost');
    }
    const post = state.post;
    const name = post ? (post.artist || artistNameFor(post.service, post.userId)) : '';
    return name ? t('backToCreatorNamed', { name: name }) : t('backToCreator');
  }

  function viewPost() {
    const post = state.post;
    if (post.status === 'loading') {
      return '<div class="view"><div class="loading-block"><span class="spinner"></span><span>' + esc(t('workLoadingPost')) + '</span></div></div>';
    }
    if (post.status === 'error') {
      return '<div class="view"><div class="card empty-state">' +
        '<div class="empty-icon" style="background:var(--danger-bg);color:var(--danger);border-color:transparent">' + icon('alert') + '</div>' +
        '<h3>' + esc(t('workLoadError')) + '</h3>' +
        '<p>' + esc(post.error || t('errUnknown')) + '<br>' + esc(t('workLoadErrorHint')) + '</p>' +
        '<div class="empty-actions">' +
          '<button class="btn btn--primary btn--md" type="button" data-action="work-refresh">' + icon('refresh') + esc(t('retry')) + '</button>' +
          '<button class="btn btn--secondary btn--md" type="button" data-action="work-back">' + icon('arrow-left') + esc(backLabel()) + '</button>' +
        '</div>' +
      '</div></div>';
    }
    const files = post.files;
    const counts = postCounts(post);
    const filter = state.postFilter;
    const visible = postVisibleItems(post, filter);
    const selected = countSelected();
    const selectedFiles = files.filter((f) => f.selected).length;
    const selectedLinks = (post.links || []).filter((l) => l.selected).length;
    const selectedDownloadable = selectedFiles + selectedLinks;
    const contentText = stripHtml(post.content);
    const creatorName = post.artist || artistNameFor(post.service, post.userId) || serviceLabel(post.service);
    const avatarUrl = post.artistAvatar || avatarFor(post.service, post.userId);
    const nav = '<div class="post-nav">' +
      '<button class="btn btn--secondary btn--sm" type="button" data-action="work-back" data-focus-key="work-back">' + icon('arrow-left') + esc(backLabel()) + '</button>' +
      '<nav class="breadcrumb" aria-label="breadcrumb">' +
        '<a href="' + safeUrl(creatorPageUrl(post.service, post.userId)) + '" data-action="open-creator" data-service="' + esc(post.service) + '" data-user="' + esc(post.userId) + '">' + esc(creatorName) + '</a>' +
        '<span class="crumb-sep">/</span>' +
        '<span class="crumb-current" title="' + esc(post.title) + '">' + esc(post.title) + '</span>' +
      '</nav>' +
    '</div>';
    const head = '<div class="card">' +
      '<div class="work-head">' +
        '<span class="work-avatar"><img src="' + safeUrl(avatarUrl) + '" alt="" data-fallback-hide="1">' + icon('user') + '</span>' +
        '<div class="work-headinfo">' +
          '<h1 class="work-title">' + esc(post.title) + '</h1>' +
          '<div class="work-meta">' +
            '<a href="' + safeUrl(creatorPageUrl(post.service, post.userId)) + '" data-action="open-creator" data-service="' + esc(post.service) + '" data-user="' + esc(post.userId) + '">' + esc(creatorName) + '</a><span class="dot">·</span>' +
            '<span class="chip">' + esc(serviceLabel(post.service)) + '</span>' +
            '<span>' + esc(t('workPostId', { id: post.postId })) + '</span>' +
            (post.published ? '<span class="dot">·</span><span>' + esc(t('workPublished', { time: formatDateTime(post.published) })) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="work-actions">' +
          (post.prev ? '<button class="btn btn--ghost btn--sm" type="button" data-action="work-goto-post" data-post="' + esc(post.prev) + '">' + icon('chevron-left') + esc(t('workPrevPost')) + '</button>' : '') +
          (post.next ? '<button class="btn btn--ghost btn--sm" type="button" data-action="work-goto-post" data-post="' + esc(post.next) + '">' + esc(t('workNextPost')) + icon('chevron-right') + '</button>' : '') +
          '<a class="btn btn--secondary btn--sm" href="' + safeUrl(post.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('workOpenPost')) + '</a>' +
        '</div>' +
      '</div>' +
      '<div class="work-content' + (state.contentExpanded ? ' is-expanded' : '') + '">' +
        '<p>' + esc(contentText || t('workNoContent')) + '</p>' +
        (contentText.length > 150 ? '<button class="btn btn--text" type="button" data-action="work-toggle-content" data-focus-key="work-toggle-content">' + esc(state.contentExpanded ? t('workCollapse') : t('workExpand')) + '</button>' : '') +
      '</div>' +
    '</div>';

    const search = workSearchHtml('post-query', state.postQuery, t('workSearchFilesPlaceholder'), t('workSearchMatchFiles', { shown: visible.length, total: counts.all }), 'post-clear-query');
    const toolbar = '<div class="work-toolbar">' +
      filterTabsHtml(filter, counts, 'work-filter') +
      viewSwitchHtml() +
      '<div class="toolbar-group">' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="work-select-all" data-focus-key="work-select-all">' + icon('check') + esc(t('selectAll')) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="work-invert" data-focus-key="work-invert">' + icon('refresh') + esc(t('invertSelection')) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="work-deselect" data-focus-key="work-deselect" title="' + esc(t('workDeselectTitle')) + '"' + (selected ? '' : ' disabled') + '>' + icon('x') + esc(t('workDeselect', { n: selected })) + '</button>' +
      '</div>' +
      '<div class="toolbar-right">' +
        '<span class="selection-text">' + esc(t('selectedCount', { n: selected })) + '</span>' +
        '<button class="btn btn--secondary btn--md" type="button" data-action="work-add-cart" data-focus-key="work-add-cart"' + (selected ? '' : ' disabled') + '>' + icon('cart') + esc(t('cartAdd', { n: selected })) + '</button>' +
        '<button class="btn btn--primary btn--md" type="button" data-action="work-download-selected" data-focus-key="work-download"' + (selectedDownloadable ? '' : ' disabled') + '>' + icon('download') + esc(t('downloadSelected', { n: selectedDownloadable })) + '</button>' +
      '</div>' +
    '</div>';

    let body = '';
    const hasPostQuery = !!String(state.postQuery || '').trim();
    if (!counts.all) {
      body = '<div class="card empty-state"><div class="empty-icon">' + icon('inbox') + '</div><h3>' + esc(t('workNoFiles')) + '</h3><p>' + esc(t('workNoFilesDesc')) + '</p></div>';
    } else if (!visible.length) {
      body = '<div class="card empty-state"><div class="empty-icon">' + icon(hasPostQuery ? 'search' : 'inbox') + '</div><h3>' + esc(hasPostQuery ? t('workSearchEmptyFilesTitle') : t('filterEmpty')) + '</h3><p>' + esc(hasPostQuery ? t('workSearchEmptyDesc') : t('filterEmptyDesc')) + '</p><div class="empty-actions">' +
        (hasPostQuery ? '<button class="btn btn--secondary btn--md" type="button" data-action="post-clear-query">' + icon('x') + esc(t('workSearchClear')) + '</button>' : '') +
        (filter !== 'all' ? '<button class="btn btn--secondary btn--md" type="button" data-action="work-filter" data-filter="all">' + esc(t('filterAll')) + '</button>' : '') +
        '</div></div>';
    } else if (state.settings.viewMode === 'split') {
      let current = visible.find((it) => it.key === state.splitKey);
      if (!current) { current = visible[0]; state.splitKey = current.key; }
      body = '<div class="split-view"><div class="split-list">' +
        visible.map((it, i) => (it.type === 'link' ? linkListRowHtml(it, i, { split: true }) : fileListRowHtml(it, i, { split: true }))).join('') +
        '</div>' + splitDetailHtml(current) + '</div>';
    } else {
      body = '<div class="item-list">' + visible.map((it, i) => (it.type === 'link' ? linkListRowHtml(it, i, {}) : fileListRowHtml(it, i, {}))).join('') + '</div>';
    }
    const splitActive = state.settings.viewMode === 'split' && visible.length > 0;
    return '<div class="view' + (splitActive ? ' view--split' : '') + '">' + nav + head + search + toolbar + body + '</div>';
  }

  // ---------------------------------------------------------------------------
  // UI: Work view (creator)
  // ---------------------------------------------------------------------------

  function tempLinkBadgeHtml(f) {
    if (!f || (!f.previewOnly && !f.deferred)) return '';
    return '<span class="chip chip--warning" title="' + esc(t('tempLinkHint')) + '">' + esc(t('tempLinkBadge')) + '</span>';
  }

  function fileRowLabelHtml(f, post, fi, pi) {
    const fthumb = f.thumb ? '<img src="' + safeUrl(f.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
    return '<label class="file-row">' +
      '<input class="input-check" type="checkbox" data-change="creator-file" data-post="' + esc(post.id) + '" data-key="' + esc(f.key) + '" data-focus-key="cfile-' + (pi === undefined ? 's' : pi) + '-' + fi + '"' + (f.selected ? ' checked' : '') + '>' +
      '<span class="file-row-thumb' + (f.thumb ? '' : ' is-broken') + '">' + fthumb + '<span class="media-placeholder">' + icon(f.kind === 'video' ? 'film' : (f.kind === 'archive' ? 'archive' : (f.kind === 'image' ? 'image' : 'file'))) + '</span></span>' +
      '<span class="file-row-name" title="' + esc(f.name) + '">' + esc(f.name) + '</span>' +
      '<span class="file-row-meta">' + esc(kindLabel(f.kind)) + (tempLinkBadgeHtml(f) ? ' ' + tempLinkBadgeHtml(f) : '') + '</span>' +
    '</label>';
  }

  function creatorLinkRowHtml(l, post, li, pi) {
    return '<div class="file-row file-row--link' + (l.selected ? ' is-selected' : '') + '">' +
      '<label class="item-check"><input class="input-check" type="checkbox" data-change="creator-link" data-post="' + esc(post.id) + '" data-key="' + esc(l.key) + '" data-focus-key="clink-' + (pi === undefined ? 's' : pi) + '-' + li + '"' + (l.selected ? ' checked' : '') + ' aria-label="' + esc(t('linkSelect')) + '"></label>' +
      '<span class="file-row-link-icon">' + icon('link') + '</span>' +
      '<span class="file-row-link-copy">' +
        '<span class="file-row-name" title="' + esc(l.name) + '">' + esc(l.name) + (l.providerLabel ? ' <span class="chip chip--accent">' + esc(l.providerLabel) + '</span>' : '') + '</span>' +
        '<span class="file-row-url" title="' + esc(l.url) + '">' + esc(l.url) + '</span>' +
      '</span>' +
      '<span class="file-row-actions">' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="copy-url" data-url="' + esc(l.url) + '" data-focus-key="clink-copy-' + (pi === undefined ? 's' : pi) + '-' + li + '" title="' + esc(t('itemCopyLink')) + '" aria-label="' + esc(t('itemCopyLink')) + '">' + icon('copy') + '</button>' +
        '<a class="btn btn--ghost btn--sm" href="' + safeUrl(l.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(t('itemOpen')) + '" aria-label="' + esc(t('itemOpen')) + '">' + icon('external') + '</a>' +
      '</span>' +
    '</div>';
  }

  const CREATOR_GROUP_ORDER = ['image', 'video', 'archive', 'link', 'other'];

  function creatorGroupLabel(kind) {
    if (kind === 'image') return t('filterImage');
    if (kind === 'video') return t('filterVideo');
    if (kind === 'archive') return t('filterArchive');
    if (kind === 'link') return t('filterLink');
    return t('filterOther');
  }

  function creatorGroupIcon(kind) {
    if (kind === 'image') return 'image';
    if (kind === 'video') return 'film';
    if (kind === 'archive') return 'archive';
    if (kind === 'link') return 'link';
    return 'file';
  }

  function creatorGroupedContent(post) {
    const files = post.files || [];
    const links = post.links || [];
    const groups = {
      image: files.filter((f) => f.kind === 'image'),
      video: files.filter((f) => f.kind === 'video'),
      archive: files.filter((f) => f.kind === 'archive'),
      link: links,
      other: files.filter((f) => f.kind !== 'image' && f.kind !== 'video' && f.kind !== 'archive'),
    };
    const order = CREATOR_GROUP_ORDER.slice();
    const filter = state.creatorFilter;
    if (filter !== 'all' && order.indexOf(filter) > 0) {
      order.splice(order.indexOf(filter), 1);
      order.unshift(filter);
    }
    return order.filter((k) => groups[k].length > 0).map((k) => ({ kind: k, items: groups[k] }));
  }

  function creatorGroupedHtml(post, pi) {
    const groups = creatorGroupedContent(post);
    let fileIdx = 0;
    let linkIdx = 0;
    return groups.map((g) => {
      const rows = g.kind === 'link'
        ? g.items.map((l) => creatorLinkRowHtml(l, post, linkIdx++, pi)).join('')
        : g.items.map((f) => fileRowLabelHtml(f, post, fileIdx++, pi)).join('');
      return '<div class="post-group" data-kind="' + esc(g.kind) + '">' +
        '<div class="post-group-head">' + icon(creatorGroupIcon(g.kind)) + '<span>' + esc(creatorGroupLabel(g.kind)) + '</span><span class="post-group-count">' + g.items.length + '</span></div>' +
        rows +
      '</div>';
    }).join('');
  }

  function postFilesInnerHtml(post, pi) {
    if (!post.filesLoaded) return '<div class="post-files-empty">' + esc(t('creatorFilesLoading')) + '</div>';
    const content = creatorPostContent(post);
    if (!content.files.length && !content.links.length) return '<div class="post-files-empty">' + esc(t('workPostNoFiles')) + '</div>';
    return creatorGroupedHtml(post, pi);
  }

  function postCoverThumb(post) {
    const files = (post && post.files) || [];
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      if (f && f.kind === 'image' && f.thumb) return f.thumb;
    }
    return '';
  }

  function postRowHtml(post, pi) {
    const sel = postSelection(post);
    const thumb = postCoverThumb(post);
    const countText = postCountText(post);
    const thumbHtml = '<button class="post-thumb' + (thumb ? '' : ' is-broken') + '" type="button" data-action="work-toggle-post" data-post="' + esc(post.id) + '" data-focus-key="post-thumb-' + pi + '" aria-label="' + esc(post.title) + '">' +
      (thumb ? '<img src="' + safeUrl(thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') +
      '<span class="media-placeholder">' + icon('image') + '</span>' +
    '</button>';
    const filesHtml = post.expanded ? '<div class="post-files">' + postFilesInnerHtml(post, pi) + '</div>' : '';
    return '<article class="post-row' + (post.expanded ? ' is-expanded' : '') + '" data-post-row="' + esc(post.id) + '">' +
      '<div class="post-row-main">' +
        '<label class="post-check" title="' + esc(t('creatorSelectPost')) + '"><input class="input-check" type="checkbox" data-change="post-select" data-post="' + esc(post.id) + '" data-focus-key="post-check-' + pi + '"' + (sel.all ? ' checked' : '') + (sel.some ? ' data-indeterminate="1"' : '') + ' aria-label="' + esc(t('creatorSelectPost')) + '"></label>' +
        thumbHtml +
        '<div class="post-info">' +
          '<h3 class="post-title"><a href="' + safeUrl(post.sourceUrl) + '" data-action="work-open-post" data-post="' + esc(post.id) + '">' + esc(post.title) + '</a></h3>' +
          '<div class="post-meta">' +
            (post.published ? '<span>' + esc(formatDateTime(post.published)) + '</span>' : '') +
            '<span>#' + esc(post.id) + '</span>' +
            (countText ? '<span>' + esc(countText) + '</span>' : '') +
            (sel.sel > 0 ? '<span class="chip chip--accent">' + esc(t('selectedCount', { n: sel.sel })) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="post-actions">' +
          '<button class="btn btn--ghost btn--sm" type="button" data-action="work-toggle-post" data-post="' + esc(post.id) + '" data-focus-key="post-expand-' + pi + '" aria-expanded="' + (post.expanded ? 'true' : 'false') + '">' + icon(post.expanded ? 'chevron-down' : 'chevron-right') + esc(post.expanded ? t('workCollapsePost') : t('workExpandPost')) + '</button>' +
          '<button class="btn btn--secondary btn--sm" type="button" data-action="work-download-post" data-post="' + esc(post.id) + '" data-focus-key="post-download-' + pi + '">' + icon('download') + esc(t('workDownloadPost')) + '</button>' +
        '</div>' +
      '</div>' +
      filesHtml +
    '</article>';
  }

  function creatorFilterCounts(c) {
    const counts = { all: c.posts.length, image: 0, video: 0, archive: 0, link: 0, other: 0 };
    c.posts.forEach((p) => {
      const pc = postCounts(p);
      ['image', 'video', 'archive', 'link', 'other'].forEach((k) => { if (pc[k] > 0) counts[k] += 1; });
    });
    return counts;
  }

  function creatorVisiblePosts(c) {
    const filter = state.creatorFilter;
    const q = String(state.creatorQuery || '').trim().toLowerCase();
    return c.posts.filter((p) => {
      if (filter !== 'all' && postCounts(p)[filter] <= 0) return false;
      if (q && String(p.title || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  function workSearchHtml(kind, value, placeholder, countText, clearAction) {
    const has = !!String(value || '').trim();
    return '<div class="work-search">' +
      '<div class="cart-search-box">' + icon('search') +
        '<input class="text-input" type="text" data-input="' + kind + '" data-focus-key="' + kind + '" value="' + esc(value || '') + '" placeholder="' + esc(placeholder) + '" autocomplete="off" spellcheck="false" aria-label="' + esc(placeholder) + '">' +
        (has ? '<button class="btn btn--ghost btn--sm cart-search-clear" type="button" data-action="' + clearAction + '" data-focus-key="' + clearAction + '">' + icon('x') + esc(t('workSearchClear')) + '</button>' : '') +
      '</div>' +
      (countText ? '<span class="work-search-count">' + esc(countText) + '</span>' : '') +
    '</div>';
  }

  function creatorSplitDetailHtml(post) {
    const c = state.creator;
    const sel = postSelection(post);
    const content = creatorPostContent(post);
    const thumb = postCoverThumb(post);
    let filesHtml = '';
    if (!post.filesLoaded) {
      filesHtml = '<div class="post-files-empty">' + esc(t('creatorFilesLoading')) + '</div>';
    } else if (!content.files.length && !content.links.length) {
      filesHtml = '<div class="post-files-empty">' + esc(t('workPostNoFiles')) + '</div>';
    } else {
      filesHtml = creatorGroupedHtml(post, 'split');
    }
    const preview = thumb
      ? '<img src="' + safeUrl(thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
      : '<span class="media-placeholder">' + icon(content.links.length && !content.files.length ? 'link' : 'image') + '</span>';
    return '<div class="split-detail"><div class="split-detail-inner">' +
      '<div class="split-preview">' + preview + '</div>' +
      '<h3 class="split-detail-title split-detail-title--post" title="' + esc(post.title) + '">' + esc(post.title) + '</h3>' +
      '<div class="split-meta">' +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaSource')) + '</span><span class="meta-val">' + esc(c ? c.name : '') + '</span></div>' +
        (post.published ? '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaDate')) + '</span><span class="meta-val">' + esc(formatDateTime(post.published)) + '</span></div>' : '') +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaType')) + '</span><span class="meta-val">' + esc(postCountText(post)) + '</span></div>' +
        '<div class="meta-row"><span class="meta-key">' + esc(t('postMetaSelected')) + '</span><span class="meta-val">' + sel.sel + '</span></div>' +
      '</div>' +
      '<div class="split-actions">' +
        '<button class="btn btn--primary btn--md" type="button" data-action="work-download-post" data-post="' + esc(post.id) + '" data-focus-key="split-post-dl">' + icon('download') + esc(t('workDownloadPost')) + '</button>' +
        '<button class="btn btn--secondary btn--md" type="button" data-action="work-toggle-post-select" data-post="' + esc(post.id) + '" data-focus-key="split-post-sel">' + icon('check') + esc(sel.all ? t('clearSelection') : t('selectAll')) + '</button>' +
        '<a class="btn btn--secondary btn--md" href="' + safeUrl(post.sourceUrl) + '" data-action="work-open-post" data-post="' + esc(post.id) + '">' + icon('external') + esc(t('workPreviewPost')) + '</a>' +
      '</div>' +
      '<div class="split-meta" style="margin-top:10px;padding-top:8px">' + filesHtml + '</div>' +
    '</div></div>';
  }

  function creatorSplitHtml(posts) {
    if (!posts.length) return '';
    const allPosts = (state.creator && state.creator.posts) || posts;
    let current = state.splitKey ? allPosts.find((p) => 'post:' + p.id === state.splitKey) : null;
    if (!current) { current = posts[0]; state.splitKey = 'post:' + current.id; }
    const list = posts.map((p, pi) => {
      const sel = postSelection(p);
      const thumb = postCoverThumb(p);
      const countText = postCountText(p);
      return '<div class="split-row' + ('post:' + p.id === state.splitKey ? ' is-active' : '') + '">' +
        '<label class="item-check"><input class="input-check" type="checkbox" data-change="post-select" data-post="' + esc(p.id) + '" data-focus-key="psplit-check-' + pi + '"' + (sel.all ? ' checked' : '') + (sel.some ? ' data-indeterminate="1"' : '') + ' aria-label="' + esc(t('creatorSelectPost')) + '"></label>' +
        '<button class="split-row-main" type="button" data-action="split-select" data-key="post:' + esc(p.id) + '" data-focus-key="psplit-row-' + pi + '">' +
          '<span class="item-thumb' + (thumb ? '' : ' is-broken') + '">' + (thumb ? '<img src="' + safeUrl(thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') + '<span class="media-placeholder">' + icon('image') + '</span></span>' +
          '<span class="split-row-copy"><span class="split-row-name" title="' + esc(p.title) + '">' + esc(p.title) + '</span><span class="split-row-meta">' + (p.published ? '<span>' + esc(formatDateTime(p.published)) + '</span><span class="dot">·</span>' : '') + (countText ? '<span>' + esc(countText) + '</span>' : '') + '</span></span>' +
        '</button>' +
        '<div class="item-actions"><button class="btn btn--ghost btn--sm" type="button" data-action="work-download-post" data-post="' + esc(p.id) + '" data-focus-key="psplit-dl-' + pi + '" title="' + esc(t('workDownloadPost')) + '" aria-label="' + esc(t('workDownloadPost')) + '">' + icon('download') + '</button></div>' +
      '</div>';
    }).join('');
    return '<div class="split-view"><div class="split-list">' + list + '</div>' + creatorSplitDetailHtml(current) + '</div>';
  }

  function creatorRangeHtml(c) {
    if (!c || c.status !== 'ready') return '';
    const offset = c.offset || 0;
    const loaded = creatorRangeLoaded(c);
    if (!c.posts.length && !(offset > 0) && !c.loadingAll && !c.loadAllError) return '';
    const totalKnown = !!c.total;
    const total = creatorTotal(c);
    const empty = loaded <= offset;
    let info = '';
    if (empty) {
      info = totalKnown
        ? t('workRangeInfoEmpty', { start: offset + 1, total: total })
        : t('workRangeInfoEmptyNoTotal', { start: offset + 1 });
    } else {
      const end = totalKnown ? Math.min(loaded, total) : loaded;
      info = totalKnown
        ? t('workRangeInfo', { start: offset + 1, end: end, total: total })
        : t('workRangeInfoNoTotal', { start: offset + 1, end: end });
    }
    const busy = !!c.loadingMore || !!c.loadingAll;
    const allLoaded = !busy && !c.loadAllError && offset === 0 && !c.hasMore && c.posts.length > 0;
    let row = '<div class="creator-range-info">' + icon('layers') + '<span>' + esc(info) + '</span></div>';
    if (c.loadingAll) {
      let progText = '';
      if (c.loadAllMode === 'range' && c.loadAllRange) {
        const rangeTotal = Math.max(1, c.loadAllRange.b - c.loadAllRange.pageStart);
        progText = t('workLoadingRangeProgress', { loaded: c.loadAllRange.loaded || 0, total: rangeTotal });
      } else {
        progText = totalKnown
          ? t('workLoadingAllProgress', { loaded: loaded, total: total })
          : t('workLoadingAllProgressNoTotal', { loaded: loaded });
      }
      row += '<div class="creator-range-progress"><span class="spinner"></span><span>' + esc(progText) + '</span>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="creator-load-cancel" data-focus-key="creator-load-cancel">' + icon('x') + esc(t('workLoadAllCancel')) + '</button></div>';
    } else if (allLoaded) {
      row += '<div class="creator-range-done">' + icon('check') + '<span>' + esc(t('workAllLoaded', { n: c.posts.length })) + '</span></div>';
    } else {
      const defaultA = offset + 1;
      const defaultB = totalKnown ? Math.min(total, loaded + CREATOR_PAGE_SIZE) : loaded + CREATOR_PAGE_SIZE;
      const valA = state.creatorRangeA !== '' ? state.creatorRangeA : String(defaultA);
      const valB = state.creatorRangeB !== '' ? state.creatorRangeB : String(defaultB);
      const maxAttr = totalKnown ? ' max="' + total + '"' : '';
      const canLoadAll = c.hasMore || offset > 0;
      row += '<div class="creator-range-inputs">' +
        '<label class="creator-range-field"><span>' + esc(t('workRangeFrom')) + '</span><input class="number-input creator-range-num" type="number" min="1"' + maxAttr + ' step="1" data-input="creator-range-a" data-focus-key="creator-range-a" value="' + esc(valA) + '" aria-label="' + esc(t('workRangeFrom')) + '"></label>' +
        '<label class="creator-range-field"><span>' + esc(t('workRangeTo')) + '</span><input class="number-input creator-range-num" type="number" min="1"' + maxAttr + ' step="1" data-input="creator-range-b" data-focus-key="creator-range-b" value="' + esc(valB) + '" aria-label="' + esc(t('workRangeTo')) + '"></label>' +
        (t('workRangeSuffix') ? '<span class="creator-range-suffix">' + esc(t('workRangeSuffix')) + '</span>' : '') +
        '<button class="btn btn--secondary btn--sm" type="button" data-action="creator-load-range" data-focus-key="creator-load-range" title="' + esc(t('workRangeLoadTitle')) + '"' + (busy ? ' disabled' : '') + '>' + icon('download') + esc(t('workRangeLoad')) + '</button>' +
      '</div>';
      if (c.hasMore) {
        row += '<button class="btn btn--secondary btn--sm' + (c.loadingMore ? ' is-busy' : '') + '" type="button" data-action="work-load-more" data-focus-key="work-load-more"' + (busy ? ' disabled' : '') + '>' + (c.loadingMore ? '<span class="spinner"></span>' + esc(t('workLoadingMore')) : icon('chevron-down') + esc(t('workLoadMore'))) + '</button>';
      }
      if (canLoadAll) {
        row += '<button class="btn btn--secondary btn--sm' + (c.loadingAll ? ' is-busy' : '') + '" type="button" data-action="creator-load-all" data-focus-key="creator-load-all" title="' + esc(t('workLoadAllTitle')) + '"' + (busy ? ' disabled' : '') + '>' + icon('download') + esc(t('workLoadAll')) + '</button>';
      }
    }
    let err = '';
    if (c.loadAllError && !c.loadingAll) {
      err = '<div class="creator-range-progress creator-range-progress--error">' + icon('alert') + '<span>' + esc(t('workLoadAllError', { msg: c.loadAllError })) + '</span></div>';
    }
    return '<div class="card creator-range">' +
      '<div class="creator-range-row">' + row + '</div>' +
      err +
    '</div>';
  }

  function viewCreator() {
    const c = state.creator;
    if (c.status === 'loading') {
      return '<div class="view"><div class="loading-block"><span class="spinner"></span><span>' + esc(t('workLoadingCreator')) + '</span></div></div>';
    }
    if (c.status === 'error') {
      return '<div class="view"><div class="card empty-state">' +
        '<div class="empty-icon" style="background:var(--danger-bg);color:var(--danger);border-color:transparent">' + icon('alert') + '</div>' +
        '<h3>' + esc(t('workLoadError')) + '</h3>' +
        '<p>' + esc(c.error || t('errUnknown')) + '<br>' + esc(t('workLoadErrorHint')) + '</p>' +
        '<div class="empty-actions">' +
          '<button class="btn btn--primary btn--md" type="button" data-action="work-refresh">' + icon('refresh') + esc(t('retry')) + '</button>' +
          '<a class="btn btn--secondary btn--md" href="' + safeUrl(creatorPageUrl(c.service, c.userId)) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('workOpenCreator')) + '</a>' +
        '</div>' +
      '</div></div>';
    }
    const allFiles = [];
    c.posts.forEach((p) => { if (p.files) allFiles.push.apply(allFiles, p.files); });
    const selected = countSelected();
    const selectedFiles = allFiles.filter((f) => f.selected).length;
    const selectedLinks = c.posts.reduce((n, p) => n + (p.links || []).filter((l) => l.selected).length, 0);
    const selectedDownloadable = selectedFiles + selectedLinks;
    const avatar = c.avatar || avatarFor(c.service, c.userId);
    const head = '<div class="card">' +
      '<div class="creator-head">' +
        '<span class="work-avatar creator-avatar">' + (avatar ? '<img src="' + safeUrl(avatar) + '" alt="" data-fallback-hide="1">' : '') + icon('user') + '</span>' +
        '<div class="work-headinfo">' +
          '<h1 class="work-title">' + esc(c.name) + '</h1>' +
          '<div class="creator-stats">' +
            '<span class="chip">' + esc(serviceLabel(c.service)) + '</span>' +
            '<span>' + esc(t('workCreatorLoaded', { n: c.posts.length })) + '</span>' +
            (c.total ? '<span class="dot">·</span><span>' + esc(t('workCreatorTotal', { n: c.total })) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="work-actions">' +
          '<a class="btn btn--secondary btn--sm" href="' + safeUrl(creatorPageUrl(c.service, c.userId)) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('workOpenCreator')) + '</a>' +
          '<button class="btn btn--secondary btn--sm" type="button" data-action="work-download-all-posts" data-focus-key="work-download-all">' + icon('download') + esc(t('workDownloadAllPosts')) + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
    const counts = creatorFilterCounts(c);
    const visiblePosts = creatorVisiblePosts(c);
    const search = workSearchHtml('creator-query', state.creatorQuery, t('workSearchPostsPlaceholder'), t('workSearchMatchPosts', { shown: visiblePosts.length, total: c.posts.length }), 'creator-clear-query');
    const toolbar = '<div class="work-toolbar">' +
      filterTabsHtml(state.creatorFilter, counts, 'creator-filter') +
      viewSwitchHtml() +
      '<div class="toolbar-group">' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="creator-select-all" data-focus-key="creator-select-all">' + icon('check') + esc(t('selectAll')) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="creator-invert" data-focus-key="creator-invert">' + icon('refresh') + esc(t('invertSelection')) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="work-deselect" data-focus-key="work-deselect" title="' + esc(t('workDeselectTitle')) + '"' + (selected ? '' : ' disabled') + '>' + icon('x') + esc(t('workDeselect', { n: selected })) + '</button>' +
      '</div>' +
      '<div class="toolbar-right">' +
        '<span class="selection-text">' + esc(t('selectedCount', { n: selected })) + '</span>' +
        '<button class="btn btn--secondary btn--md" type="button" data-action="work-add-cart" data-focus-key="work-add-cart"' + (selected ? '' : ' disabled') + '>' + icon('cart') + esc(t('cartAdd', { n: selected })) + '</button>' +
        '<button class="btn btn--primary btn--md" type="button" data-action="work-download-selected" data-focus-key="work-download"' + (selectedDownloadable ? '' : ' disabled') + '>' + icon('download') + esc(t('downloadSelected', { n: selectedDownloadable })) + '</button>' +
      '</div>' +
    '</div>';
    let body = '';
    const hasCreatorQuery = !!String(state.creatorQuery || '').trim();
    if (!c.posts.length) {
      const canLoadAll = c.hasMore || (c.offset || 0) > 0;
      body = '<div class="card empty-state"><div class="empty-icon">' + icon('inbox') + '</div><h3>' + esc(t('creatorEmpty')) + '</h3><p>' + esc(t('creatorEmptyDesc')) + '</p>' +
        (canLoadAll ? '<div class="empty-actions"><button class="btn btn--secondary btn--md" type="button" data-action="creator-load-all"' + (c.loadingAll ? ' disabled' : '') + '>' + icon('download') + esc(t('workLoadAll')) + '</button></div>' : '') +
        '</div>';
    } else if (!visiblePosts.length) {
      body = '<div class="card empty-state"><div class="empty-icon">' + icon(hasCreatorQuery ? 'search' : 'inbox') + '</div><h3>' + esc(hasCreatorQuery ? t('workSearchEmptyTitle') : t('filterEmpty')) + '</h3><p>' + esc(hasCreatorQuery ? t('workSearchEmptyDesc') : t('filterEmptyDesc')) + '</p><div class="empty-actions">' +
        (hasCreatorQuery ? '<button class="btn btn--secondary btn--md" type="button" data-action="creator-clear-query">' + icon('x') + esc(t('workSearchClear')) + '</button>' : '') +
        (state.creatorFilter !== 'all' ? '<button class="btn btn--secondary btn--md" type="button" data-action="creator-filter" data-filter="all">' + esc(t('filterAll')) + '</button>' : '') +
        '</div></div>';
    } else if (state.settings.viewMode === 'split') {
      body = creatorSplitHtml(visiblePosts);
    } else {
      body = '<div class="post-list">' + visiblePosts.map((p, pi) => postRowHtml(p, pi)).join('') + '</div>';
    }
    const splitActive = state.settings.viewMode === 'split' && visiblePosts.length > 0;
    return '<div class="view' + (splitActive ? ' view--split' : '') + '">' + head + search + toolbar + body + creatorRangeHtml(c) + '</div>';
  }

  // ---------------------------------------------------------------------------
  // UI: Download List (persistent cart)
  // ---------------------------------------------------------------------------

  function cartGroupHtml(group, idx) {
    const items = group.items;
    const collapsed = !!state.cartCollapsed[group.key];
    const selCount = items.filter((it) => it.selected).length;
    const allSel = items.length > 0 && selCount === items.length;
    const someSel = selCount > 0 && selCount < items.length;
    const first = items[0] || {};
    const label = cartWorkLabel(group);
    const canOpen = !!(first.service && first.userId && first.postId);
    const sourceHtml = canOpen
      ? '<button class="cart-source-link cart-group-source" type="button" data-action="cart-open-post" data-id="' + esc(first.id) + '" data-focus-key="cart-group-src-' + idx + '" title="' + esc(t('cartOpenPost')) + '">' + icon('layers') + '<span>' + esc(label) + '</span></button>'
      : '<span class="cart-source-text cart-group-source">' + icon('layers') + '<span>' + esc(label) + '</span></span>';
    const head = '<div class="cart-group-head">' +
      '<button class="btn btn--ghost btn--sm cart-group-toggle" type="button" data-action="cart-toggle-group" data-group="' + esc(group.key) + '" data-focus-key="cart-group-toggle-' + idx + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '" title="' + esc(collapsed ? t('cartGroupExpand') : t('cartGroupCollapse')) + '" aria-label="' + esc(collapsed ? t('cartGroupExpand') : t('cartGroupCollapse')) + '">' + icon(collapsed ? 'chevron-right' : 'chevron-down') + '</button>' +
      '<label class="item-check" title="' + esc(t('cartGroupSelect')) + '"><input class="input-check" type="checkbox" data-change="cart-group-select" data-group="' + esc(group.key) + '" data-focus-key="cart-group-check-' + idx + '"' + (allSel ? ' checked' : '') + (someSel ? ' data-indeterminate="1"' : '') + ' aria-label="' + esc(t('cartGroupSelect')) + '"></label>' +
      sourceHtml +
      '<span class="cart-group-count">' + esc(t('cartGroupCount', { n: items.length })) + '</span>' +
      '<div class="cart-group-actions">' +
        '<button class="btn btn--secondary btn--sm" type="button" data-action="cart-group-download" data-group="' + esc(group.key) + '" data-focus-key="cart-group-dl-' + idx + '">' + icon('download') + esc(t('cartGroupDownload', { n: items.length })) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-group-remove" data-group="' + esc(group.key) + '" data-focus-key="cart-group-rm-' + idx + '" title="' + esc(t('cartGroupRemove', { n: items.length })) + '" aria-label="' + esc(t('cartGroupRemove', { n: items.length })) + '">' + icon('trash') + '</button>' +
      '</div>' +
    '</div>';
    let body = '';
    if (!collapsed) {
      const filter = state.managerFilter;
      if (filter === 'image' || filter === 'video') {
        body = '<div class="manager-grid">' + items.map((it, i) => cartCardHtml(it, i)).join('') + '</div>';
      } else if (filter === 'archive' || filter === 'other' || filter === 'link') {
        body = '<div class="item-list">' + items.map((it, i) => cartRowHtml(it, i)).join('') + '</div>';
      } else {
        const media = items.filter((it) => it.type === 'file' && (it.kind === 'image' || it.kind === 'video'));
        const otherFiles = items.filter((it) => it.type === 'file' && (it.kind === 'archive' || it.kind === 'other'));
        const links = items.filter((it) => it.kind === 'link');
        if (media.length) body += '<div class="manager-grid">' + media.map((it, i) => cartCardHtml(it, i)).join('') + '</div>';
        if (otherFiles.length) body += '<div class="section-head" style="margin-top:12px"><h3>' + esc(t('sectionArchives')) + '</h3><span class="count">' + otherFiles.length + '</span></div><div class="item-list">' + otherFiles.map((it, i) => cartRowHtml(it, i + media.length)).join('') + '</div>';
        if (links.length) body += '<div class="section-head" style="margin-top:12px"><h3>' + esc(t('sectionLinks')) + '</h3><span class="count">' + links.length + '</span></div><div class="item-list">' + links.map((it, i) => cartRowHtml(it, i + media.length + otherFiles.length)).join('') + '</div>';
      }
    }
    return '<section class="cart-group' + (collapsed ? ' is-collapsed' : '') + '" data-cart-group="' + esc(group.key) + '">' +
      head +
      (collapsed ? '' : '<div class="cart-group-body">' + body + '</div>') +
    '</section>';
  }

  function cartLinkIconHtml(item, focusKey) {
    const pid = item.postId || '';
    const fk = focusKey ? ' data-focus-key="' + esc(focusKey) + '"' : '';
    const badge = pid
      ? '<button class="src-badge" type="button" data-action="cart-open-post" data-id="' + esc(item.id) + '"' + fk + ' title="' + esc(t('cartOpenPost') + ' · ' + t('itemSourcePost', { id: pid })) + '">#' + esc(String(pid).slice(-4)) + '</button>'
      : '';
    return '<span class="item-icon item-icon--link cart-link-icon">' + icon('link') + badge + '</span>';
  }

  function cartSavedName(item) {
    if (!item) return '';
    if (item.type === 'link') return item.name || '';
    return formatFilename({
      name: item.name,
      artist: item.artist,
      userId: item.userId,
      service: item.service,
      postId: item.postId,
      title: item.postTitle,
      page: item.page,
      published: item.published,
    });
  }

  function cartRowHtml(item, idx) {
    const isLink = item.type === 'link';
    const savedName = cartSavedName(item);
    const renamed = !isLink && savedName !== item.name;
    const badge = urlStatusBadge(item.url);
    const size = isLink ? '' : knownFileSizeByUrl(item.url);
    const thumb = item.thumb ? '<img src="' + safeUrl(item.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
    const iconName = item.kind === 'archive' ? 'archive' : (item.kind === 'image' ? 'image' : (item.kind === 'video' ? 'film' : 'file'));
    let media = '';
    if (isLink) {
      media = cartLinkIconHtml(item, 'cart-src-' + idx);
    } else if (item.thumb) {
      media = '<span class="item-thumb">' + thumb + '<span class="media-placeholder">' + icon(iconName) + '</span></span>';
    } else {
      media = '<span class="item-icon item-icon--' + esc(item.kind) + '">' + icon(iconName) + '</span>';
    }
    const metaBits = ['<span>' + esc(kindLabel(item.kind)) + '</span>'];
    if (size) metaBits.push('<span class="dot">·</span><span>' + esc(size) + '</span>');
    if (isLink && item.providerLabel) metaBits.push('<span class="dot">·</span><span class="chip chip--accent">' + esc(item.providerLabel) + '</span>');
    const meta = metaBits.join('') + badge;
    const urlLine = isLink ? '<div class="item-url" title="' + esc(item.url) + '">' + esc(item.url) + '</div>' : '';
    const actions = '<div class="item-actions">' +
      (!isLink && (item.kind === 'image' || item.kind === 'video') ? '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-preview" data-id="' + esc(item.id) + '" data-focus-key="cart-pv-' + idx + '" title="' + esc(t('cartPreview')) + '" aria-label="' + esc(t('cartPreview')) + '">' + icon('eye') + '</button>' : '') +
      (isLink
        ? '<button class="btn btn--secondary btn--sm" type="button" data-action="cart-item-copy" data-id="' + esc(item.id) + '" data-focus-key="cart-copy-' + idx + '">' + icon('copy') + esc(t('itemCopyLink')) + '</button>'
        : '<button class="btn btn--secondary btn--sm" type="button" data-action="cart-item-download" data-id="' + esc(item.id) + '" data-focus-key="cart-dl-' + idx + '">' + icon('download') + esc(t('itemDownload')) + '</button>') +
      '<a class="btn btn--ghost btn--sm" href="' + safeUrl(item.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(t('itemOpen')) + '" aria-label="' + esc(t('itemOpen')) + '">' + icon('external') + '</a>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-item-remove" data-id="' + esc(item.id) + '" data-focus-key="cart-rm-' + idx + '" title="' + esc(t('cartRemove')) + '" aria-label="' + esc(t('cartRemove')) + '">' + icon('trash') + '</button>' +
    '</div>';
    return '<div class="item-row cart-row' + (item.selected ? ' is-selected' : '') + '" data-cart-row="' + esc(item.id) + '">' +
      '<label class="item-check"><input class="input-check" type="checkbox" data-change="cart-select" data-id="' + esc(item.id) + '" data-focus-key="cart-check-' + idx + '"' + (item.selected ? ' checked' : '') + ' aria-label="' + esc(item.name) + '"></label>' +
      media +
      '<div class="item-copy">' +
        '<div class="item-name"><span class="' + (isLink ? '' : 'mono') + '" title="' + esc(renamed ? t('itemOriginalName', { name: item.name }) : item.name) + '">' + esc(savedName) + '</span></div>' +
        (renamed ? '<div class="item-original-name" title="' + esc(item.name) + '">' + esc(t('itemOriginalName', { name: item.name })) + '</div>' : '') +
        urlLine +
        '<div class="item-meta">' + meta + '</div>' +
      '</div>' +
      actions +
    '</div>';
  }

  function cartCardHtml(item, idx) {
    const savedName = cartSavedName(item);
    const renamed = savedName !== item.name;
    const badge = urlStatusBadge(item.url);
    const size = knownFileSizeByUrl(item.url);
    const thumb = item.thumb ? '<img src="' + safeUrl(item.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
    const placeholder = '<span class="media-placeholder">' + icon(item.kind === 'video' ? 'film' : 'image') + '<span>' + esc(kindLabel(item.kind)) + '</span></span>';
    const play = item.kind === 'video' ? '<span class="play-badge">' + icon('play') + '</span>' : '';
    const meta = '<span>' + esc(kindLabel(item.kind)) + '</span>' + (size ? '<span class="sep">·</span><span>' + esc(size) + '</span>' : '') + badge;
    return '<article class="art-card cart-card' + (item.selected ? ' is-selected' : '') + '" data-cart-card="' + esc(item.id) + '">' +
      '<div class="card-select"><input class="input-check" type="checkbox" data-change="cart-select" data-id="' + esc(item.id) + '" data-focus-key="cart-card-check-' + idx + '"' + (item.selected ? ' checked' : '') + ' aria-label="' + esc(item.name) + '"></div>' +
      '<button class="media-button' + (item.thumb ? '' : ' is-broken') + '" type="button" data-action="cart-preview" data-id="' + esc(item.id) + '" data-focus-key="cart-card-pv-' + idx + '" aria-label="' + esc(t('cartPreview') + ' ' + item.name) + '">' + thumb + placeholder + play + '</button>' +
      '<div class="card-caption">' +
        '<div class="card-title" title="' + esc(renamed ? t('itemOriginalName', { name: item.name }) : item.name) + '">' + esc(savedName) + '</div>' +
        (renamed ? '<div class="card-original-name" title="' + esc(item.name) + '">' + esc(t('itemOriginalName', { name: item.name })) + '</div>' : '') +
        '<div class="card-meta">' + meta + '</div>' +
        '<div class="cart-card-actions">' +
          '<button class="btn btn--secondary btn--sm" type="button" data-action="cart-item-download" data-id="' + esc(item.id) + '" data-focus-key="cart-card-dl-' + idx + '">' + icon('download') + esc(t('itemDownload')) + '</button>' +
          '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-item-remove" data-id="' + esc(item.id) + '" data-focus-key="cart-card-rm-' + idx + '" title="' + esc(t('cartRemove')) + '" aria-label="' + esc(t('cartRemove')) + '">' + icon('trash') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function viewManager() {
    const all = state.cart;
    const workGroupsAll = cartWorkGroups(all);
    if (state.cartWorkFilter !== 'all' && !workGroupsAll.some((g) => g.key === state.cartWorkFilter)) state.cartWorkFilter = 'all';
    const counts = cartCounts();
    const filter = state.managerFilter;
    const parsed = cartQueryState();
    const visible = cartVisibleItems();
    const selectedVisible = visible.filter((it) => it.selected).length;
    if (!all.length) {
      return '<div class="view"><div class="card empty-state"><div class="empty-icon">' + icon('cart') + '</div><h3>' + esc(t('managerEmpty')) + '</h3><p>' + esc(t('managerEmptyDesc')) + '</p><div class="empty-actions"><button class="btn btn--primary btn--md" type="button" data-action="nav" data-view="work">' + icon('layers') + esc(t('cartEmptyAction')) + '</button></div></div></div>';
    }
    const workOptions = '<option value="all"' + (state.cartWorkFilter === 'all' ? ' selected' : '') + '>' + esc(t('cartWorkAll', { n: all.length })) + '</option>' +
      workGroupsAll.map((g) => '<option value="' + esc(g.key) + '"' + (state.cartWorkFilter === g.key ? ' selected' : '') + '>' + esc(cartWorkLabel(g) + ' (' + g.items.length + ')') + '</option>').join('');
    const search = '<div class="cart-search">' +
      '<div class="cart-search-box">' + icon('search') +
        '<input class="text-input" type="text" data-input="cart-query" data-focus-key="cart-query" value="' + esc(state.cartQuery) + '" placeholder="' + esc(t('cartSearchPlaceholder')) + '" autocomplete="off" spellcheck="false" aria-label="' + esc(t('cartSearchPlaceholder')) + '">' +
        (state.cartQuery ? '<button class="btn btn--ghost btn--sm cart-search-clear" type="button" data-action="cart-clear-query" data-focus-key="cart-clear-query">' + icon('x') + esc(t('cartSearchClear')) + '</button>' : '') +
      '</div>' +
      '<div class="cart-work-filter">' +
        '<label class="cart-work-filter-label" for="pud-cart-work">' + icon('layers') + esc(t('cartWorkFilterLabel')) + '</label>' +
        '<select class="select-control select-control--sm" id="pud-cart-work" data-change="cart-work-filter" data-focus-key="cart-work-filter" aria-label="' + esc(t('cartWorkFilterLabel')) + '">' + workOptions + '</select>' +
        '<span class="cart-work-filter-count">' + esc(t('cartWorkCount', { n: workGroupsAll.length })) + '</span>' +
      '</div>' +
      '<p class="helper cart-search-hint">' + esc(t('cartSearchHint')) + '</p>' +
      (!parsed.ok ? '<p class="cart-search-error" role="alert">' + esc(t('cartSearchError', { detail: parsed.error })) + '</p>' : '') +
    '</div>';
    const toolbar = '<div class="work-toolbar cart-toolbar">' +
      filterTabsHtml(filter, counts, 'cart-filter') +
      '<div class="toolbar-group">' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-select-all" data-focus-key="cart-select-all">' + icon('check') + esc(t('selectAll')) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-invert" data-focus-key="cart-invert">' + icon('refresh') + esc(t('invertSelection')) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-remove-selected" data-focus-key="cart-remove-selected"' + (selectedVisible ? '' : ' disabled') + '>' + icon('trash') + esc(t('cartRemoveSelected', { n: selectedVisible })) + '</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="cart-copy-selected" data-focus-key="cart-copy-selected" title="' + esc(t('cartCopySelectedTitle')) + '"' + (selectedVisible ? '' : ' disabled') + '>' + icon('copy') + esc(t('cartCopySelected', { n: selectedVisible })) + '</button>' +
        '<button class="btn btn--danger-ghost btn--sm" type="button" data-action="cart-clear" data-focus-key="cart-clear">' + icon('trash') + esc(t('cartClear')) + '</button>' +
      '</div>' +
      '<div class="toolbar-right">' +
        '<span class="selection-text">' + esc(t('managerCount', { total: all.length, shown: visible.length, selected: selectedVisible })) + '</span>' +
        '<button class="btn btn--secondary btn--md" type="button" data-action="cart-download-all" data-focus-key="cart-download-all" title="' + esc(t('cartDownloadAllTitle')) + '"' + (visible.length ? '' : ' disabled') + '>' + icon('download') + esc(t('cartDownloadAll', { n: visible.length })) + '</button>' +
        '<button class="btn btn--primary btn--md" type="button" data-action="cart-download-selected" data-focus-key="cart-download-selected"' + (selectedVisible ? '' : ' disabled') + '>' + icon('download') + esc(t('cartDownloadSelected', { n: selectedVisible })) + '</button>' +
      '</div>' +
    '</div>';
    let content = '';
    if (!visible.length) {
      const hasQuery = !!String(state.cartQuery || '').trim();
      content = '<div class="card empty-state"><div class="empty-icon">' + icon(hasQuery ? 'search' : 'inbox') + '</div><h3>' + esc(hasQuery ? t('cartSearchEmpty') : t('filterEmpty')) + '</h3><p>' + esc(hasQuery ? t('cartSearchEmptyDesc') : t('filterEmptyDesc')) + '</p><div class="empty-actions">' +
        (hasQuery ? '<button class="btn btn--secondary btn--md" type="button" data-action="cart-clear-query">' + icon('x') + esc(t('cartSearchClear')) + '</button>' : '') +
        (filter !== 'all' ? '<button class="btn btn--secondary btn--md" type="button" data-action="cart-filter" data-filter="all">' + esc(t('filterAll')) + '</button>' : '') +
        (state.cartWorkFilter !== 'all' ? '<button class="btn btn--secondary btn--md" type="button" data-action="cart-work-filter-reset">' + icon('layers') + esc(t('cartResetWorkFilter')) + '</button>' : '') +
      '</div></div>';
    } else {
      const groups = cartWorkGroups(visible);
      content = '<div class="cart-groups">' + groups.map((g, i) => cartGroupHtml(g, i)).join('') + '</div>';
    }
    return '<div class="view">' + search + toolbar + content + '</div>';
  }

  // ---------------------------------------------------------------------------
  // UI: Lightbox
  // ---------------------------------------------------------------------------

  function openLightbox(items, index) {
    if (!items || !items.length) return;
    state.lightbox = { items: items, index: Math.max(0, Math.min(items.length - 1, index)), zoomed: false };
    renderLightbox();
    const dlg = els.lb.querySelector('.lb-dialog');
    if (dlg) dlg.focus();
  }

  function closeLightbox() {
    if (!state.lightbox) return;
    state.lightbox = null;
    if (els) {
      els.lb.hidden = true;
      els.lb.innerHTML = '';
    }
  }

  function lightboxGo(delta) {
    const lb = state.lightbox;
    if (!lb) return;
    const next = lb.index + delta;
    if (next < 0 || next >= lb.items.length) return;
    lb.index = next;
    lb.zoomed = false;
    renderLightbox();
    const dlg = els.lb.querySelector('.lb-dialog');
    if (dlg) dlg.focus();
  }

  function renderLightbox() {
    const lb = state.lightbox;
    if (!lb) {
      els.lb.hidden = true;
      els.lb.innerHTML = '';
      return;
    }
    const item = lb.items[lb.index];
    const file = item.file;
    const post = item.post || {};
    const total = lb.items.length;
    let media = '';
    if (file.kind === 'image') {
      media = '<img src="' + safeUrl(file.url) + '" alt="' + esc(file.name) + '" data-fallback-src="' + safeUrl(file.thumb) + '" data-lb-img="1">';
    } else if (file.kind === 'video') {
      media = '<video src="' + safeUrl(file.url) + '" poster="' + safeUrl(file.thumb) + '" controls preload="metadata" playsinline></video>';
    } else {
      media = '<div class="lb-placeholder">' + icon('file') + '<strong>' + esc(file.name) + '</strong><span>' + esc(t('lbOtherFile')) + '</span></div>';
    }
    const metaParts = [kindLabel(file.kind)];
    const size = knownFileSize(file);
    if (size) metaParts.push(size);
    const pid = post.postId || post.id || '';
    if (pid) metaParts.push('#' + pid);
    if (post.title) metaParts.push(post.title);
    els.lb.hidden = false;
    els.lb.innerHTML = '<div class="lb-dialog" role="dialog" aria-modal="true" aria-label="' + esc(t('lbKicker') + ' ' + file.name) + '" tabindex="-1">' +
      '<div class="lb-head">' +
        '<span class="lb-kicker">' + icon('eye') + esc(t('lbKicker')) + '</span>' +
        '<span class="lb-counter">' + (lb.index + 1) + ' / ' + total + '</span>' +
        '<span class="lb-title">' + esc((post.title ? post.title + ' · ' : '') + file.name) + '</span>' +
        (file.kind === 'image' ? '<button class="icon-button icon-button--sm" type="button" data-action="lb-zoom" data-focus-key="lb-zoom" aria-label="' + esc(lb.zoomed ? t('lbZoomOut') : t('lbZoomIn')) + '" title="' + esc(lb.zoomed ? t('lbZoomOut') : t('lbZoomIn')) + '">' + icon(lb.zoomed ? 'zoom-out' : 'zoom-in') + '</button>' : '') +
        '<button class="icon-button icon-button--sm" type="button" data-action="lb-close" data-focus-key="lb-close" aria-label="' + esc(t('close')) + '" title="' + esc(t('close')) + '">' + icon('x') + '</button>' +
      '</div>' +
      '<div class="lb-canvas' + (lb.zoomed ? ' is-zoomed' : '') + '" data-action="lb-canvas">' +
        media +
        '<button class="lb-nav lb-nav--prev" type="button" data-action="lb-prev" data-focus-key="lb-prev" aria-label="' + esc(t('lbPrev')) + '" title="' + esc(t('lbPrev')) + '"' + (lb.index <= 0 ? ' disabled' : '') + '>' + icon('chevron-left') + '</button>' +
        '<button class="lb-nav lb-nav--next" type="button" data-action="lb-next" data-focus-key="lb-next" aria-label="' + esc(t('lbNext')) + '" title="' + esc(t('lbNext')) + '"' + (lb.index >= total - 1 ? ' disabled' : '') + '>' + icon('chevron-right') + '</button>' +
      '</div>' +
      '<div class="lb-foot">' +
        '<div class="lb-copy"><strong title="' + esc(file.name) + '">' + esc(file.name) + '</strong><span>' + esc(metaParts.join(' · ')) + '</span></div>' +
        '<div class="lb-actions">' +
          '<label class="lb-select"><input class="input-check" type="checkbox" data-change="lb-select" data-focus-key="lb-select"' + (file.selected ? ' checked' : '') + '><span>' + esc(file.selected ? t('lbSelected') : t('lbSelect')) + '</span></label>' +
          '<button class="btn btn--primary btn--md" type="button" data-action="lb-download" data-focus-key="lb-download">' + icon('download') + esc(t('lbDownload')) + '</button>' +
          '<a class="btn btn--secondary btn--md" href="' + safeUrl(file.url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + esc(t('lbOpenOriginal')) + '</a>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function toggleZoom() {
    const lb = state.lightbox;
    if (!lb) return;
    const item = lb.items[lb.index];
    if (item.file.kind !== 'image') return;
    lb.zoomed = !lb.zoomed;
    const canvas = els.lb.querySelector('.lb-canvas');
    if (canvas) canvas.classList.toggle('is-zoomed', lb.zoomed);
    const btn = els.lb.querySelector('[data-action="lb-zoom"]');
    if (btn) {
      btn.innerHTML = icon(lb.zoomed ? 'zoom-out' : 'zoom-in');
      const label = lb.zoomed ? t('lbZoomOut') : t('lbZoomIn');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    }
  }

  function syncLightboxSelection() {
    const lb = state.lightbox;
    if (!lb) return;
    const file = lb.items[lb.index].file;
    const cb = els.lb.querySelector('[data-change="lb-select"]');
    if (cb) cb.checked = !!file.selected;
    const span = els.lb.querySelector('.lb-select span');
    if (span) span.textContent = file.selected ? t('lbSelected') : t('lbSelect');
  }

  // ---------------------------------------------------------------------------
  // UI: Queue view
  // ---------------------------------------------------------------------------

  function taskStatusInfo(task) {
    if (task.status === 'downloading') return { label: t('statusDownloading'), pill: 'state-pill--active' };
    if (task.status === 'done') return { label: t('statusDone'), pill: 'state-pill--done' };
    if (task.status === 'error') return { label: t('statusError'), pill: 'state-pill--error' };
    if (task.status === 'paused') return { label: t('statusPaused'), pill: 'state-pill--paused' };
    if (task.status === 'canceled') return { label: t('statusCanceled'), pill: '' };
    return { label: t('statusQueued'), pill: '' };
  }

  function taskPercent(task) {
    if (task.status === 'done') return 100;
    if (task.total > 0) return Math.min(100, Math.max(0, Math.round(task.loaded / task.total * 100)));
    return 0;
  }

  function taskMetricsHtml(task) {
    const parts = [];
    const pct = taskPercent(task);
    const modeText = task.mode === 'gm' ? t('taskModeGm') : (task.mode === 'xhr' ? t('taskModeXhr') : '');
    if (task.status === 'downloading') {
      if (task.total > 0) {
        parts.push('<strong>' + pct + '%</strong>');
        parts.push('<span>' + esc(formatBytes(task.loaded) + ' / ' + formatBytes(task.total)) + '</span>');
      } else {
        parts.push('<strong>' + esc(t('taskDownloadingUnknown')) + '</strong>');
        if (task.loaded > 0) parts.push('<span>' + esc(formatBytes(task.loaded)) + '</span>');
      }
      if (task.speed > 0) parts.push('<span>' + esc(formatSpeed(task.speed)) + '</span>');
      if (modeText) parts.push('<span class="task-hint">' + esc(modeText) + '</span>');
    } else if (task.status === 'done') {
      if (task.loaded > 0) parts.push('<strong>' + esc(formatBytes(task.loaded)) + '</strong>');
      parts.push('<span class="task-hint">' + esc(t('taskDoneHint')) + '</span>');
      if (modeText) parts.push('<span class="task-hint">' + esc(modeText) + '</span>');
    } else if (task.status === 'error') {
      parts.push('<span class="task-error">' + esc(t('taskErrorHint', { reason: task.error || t('errUnknown') })) + '</span>');
    } else if (task.status === 'paused') {
      if (task.total > 0) parts.push('<span>' + esc(formatBytes(task.loaded) + ' / ' + formatBytes(task.total)) + '</span>');
      parts.push('<span class="task-hint">' + esc(t('taskPausedHint')) + '</span>');
    } else if (task.status === 'queued') {
      parts.push('<span class="task-hint">' + esc(t('taskQueuedHint')) + '</span>');
    } else {
      parts.push('<span class="task-hint">' + esc(t('statusCanceled')) + '</span>');
    }
    return parts.join('');
  }

  function taskRowHtml(task) {
    const info = taskStatusInfo(task);
    const pct = taskPercent(task);
    const indeterminate = task.status === 'downloading' && !(task.total > 0);
    const fillCls = task.status === 'done' ? ' progress-fill--done' : (task.status === 'error' ? ' progress-fill--error' : (task.status === 'paused' ? ' progress-fill--paused' : ''));
    const kindIcon = task.kind === 'image' ? 'image' : (task.kind === 'video' ? 'film' : (task.kind === 'archive' ? 'archive' : 'file'));
    const sourceBits = [];
    if (task.artist) sourceBits.push('<span>' + esc(task.artist) + '</span>');
    if (task.title) sourceBits.push('<span>' + esc(task.title) + '</span>');
    if (task.postId) {
      const href = task.sourceUrl || postPageUrl(task.service, task.userId, task.postId);
      sourceBits.push('<a href="' + safeUrl(href) + '" data-action="work-open-post" data-service="' + esc(task.service) + '" data-user="' + esc(task.userId) + '" data-post="' + esc(task.postId) + '">' + esc(t('taskPostLink', { id: task.postId })) + '</a>');
    }
    let actions = '';
    const id = esc(task.id);
    if (task.status === 'downloading' || task.status === 'queued') {
      actions += '<button class="icon-button" type="button" data-action="queue-task-pause" data-id="' + id + '" data-focus-key="task-pause-' + id + '" aria-label="' + esc(t('taskPause')) + '" title="' + esc(t('taskPause')) + '">' + icon('pause') + '</button>';
      actions += '<button class="icon-button" type="button" data-action="queue-task-cancel" data-id="' + id + '" data-focus-key="task-cancel-' + id + '" aria-label="' + esc(t('taskCancel')) + '" title="' + esc(t('taskCancel')) + '">' + icon('x') + '</button>';
    } else if (task.status === 'paused') {
      actions += '<button class="icon-button" type="button" data-action="queue-task-resume" data-id="' + id + '" data-focus-key="task-resume-' + id + '" aria-label="' + esc(t('taskResume')) + '" title="' + esc(t('taskResume')) + '">' + icon('play') + '</button>';
      actions += '<button class="icon-button" type="button" data-action="queue-task-cancel" data-id="' + id + '" data-focus-key="task-cancel-' + id + '" aria-label="' + esc(t('taskCancel')) + '" title="' + esc(t('taskCancel')) + '">' + icon('x') + '</button>';
    } else if (task.status === 'error' || task.status === 'canceled') {
      actions += '<button class="icon-button" type="button" data-action="queue-task-retry" data-id="' + id + '" data-focus-key="task-retry-' + id + '" aria-label="' + esc(t('taskRetry')) + '" title="' + esc(t('taskRetry')) + '">' + icon('refresh') + '</button>';
    }
    actions += '<button class="icon-button" type="button" data-action="queue-task-remove" data-id="' + id + '" data-focus-key="task-remove-' + id + '" aria-label="' + esc(t('taskRemove')) + '" title="' + esc(t('taskRemove')) + '">' + icon('trash') + '</button>';
    return '<article class="task-row" data-task-row="' + id + '" data-status="' + esc(task.status) + '">' +
      '<div class="task-top">' +
        '<span class="task-kind">' + icon(kindIcon) + '</span>' +
        '<div class="task-copy">' +
          '<div class="task-name" title="' + esc(task.filename) + '">' + esc(task.filename) + '</div>' +
          '<div class="task-source">' + sourceBits.join('<span class="dot">·</span>') + '</div>' +
        '</div>' +
        '<div class="task-side">' +
          '<span class="state-pill ' + info.pill + ' js-task-status">' + esc(info.label) + '</span>' +
          '<div class="task-actions">' + actions + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="task-progress">' +
        '<div class="progress-track js-task-track' + (indeterminate ? ' is-indeterminate' : '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><div class="progress-fill' + fillCls + ' js-task-fill" style="width:' + (indeterminate ? 38 : pct) + '%"></div></div>' +
        '<div class="task-metrics js-task-metrics">' + taskMetricsHtml(task) + '</div>' +
      '</div>' +
    '</article>';
  }

  function paintTaskProgress(task) {
    if (!els) return;
    const row = els.shadow.querySelector('[data-task-row="' + task.id + '"]');
    if (!row) return;
    const pct = taskPercent(task);
    const indeterminate = task.status === 'downloading' && !(task.total > 0);
    const track = row.querySelector('.js-task-track');
    if (track) {
      track.classList.toggle('is-indeterminate', indeterminate);
      track.setAttribute('aria-valuenow', String(pct));
    }
    const fill = row.querySelector('.js-task-fill');
    if (fill) fill.style.width = (indeterminate ? 38 : pct) + '%';
    const metrics = row.querySelector('.js-task-metrics');
    if (metrics) metrics.innerHTML = taskMetricsHtml(task);
  }

  function viewQueue() {
    const q = state.queue;
    const active = q.filter((x) => x.status === 'downloading').length;
    const queued = q.filter((x) => x.status === 'queued').length;
    const done = q.filter((x) => x.status === 'done').length;
    const failed = q.filter((x) => x.status === 'error').length;
    const paused = q.filter((x) => x.status === 'paused').length;
    const canceled = q.filter((x) => x.status === 'canceled').length;
    const finished = done + canceled;
    const toolbar = '<div class="queue-toolbar">' +
      '<div class="queue-summary">' + esc(t('queueSummary', { active: active, queued: queued, done: done, failed: failed, paused: paused })) + '</div>' +
      '<div class="toolbar-group">' +
        '<label class="selection-text" for="pud-q-conc">' + esc(t('concurrencyLabel')) + '</label>' +
        '<select class="select-control" id="pud-q-conc" data-change="setting-concurrency" data-focus-key="queue-conc" style="width:78px;height:28px;font-size:11.5px;padding-left:8px">' + [1, 2, 3, 4].map((n) => '<option value="' + n + '"' + (state.settings.concurrency === n ? ' selected' : '') + '>' + esc(t('concurrencyOption', { n: n })) + '</option>').join('') + '</select>' +
      '</div>' +
      '<div class="toolbar-group">' +
        (state.paused || active + queued > 0 ? '<button class="btn btn--secondary btn--sm" type="button" data-action="' + (state.paused ? 'queue-resume-all' : 'queue-pause-all') + '" data-focus-key="queue-toggle-all">' + icon(state.paused ? 'play' : 'pause') + esc(state.paused ? t('queueResumeAll') : t('queuePauseAll')) + '</button>' : '') +
        (paused > 0 && !state.paused ? '<button class="btn btn--primary btn--sm" type="button" data-action="queue-resume-all" data-focus-key="queue-resume-all">' + icon('play') + esc(t('queueResumeAll')) + '</button>' : '') +
        (finished > 0 ? '<button class="btn btn--ghost btn--sm" type="button" data-action="queue-clear-done" data-focus-key="queue-clear-done">' + icon('trash') + esc(t('queueClearDone')) + '</button>' : '') +
        (q.length ? '<button class="btn btn--danger-ghost btn--sm" type="button" data-action="queue-clear-all" data-focus-key="queue-clear-all">' + icon('trash') + esc(t('queueClearAll')) + '</button>' : '') +
        '<button class="btn btn--ghost btn--sm" type="button" data-action="queue-view-log" data-focus-key="queue-view-log">' + icon('file') + esc(t('queueViewLog')) + '</button>' +
      '</div>' +
    '</div>';
    let banner = '';
    if (state.paused) {
      banner = '<div class="banner banner--warning queue-banner">' + icon('pause') + '<span>' + esc(t('queuePausedBanner')) + '</span></div>';
    } else if (paused > 0 && active + queued === 0) {
      banner = '<div class="banner banner--info queue-banner">' + icon('info') + '<span>' + esc(t('queueRestoredBanner', { n: paused })) + '</span></div>';
    }
    if (!q.length) {
      return '<div class="view">' + toolbar + '<div class="card empty-state"><div class="empty-icon">' + icon('inbox') + '</div><h3>' + esc(t('queueEmpty')) + '</h3><p>' + esc(t('queueEmptyDesc')) + '</p><div class="empty-actions"><button class="btn btn--primary btn--md" type="button" data-action="nav" data-view="work">' + icon('layers') + esc(t('navWork')) + '</button></div></div></div>';
    }
    return '<div class="view">' + toolbar + banner + '<div class="task-list">' + q.map((task) => taskRowHtml(task)).join('') + '</div></div>';
  }

  // ---------------------------------------------------------------------------
  // UI: History view
  // ---------------------------------------------------------------------------

  function viewHistory() {
    const h = state.history;
    const toolbar = '<div class="history-toolbar">' +
      '<div class="queue-summary">' + esc(t('historyCount', { n: h.length })) + '</div>' +
      (h.length ? '<button class="btn btn--danger-ghost btn--sm" type="button" data-action="history-clear" data-focus-key="history-clear">' + icon('trash') + esc(t('historyClear')) + '</button>' : '') +
    '</div>';
    if (!h.length) {
      return '<div class="view">' + toolbar + '<div class="card empty-state"><div class="empty-icon">' + icon('clock') + '</div><h3>' + esc(t('historyEmpty')) + '</h3><p>' + esc(t('historyEmptyDesc')) + '</p></div></div>';
    }
    const rows = h.map((rec, i) => {
      const ok = rec.status === 'done';
      const pill = ok ? 'state-pill--done' : 'state-pill--error';
      const label = ok ? t('statusDone') : t('statusError');
      const sourceBits = [];
      if (rec.artist) sourceBits.push('<span>' + esc(rec.artist) + '</span>');
      if (rec.title) sourceBits.push('<span>' + esc(rec.title) + '</span>');
      if (rec.postId) {
        const href = rec.sourceUrl || postPageUrl(rec.service, rec.userId, rec.postId);
        sourceBits.push('<a href="' + safeUrl(href) + '" data-action="work-open-post" data-service="' + esc(rec.service) + '" data-user="' + esc(rec.userId) + '" data-post="' + esc(rec.postId) + '">' + esc(t('taskPostLink', { id: rec.postId })) + '</a>');
      }
      const thumb = rec.thumb ? '<img src="' + safeUrl(rec.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
      const thumbIcon = rec.kind === 'video' ? 'film' : (rec.kind === 'archive' ? 'archive' : (rec.kind === 'image' ? 'image' : 'file'));
      return '<div class="history-row">' +
        '<span class="history-thumb' + (rec.thumb ? '' : ' is-broken') + '">' + thumb + '<span class="media-placeholder">' + icon(thumbIcon) + '</span></span>' +
        '<span class="history-time">' + esc(formatDateTime(rec.time)) + '</span>' +
        '<div class="history-copy">' +
          '<div class="history-name" title="' + esc(rec.filename) + '">' + esc(rec.filename) + '</div>' +
          '<div class="history-source">' + sourceBits.join('<span class="dot">·</span>') + (rec.error ? '<span class="card-status card-status--error">' + esc(rec.error) + '</span>' : '') + '</div>' +
        '</div>' +
        '<span class="history-size">' + esc(rec.size > 0 ? formatBytes(rec.size) : '—') + '</span>' +
        '<span class="state-pill ' + pill + '">' + esc(label) + '</span>' +
        '<div class="history-actions">' +
          '<button class="icon-button" type="button" data-action="history-redownload" data-id="' + esc(rec.id) + '" data-focus-key="hist-redl-' + i + '" aria-label="' + esc(t('historyRedownload')) + '" title="' + esc(t('historyRedownload')) + '">' + icon('download') + '</button>' +
          '<button class="icon-button" type="button" data-action="history-remove" data-id="' + esc(rec.id) + '" data-focus-key="hist-rm-' + i + '" aria-label="' + esc(t('historyRemove')) + '" title="' + esc(t('historyRemove')) + '">' + icon('trash') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
    return '<div class="view">' + toolbar + '<div class="history-list">' + rows + '</div></div>';
  }

  // ---------------------------------------------------------------------------
  // UI: Settings view
  // ---------------------------------------------------------------------------

  function templatePreview() {
    const sample = { artist: 'Christian Arsov', userId: '121662835', service: 'patreon', postId: '179457462', title: 'Demon VVitch Part 2', page: 1, name: 'DSC_0130.jpg', published: '2026-12-26T18:41:19' };
    return formatFilename(sample);
  }

  function logListHtml() {
    const logs = state.logs;
    if (!logs.length) return '<div class="log-empty">' + esc(t('logEmpty')) + '</div>';
    const list = logs.slice(-MAX_LOGS).reverse();
    return list.map((e) => {
      const lvl = String(e.level || 'info');
      return '<div class="log-row log-row--' + esc(lvl) + '">' +
        '<span class="log-time">' + esc(formatLogTime(e.t)) + '</span>' +
        '<span class="log-level">' + esc(lvl.toUpperCase()) + '</span>' +
        '<span class="log-event" title="' + esc(e.event) + '">' + esc(e.event) + '</span>' +
        '<span class="log-msg">' + esc(e.message) + (e.data !== null && e.data !== undefined ? ' <span class="muted">' + esc(safeJson(e.data)) + '</span>' : '') + '</span>' +
      '</div>';
    }).join('');
  }

  function viewSettings() {
    const s = state.settings;
    const tplMode = s.templateMode === 'custom' ? 'custom' : 'default';
    const tplModeOptions = [['default', t('settingsTemplateModeDefault')], ['custom', t('settingsTemplateModeCustom')]];
    const varRows = TEMPLATE_VARS.map((v) => '<tr><td><span class="token">' + esc(v.token) + '</span></td><td>' + esc(t(v.meaningKey)) + '</td><td>' + esc(t(v.sourceKey)) + '</td></tr>').join('');
    const tplField = '<div class="setting-field">' +
      '<div class="setting-field-top"><label for="pud-tpl-mode">' + esc(t('settingsTemplateModeLabel')) + '</label></div>' +
      '<select class="select-control" id="pud-tpl-mode" data-change="setting-template-mode" data-focus-key="setting-template-mode" aria-label="' + esc(t('settingsTemplateModeLabel')) + '">' + tplModeOptions.map((o) => '<option value="' + o[0] + '"' + (tplMode === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' +
      '<p class="helper">' + esc(t('settingsTemplateModeHelper')) + '</p>' +
      (tplMode === 'custom'
        ? '<div class="setting-field-top" style="margin-top:6px"><label for="pud-tpl">' + esc(t('settingsTemplateLabel')) + '</label><button class="btn btn--text" type="button" data-action="settings-reset-template" data-focus-key="settings-reset-template">' + esc(t('settingsTemplateReset')) + '</button></div>' +
          '<input class="text-input" id="pud-tpl" type="text" data-input="setting-template" data-change="setting-template-commit" data-focus-key="setting-template" value="' + esc(s.template) + '" autocomplete="off" spellcheck="false">' +
          '<p class="helper">' + esc(t('settingsTemplateCustomHelper')) + '</p>'
        : '<p class="helper">' + esc(t('settingsTemplateDefaultHelper')) + '</p>') +
      '<div class="tpl-vars">' +
        '<div class="tpl-vars-title">' + esc(t('settingsTemplateVarsTitle')) + '</div>' +
        '<table class="tpl-table"><thead><tr><th>' + esc(t('settingsTemplateColVar')) + '</th><th>' + esc(t('settingsTemplateColMeaning')) + '</th><th>' + esc(t('settingsTemplateColSource')) + '</th></tr></thead><tbody>' + varRows + '</tbody></table>' +
      '</div>' +
      '<p class="preview-line" id="pud-tpl-preview">' + esc(t('settingsTemplatePreview', { name: templatePreview() })) + '</p>' +
    '</div>';
    const modeOptions = [['auto', t('settingsModeAuto')], ['xhr', t('settingsModeXhr')], ['gm', t('settingsModeGm')]];
    const themeOptions = [['auto', t('settingsThemeAuto')], ['light', t('settingsThemeLight')], ['dark', t('settingsThemeDark')]];
    const langOptions = [['zh-CN', t('settingsLangZh')], ['en', t('settingsLangEn')]];
    const finished = state.queue.filter((x) => x.status === 'done' || x.status === 'canceled').length;
    return '<div class="view"><div class="settings-stack">' +
      '<section class="card setting-card">' +
        '<h3>' + esc(t('settingsDownloadSection')) + '</h3>' +
        tplField +
        '<div class="setting-row">' +
          '<div class="setting-row-copy"><div class="setting-label">' + esc(t('settingsConcurrencyLabel')) + '</div><p class="helper">' + esc(t('settingsConcurrencyHelper')) + '</p></div>' +
          '<select class="select-control select-control--sm" data-change="setting-concurrency" data-focus-key="setting-concurrency" aria-label="' + esc(t('settingsConcurrencyLabel')) + '">' + [1, 2, 3, 4].map((n) => '<option value="' + n + '"' + (s.concurrency === n ? ' selected' : '') + '>' + esc(t('concurrencyOption', { n: n })) + '</option>').join('') + '</select>' +
        '</div>' +
        '<div class="setting-row">' +
          '<div class="setting-row-copy"><div class="setting-label">' + esc(t('settingsModeLabel')) + '</div><p class="helper">' + esc(t('settingsModeHelper')) + '</p></div>' +
          '<select class="select-control" data-change="setting-mode" data-focus-key="setting-mode" aria-label="' + esc(t('settingsModeLabel')) + '">' + modeOptions.map((o) => '<option value="' + o[0] + '"' + (s.downloadMode === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' +
        '</div>' +
      '</section>' +
      '<section class="card setting-card">' +
        '<h3>' + esc(t('settingsAppearanceSection')) + '</h3>' +
        '<div class="setting-row">' +
          '<div class="setting-row-copy"><div class="setting-label">' + esc(t('settingsLangLabel')) + '</div></div>' +
          '<select class="select-control select-control--sm" data-change="setting-lang" data-focus-key="setting-lang" aria-label="' + esc(t('settingsLangLabel')) + '">' + langOptions.map((o) => '<option value="' + o[0] + '"' + (s.lang === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' +
        '</div>' +
        '<div class="setting-row">' +
          '<div class="setting-row-copy"><div class="setting-label">' + esc(t('settingsThemeLabel')) + '</div></div>' +
          '<select class="select-control select-control--sm" data-change="setting-theme" data-focus-key="setting-theme" aria-label="' + esc(t('settingsThemeLabel')) + '">' + themeOptions.map((o) => '<option value="' + o[0] + '"' + (s.theme === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' +
        '</div>' +
      '</section>' +
      '<section class="card setting-card">' +
        '<h3>' + esc(t('settingsDataSection')) + '</h3>' +
        '<div class="setting-row">' +
          '<div class="setting-row-copy"><div class="setting-label">' + esc(t('settingsClearHistoryLabel')) + '</div><p class="helper">' + esc(t('settingsClearHistoryHelper', { n: state.history.length })) + '</p></div>' +
          '<button class="btn btn--danger-ghost btn--sm" type="button" data-action="settings-clear-history" data-focus-key="settings-clear-history"' + (state.history.length ? '' : ' disabled') + '>' + icon('trash') + esc(t('historyClear')) + '</button>' +
        '</div>' +
        '<div class="setting-row">' +
          '<div class="setting-row-copy"><div class="setting-label">' + esc(t('settingsClearQueueLabel')) + '</div><p class="helper">' + esc(t('settingsClearQueueHelper')) + '</p></div>' +
          '<button class="btn btn--secondary btn--sm" type="button" data-action="queue-clear-done" data-focus-key="settings-clear-queue"' + (finished ? '' : ' disabled') + '>' + icon('trash') + esc(t('queueClearDone')) + '</button>' +
        '</div>' +
        '<div class="setting-row">' +
          '<div class="setting-row-copy"><div class="setting-label">' + esc(t('settingsStorageLabel')) + '</div><p class="helper">' + esc(storageKind === 'gm' ? t('settingsStorageGm') : t('settingsStorageLocal')) + '</p></div>' +
        '</div>' +
      '</section>' +
      '<section class="card setting-card" id="pud-log-section">' +
        '<div class="section-head" style="margin-bottom:6px"><h3>' + esc(t('settingsLogSection')) + '</h3><span class="count" id="pud-log-count">' + esc(t('logCount', { n: state.logs.length })) + '</span><span class="spacer"></span>' +
          '<div class="log-actions">' +
            '<button class="btn btn--secondary btn--sm" type="button" data-action="log-copy" data-focus-key="log-copy">' + icon('copy') + esc(t('logCopy')) + '</button>' +
            '<button class="btn btn--secondary btn--sm" type="button" data-action="log-export" data-focus-key="log-export">' + icon('download') + esc(t('logExport')) + '</button>' +
            '<button class="btn btn--danger-ghost btn--sm" type="button" data-action="log-clear" data-focus-key="log-clear"' + (state.logs.length ? '' : ' disabled') + '>' + icon('trash') + esc(t('logClear')) + '</button>' +
          '</div>' +
        '</div>' +
        '<p class="helper">' + esc(t('settingsLogHelper')) + '</p>' +
        '<div class="log-list" id="pud-log-list">' + logListHtml() + '</div>' +
      '</section>' +
      '<section class="card setting-card">' +
        '<h3>' + esc(t('settingsAboutSection')) + '</h3>' +
        '<p class="about-line"><strong>' + esc(t('appFullName')) + '</strong> · ' + esc(t('settingsAboutVersion', { v: VERSION })) + '</p>' +
        '<p class="about-line">' + esc(t('settingsAboutDesc')) + '</p>' +
        '<p class="about-line muted">' + esc(t('settingsAboutNote')) + '</p>' +
      '</section>' +
    '</div></div>';
  }

  // ---------------------------------------------------------------------------
  // UI: Confirm dialog + toasts
  // ---------------------------------------------------------------------------

  function openConfirm(opts) {
    return new Promise((resolve) => {
      state.confirm = {
        title: opts.title || '',
        message: opts.message || '',
        note: opts.note || '',
        confirmLabel: opts.confirmLabel || t('confirmOk'),
        cancelLabel: opts.cancelLabel || t('confirmCancel'),
        danger: opts.danger !== false,
        resolve: resolve,
      };
      renderConfirm();
      const btn = els.confirm.querySelector('[data-action="confirm-yes"]');
      if (btn) btn.focus();
    });
  }

  function settleConfirm(result) {
    const c = state.confirm;
    if (!c) return;
    state.confirm = null;
    renderConfirm();
    try { c.resolve(result); } catch (e) { /* ignore */ }
  }

  function renderConfirm() {
    if (!els) return;
    const c = state.confirm;
    if (!c) {
      els.confirm.hidden = true;
      els.confirm.innerHTML = '';
      return;
    }
    els.confirm.hidden = false;
    els.confirm.innerHTML = '<div class="confirm-dialog" role="alertdialog" aria-modal="true" aria-label="' + esc(c.title) + '" tabindex="-1">' +
      '<div class="confirm-body">' +
        '<span class="confirm-icon' + (c.danger ? '' : ' confirm-icon--info') + '">' + icon(c.danger ? 'alert' : 'info') + '</span>' +
        '<div class="confirm-copy"><h3>' + esc(c.title) + '</h3><p>' + esc(c.message) + '</p></div>' +
      '</div>' +
      (c.note ? '<div class="confirm-note">' + icon('info') + '<span>' + esc(c.note) + '</span></div>' : '') +
      '<div class="confirm-actions">' +
        '<button class="btn btn--secondary btn--md" type="button" data-action="confirm-no" data-focus-key="confirm-no">' + esc(c.cancelLabel) + '</button>' +
        '<button class="btn ' + (c.danger ? 'btn--danger' : 'btn--primary') + ' btn--md" type="button" data-action="confirm-yes" data-focus-key="confirm-yes">' + esc(c.confirmLabel) + '</button>' +
      '</div>' +
    '</div>';
  }

  function toast(message, tone) {
    if (!els) return;
    const el = document.createElement('div');
    el.className = 'toast toast--' + (tone || 'info');
    el.innerHTML = '<span class="toast-dot"></span><span>' + esc(message) + '</span>';
    els.toasts.appendChild(el);
    while (els.toasts.children.length > 3) els.toasts.removeChild(els.toasts.firstChild);
    setTimeout(() => {
      try { if (el.parentNode) el.parentNode.removeChild(el); } catch (e) { /* ignore */ }
    }, 3400);
  }

  // ---------------------------------------------------------------------------
  // Panel + view control
  // ---------------------------------------------------------------------------

  function openPanel(view) {
    if (!els) return;
    state.panelOpen = true;
    if (view) state.view = view;
    else if (!state.view) state.view = 'work';
    render();
    try { els.panel.focus({ preventScroll: true }); } catch (e) { try { els.panel.focus(); } catch (e2) { /* ignore */ } }
  }

  function closePanel() {
    if (!els) return;
    if (state.confirm) settleConfirm(false);
    if (state.lightbox) closeLightbox();
    state.panelOpen = false;
    render();
    try { els.launcher.focus({ preventScroll: true }); } catch (e) { try { els.launcher.focus(); } catch (e2) { /* ignore */ } }
  }

  function togglePanel() {
    if (state.panelOpen) closePanel();
    else openPanel();
  }

  function setView(view) {
    if (!view) return;
    if (state.view === view) {
      renderView();
      return;
    }
    state.view = view;
    if (view !== 'manager' && state.lightbox) closeLightbox();
    render();
    els.view.scrollTop = 0;
  }

  function refreshWork() {
    if (state.post) {
      loadPost(state.post.service, state.post.userId, state.post.postId, {
        artist: state.post.artist || artistNameFor(state.post.service, state.post.userId),
        originCreator: state.post.originCreator || null,
      });
      return;
    }
    if (state.creator) {
      loadCreator(state.creator.service, state.creator.userId, { offset: state.creator.offset || 0, splitKey: state.splitKey || '' });
      return;
    }
    const route = state.route || parseRoute();
    if (route.type === 'post') loadPost(route.service, route.userId, route.postId, { artist: artistNameFor(route.service, route.userId) });
    else if (route.type === 'creator') loadCreator(route.service, route.userId, { offset: route.offset || 0 });
    else render();
  }

  // ---------------------------------------------------------------------------
  // Navigation stack (creator <-> post, panel views)
  // ---------------------------------------------------------------------------

  function restoreCreatorFromCache(service, userId, offset, splitKey) {
    const hit = state.creatorCache[creatorCacheKey(service, userId, offset || 0)];
    if (!hit || !hit.creator) return false;
    state.creator = hit.creator;
    state.post = null;
    state.view = 'work';
    state.creatorRangeA = '';
    state.creatorRangeB = '';
    const want = splitKey !== undefined ? splitKey : (hit.splitKey || '');
    state.splitKey = want && hit.creator.posts.some((p) => 'post:' + p.id === want) ? want : '';
    state.splitScrollToActive = true;
    render();
    if (els) els.view.scrollTop = hit.scrollTop || 0;
    return true;
  }

  function openPostFromCreator(post) {
    const c = state.creator;
    if (!c) return;
    cacheCreator(c, els ? els.view.scrollTop : 0, state.splitKey || '');
    state.backStack.push({ type: 'creator', service: c.service, userId: c.userId, name: c.name, offset: c.offset || 0, splitKey: state.splitKey || '' });
    const path = '/' + c.service + '/user/' + c.userId + '/post/' + post.id;
    try {
      history.pushState({}, '', path);
    } catch (e) {
      location.href = location.origin + path;
      return;
    }
    lastHref = location.href;
    state.route = parseRoute();
    state.view = 'work';
    state.creator = null;
    log('info', 'nav', '创作者 → 帖子：' + post.id, { from: c.name, postId: post.id });
    loadPost(c.service, c.userId, post.id, { artist: c.name, originCreator: { service: c.service, userId: c.userId, name: c.name }, selection: exportPostSelection(post) });
  }

  function openPostFromView(service, userId, postId, opts) {
    opts = opts || {};
    const fromView = state.view;
    if (state.view !== 'work') {
      state.backStack.push({ type: 'view', view: state.view });
    } else if (state.post) {
      state.backStack.push({ type: 'post', service: state.post.service, userId: state.post.userId, postId: state.post.postId });
    }
    state.view = 'work';
    log('info', 'nav', '面板内打开帖子：' + postId, { from: fromView, service: service, userId: userId });
    loadPost(service, userId, postId, { artist: opts.artist || artistNameFor(service, userId) });
  }

  function openCreatorPage(service, userId) {
    if (state.creator && state.creator.service === service && state.creator.userId === userId) {
      setView('work');
      return;
    }
    const path = '/' + service + '/user/' + userId;
    try {
      history.pushState({}, '', path);
    } catch (e) {
      location.href = location.origin + path;
      return;
    }
    lastHref = location.href;
    state.route = parseRoute();
    state.post = null;
    state.view = 'work';
    log('info', 'nav', '打开创作者：' + service + '/' + userId);
    if (restoreCreatorFromCache(service, userId, 0)) return;
    loadCreator(service, userId, { offset: 0 });
  }

  function goBackFromPost() {
    const entry = state.backStack.pop();
    if (entry) {
      if (entry.type === 'creator') {
        const offset = entry.offset || 0;
        const prevPost = state.post;
        const prevSel = prevPost && prevPost.status === 'ready' && prevPost.service === entry.service && prevPost.userId === entry.userId ? exportPostSelection(prevPost) : null;
        const prevPostId = prevPost ? prevPost.postId : '';
        if (prevSel && prevPostId) syncSelectionToCreator(entry.service, entry.userId, prevPostId, prevSel);
        const path = '/' + entry.service + '/user/' + entry.userId + (offset > 0 ? '?o=' + offset : '');
        try { history.pushState({}, '', path); } catch (e) { /* ignore */ }
        lastHref = location.href;
        state.route = parseRoute();
        state.post = null;
        state.view = 'work';
        log('info', 'nav', '返回创作者：' + entry.name, { service: entry.service, userId: entry.userId, offset: offset, splitKey: entry.splitKey || '' });
        if (restoreCreatorFromCache(entry.service, entry.userId, offset, entry.splitKey || '')) return;
        loadCreator(entry.service, entry.userId, { offset: offset, splitKey: entry.splitKey || '', selection: prevSel && prevPostId ? { postId: prevPostId, sel: prevSel } : null });
        return;
      }
      if (entry.type === 'view') {
        state.view = entry.view;
        log('info', 'nav', '返回视图：' + entry.view);
        render();
        return;
      }
      if (entry.type === 'post') {
        const path = '/' + entry.service + '/user/' + entry.userId + '/post/' + entry.postId;
        try { history.pushState({}, '', path); } catch (e) { /* ignore */ }
        lastHref = location.href;
        state.route = parseRoute();
        state.view = 'work';
        log('info', 'nav', '返回上一帖：' + entry.postId);
        const cached = state.postCache[postKey(entry.service, entry.userId, entry.postId)];
        if (cached) {
          state.post = cached;
          state.creator = null;
          state.postFilter = 'all';
          state.splitKey = '';
          render();
          return;
        }
        loadPost(entry.service, entry.userId, entry.postId, { artist: artistNameFor(entry.service, entry.userId) });
        return;
      }
    }
    const post = state.post;
    if (post) {
      const path = '/' + post.service + '/user/' + post.userId;
      try { history.pushState({}, '', path); } catch (e) { /* ignore */ }
      lastHref = location.href;
      state.route = parseRoute();
      state.post = null;
      state.view = 'work';
      log('info', 'nav', '返回创作者页面', { service: post.service, userId: post.userId });
      if (restoreCreatorFromCache(post.service, post.userId, 0)) return;
      loadCreator(post.service, post.userId, { offset: 0 });
    }
  }

  // ---------------------------------------------------------------------------
  // Selection + enqueue actions
  // ---------------------------------------------------------------------------

  function deselectWork() {
    const items = selectedWorkItems();
    if (!items.length) return;
    items.forEach((it) => {
      if (it.type === 'file') it.file.selected = false;
      else if (it.type === 'link') it.link.selected = false;
    });
    log('info', 'select', '取消所选：' + items.length, { count: items.length });
    renderBackground();
    toast(t('workDeselected', { n: items.length }), 'info');
  }

  function selectVisible(checked) {
    if (state.post && state.post.status === 'ready') {
      postVisibleItems(state.post, state.postFilter).forEach((it) => {
        if (it.type === 'file') it.file.selected = checked;
        else if (it.type === 'link') it.link.selected = checked;
      });
      renderBackground();
    }
  }

  function invertVisible() {
    if (state.post && state.post.status === 'ready') {
      postVisibleItems(state.post, state.postFilter).forEach((it) => {
        if (it.type === 'file') it.file.selected = !it.file.selected;
        else if (it.type === 'link') it.link.selected = !it.link.selected;
      });
      renderBackground();
    }
  }

  function creatorSelectVisible(checked) {
    const c = state.creator;
    if (!c || c.status !== 'ready') return;
    creatorVisiblePosts(c).forEach((p) => {
      if (!p.filesLoaded) return;
      const content = creatorFilteredContent(p);
      content.files.forEach((f) => { f.selected = checked; });
      content.links.forEach((l) => { l.selected = checked; });
    });
    renderBackground();
  }

  function creatorInvertVisible() {
    const c = state.creator;
    if (!c || c.status !== 'ready') return;
    creatorVisiblePosts(c).forEach((p) => {
      if (!p.filesLoaded) return;
      const content = creatorFilteredContent(p);
      content.files.forEach((f) => { f.selected = !f.selected; });
      content.links.forEach((l) => { l.selected = !l.selected; });
    });
    renderBackground();
  }

  function addSelectedToCart() {
    const items = [];
    if (state.post && state.post.status === 'ready') {
      const post = state.post;
      (post.files || []).forEach((f) => { if (f.selected) items.push(cartItemFromFile(f, post, null)); });
      (post.links || []).forEach((l) => { if (l.selected) items.push(cartItemFromLink(l, post, null)); });
    } else if (state.creator && state.creator.status === 'ready') {
      const c = state.creator;
      c.posts.forEach((p) => {
        if (!p.filesLoaded) return;
        (p.files || []).forEach((f) => { if (f.selected) items.push(cartItemFromFile(f, p, c)); });
        (p.links || []).forEach((l) => { if (l.selected) items.push(cartItemFromLink(l, p, c)); });
      });
    }
    if (!items.length) {
      toast(t('cartNoSelection'), 'info');
      return;
    }
    const res = addItemsToCart(items);
    if (res.added && res.dup) toast(t('cartAddedPartial', { added: res.added, dup: res.dup }), 'success');
    else if (res.added) toast(t('cartAdded', { n: res.added }), 'success');
    else toast(t('cartAddedDup', { n: res.dup }), 'info');
    log('info', 'cart-add', '加入下载清单：新增 ' + res.added + '，已存在 ' + res.dup, { added: res.added, dup: res.dup, total: state.cart.length });
    renderBackground();
  }

  function downloadCartItems(items) {
    const list = (items || []).filter(Boolean);
    if (!list.length) {
      toast(t('noSelection'), 'info');
      return;
    }
    const files = list.filter((it) => it.type === 'file' && it.url);
    const links = list.filter((it) => it.type === 'link' && it.url);
    let added = 0;
    files.forEach((it) => {
      const ctx = { service: it.service, userId: it.userId, postId: it.postId, title: it.postTitle, artist: it.artist, published: it.published, sourceUrl: it.sourceUrl };
      state.queue.push(makeTask({ url: it.url, altUrl: it.altUrl, name: it.name, kind: it.kind, page: it.page, thumb: it.thumb || '' }, ctx));
      added += 1;
    });
    if (added) {
      log('info', 'enqueue', '下载清单加入队列：' + added + ' 个文件', { count: added, from: 'cart' });
      saveQueueNow();
      pump();
      updateLauncher();
      toast(t('queuedToast', { n: added }), 'success');
    }
    if (links.length) {
      copyText(links.map((it) => it.url).join('\n')).then((ok) => {
        toast(ok ? t('cartLinksCopied', { n: links.length }) : t('cartLinksCopyFailed'), ok ? 'success' : 'error');
        log(ok ? 'info' : 'warn', 'copy-url', ok ? '下载清单复制链接：' + links.length : '下载清单复制链接失败', { count: links.length });
      });
    }
    renderBackground();
  }

  function removeCartItems(ids) {
    const set = {};
    (ids || []).forEach((id) => { set[id] = 1; });
    const before = state.cart.length;
    state.cart = state.cart.filter((it) => !set[it.id]);
    const removed = before - state.cart.length;
    if (!removed) return 0;
    if (!state.cart.length) {
      state.cartWorkFilter = 'all';
      state.cartCollapsed = {};
    }
    saveCartNow();
    log('info', 'cart-remove', '移除下载清单条目：' + removed, { removed: removed, total: state.cart.length });
    renderBackground();
    return removed;
  }

  function copySelectedLinks(links) {
    const urls = (links || []).map((l) => l.url).filter(Boolean);
    if (!urls.length) return;
    copyText(urls.join('\n')).then((ok) => {
      toast(ok ? t('cartLinksCopied', { n: urls.length }) : t('cartLinksCopyFailed'), ok ? 'success' : 'error');
      log(ok ? 'info' : 'warn', 'copy-url', ok ? '复制所选链接：' + urls.length : '复制所选链接失败', { count: urls.length });
    });
  }

  function downloadSelected() {
    if (state.post && state.post.status === 'ready') {
      const files = state.post.files.filter((f) => f.selected);
      const links = (state.post.links || []).filter((l) => l.selected);
      if (!files.length && !links.length) {
        toast(t('noSelection'), 'info');
        return;
      }
      if (files.length) {
        enqueueFiles(files, {
          service: state.post.service, userId: state.post.userId, postId: state.post.postId,
          title: state.post.title, artist: state.post.artist, published: state.post.published, sourceUrl: state.post.sourceUrl,
        });
      }
      if (links.length) copySelectedLinks(links);
      return;
    }
    if (state.creator && state.creator.status === 'ready') {
      const c = state.creator;
      let added = 0;
      const links = [];
      c.posts.forEach((p) => {
        const files = (p.files || []).filter((f) => f.selected);
        files.forEach((f) => {
          state.queue.push(makeTask(f, { service: c.service, userId: c.userId, postId: p.id, title: p.title, artist: c.name, published: p.published, sourceUrl: p.sourceUrl }));
          added += 1;
        });
        (p.links || []).forEach((l) => { if (l.selected) links.push(l); });
      });
      if (!added && !links.length) {
        toast(t('noSelection'), 'info');
        return;
      }
      if (added) {
        log('info', 'enqueue', '加入队列：' + added + ' 个文件', { count: added, from: 'creator' });
        saveQueueNow();
        pump();
        renderBackground();
        updateLauncher();
        toast(t('queuedToast', { n: added }), 'success');
      }
      if (links.length) copySelectedLinks(links);
      return;
    }
    toast(t('noSelection'), 'info');
  }

  function itemDownloadByKey(key) {
    const item = findItemByKey(key);
    if (!item || item.type !== 'file') return;
    const f = item.file;
    const post = item.post || {};
    let ctx;
    if (state.creator) {
      ctx = { service: state.creator.service, userId: state.creator.userId, postId: post.id || '', title: post.title || '', artist: state.creator.name || '', published: post.published || '', sourceUrl: post.sourceUrl || '' };
    } else {
      ctx = { service: post.service || '', userId: post.userId || '', postId: post.postId || '', title: post.title || '', artist: post.artist || '', published: post.published || '', sourceUrl: post.sourceUrl || '' };
    }
    enqueueFiles([f], ctx);
  }

  async function copyUrlValue(url) {
    if (!url) return;
    const ok = await copyText(url);
    toast(ok ? t('linkCopied') : t('linkCopyFailed'), ok ? 'success' : 'error');
    log(ok ? 'info' : 'warn', 'copy-url', ok ? '已复制链接：' + url : '复制链接失败', { url: url });
  }

  async function itemCopyUrlByKey(key) {
    const item = findItemByKey(key);
    if (!item) return;
    const url = item.type === 'link' ? item.link.url : item.file.url;
    await copyUrlValue(url);
  }

  async function togglePostExpanded(postId) {
    const c = state.creator;
    if (!c) return;
    const post = c.posts.find((p) => p.id === postId);
    if (!post) return;
    if (post.expanded) {
      post.expanded = false;
      renderView();
      return;
    }
    post.expanded = true;
    renderView();
    if (!post.filesLoaded) {
      await ensurePostFiles(post);
      if (state.creator === c) renderView();
    }
  }

  async function handlePostSelect(postId, checked) {
    const c = state.creator;
    if (!c) return;
    const post = c.posts.find((p) => p.id === postId);
    if (!post) return;
    if (!post.filesLoaded) {
      await ensurePostFiles(post);
      if (state.creator !== c) return;
    }
    const content = creatorFilteredContent(post);
    content.files.forEach((f) => { f.selected = checked; });
    content.links.forEach((l) => { l.selected = checked; });
    renderBackground();
  }

  async function togglePostSelectAll(postId) {
    const c = state.creator;
    if (!c) return;
    const post = c.posts.find((p) => p.id === postId);
    if (!post) return;
    if (!post.filesLoaded) {
      await ensurePostFiles(post);
      if (state.creator !== c) return;
    }
    const content = creatorFilteredContent(post);
    const files = content.files;
    const links = content.links;
    const allSel = (files.length + links.length) > 0 && files.every((f) => f.selected) && links.every((l) => l.selected);
    files.forEach((f) => { f.selected = !allSel; });
    links.forEach((l) => { l.selected = !allSel; });
    renderBackground();
  }

  async function downloadSinglePost(postId) {
    const c = state.creator;
    if (!c) return;
    const post = c.posts.find((p) => p.id === postId);
    if (!post) return;
    if (!post.filesLoaded) {
      await ensurePostFiles(post);
      if (state.creator !== c) return;
      renderView();
    }
    const files = (post.files || []).filter((f) => f.url);
    if (!files.length) {
      toast(t('workPostNoFiles'), 'info');
      return;
    }
    enqueueFiles(files, { service: c.service, userId: c.userId, postId: post.id, title: post.title, artist: c.name, published: post.published, sourceUrl: post.sourceUrl });
  }

  async function downloadAllPosts() {
    const c = state.creator;
    if (!c || c.status !== 'ready') return;
    const posts = c.posts.slice();
    if (!posts.length) return;
    for (let i = 0; i < posts.length; i += 1) {
      if (!posts[i].filesLoaded) await ensurePostFiles(posts[i]);
    }
    if (state.creator !== c) return;
    const totalFiles = posts.reduce((n, p) => n + (p.files ? p.files.length : 0), 0);
    if (!totalFiles) {
      toast(t('workNoFiles'), 'info');
      return;
    }
    const ok = await openConfirm({
      title: t('confirmDownloadAllTitle'),
      message: t('confirmDownloadAllBody', { posts: posts.length, files: totalFiles }),
      note: c.hasMore ? t('confirmDownloadAllMore', { loaded: c.posts.length, total: creatorTotal(c) }) : '',
      confirmLabel: t('confirmDownloadAllOk'),
      danger: false,
    });
    if (!ok) return;
    let added = 0;
    posts.forEach((p) => {
      const files = (p.files || []).filter((f) => f.url);
      if (!files.length) return;
      files.forEach((f) => {
        state.queue.push(makeTask(f, { service: c.service, userId: c.userId, postId: p.id, title: p.title, artist: c.name, published: p.published, sourceUrl: p.sourceUrl }));
        added += 1;
      });
    });
    if (added) {
      log('info', 'enqueue', '下载全部已加载帖子：' + added + ' 个文件', { count: added, posts: posts.length });
      saveQueueNow();
      pump();
      renderBackground();
      updateLauncher();
      toast(t('queuedToast', { n: added }), 'success');
    }
  }

  function openCartPreview(id) {
    const visible = cartVisibleItems().filter((it) => it.type === 'file' && (it.kind === 'image' || it.kind === 'video'));
    const items = visible.map((it) => ({
      file: { key: it.id, cartId: it.id, name: it.name, url: it.url, altUrl: it.altUrl, thumb: it.thumb, kind: it.kind, selected: it.selected, page: it.page },
      post: { postId: it.postId, id: it.postId, title: it.postTitle, artist: it.artist, service: it.service, userId: it.userId, sourceUrl: it.sourceUrl, published: it.published },
    }));
    const idx = items.findIndex((x) => x.file.cartId === id);
    if (idx >= 0) openLightbox(items, idx);
  }

  function openPreviewByKey(key) {
    let items = [];
    if (state.view === 'manager') {
      openCartPreview(key);
      return;
    } else if (state.post && state.post.status === 'ready') {
      const visible = postVisibleItems(state.post, state.postFilter);
      items = visible.filter((it) => it.type === 'file' && (it.kind === 'image' || it.kind === 'video')).map((it) => ({ file: it.file, post: state.post }));
    }
    const idx = items.findIndex((it) => it.file.key === key);
    if (idx >= 0) openLightbox(items, idx);
  }

  function lightboxDownload() {
    const lb = state.lightbox;
    if (!lb) return;
    const item = lb.items[lb.index];
    const file = item.file;
    const post = item.post || {};
    const svc = post.service || (state.creator && state.creator.service) || '';
    const uid = post.userId || (state.creator && state.creator.userId) || '';
    const pid = post.postId || post.id || '';
    const artist = post.artist || (state.creator && state.creator.name) || '';
    const ctx = {
      service: svc, userId: uid, postId: pid,
      title: post.title || '', artist: artist, published: post.published || '', sourceUrl: post.sourceUrl || '',
    };
    enqueueFiles([file], ctx);
  }

  async function confirmClearHistory() {
    if (!state.history.length) return;
    const ok = await openConfirm({
      title: t('historyClearConfirmTitle'),
      message: t('historyClearConfirmBody', { n: state.history.length }),
      confirmLabel: t('historyClear'),
      danger: true,
    });
    if (ok) clearHistory();
  }

  async function confirmClearFinished() {
    const n = state.queue.filter((x) => x.status === 'done' || x.status === 'canceled').length;
    if (!n) return;
    const ok = await openConfirm({
      title: t('queueClearDoneConfirmTitle'),
      message: t('queueClearDoneConfirmBody', { n: n }),
      confirmLabel: t('queueClearDone'),
      danger: true,
    });
    if (ok) clearFinishedTasks();
  }

  async function confirmClearQueue() {
    if (!state.queue.length) return;
    const ok = await openConfirm({
      title: t('queueClearAllConfirmTitle'),
      message: t('queueClearAllConfirmBody', { n: state.queue.length }),
      confirmLabel: t('queueClearAll'),
      danger: true,
    });
    if (ok) clearQueue();
  }

  async function confirmClearCart() {
    if (!state.cart.length) return;
    const ok = await openConfirm({
      title: t('cartClearConfirmTitle'),
      message: t('cartClearConfirmBody', { n: state.cart.length }),
      confirmLabel: t('cartClear'),
      danger: true,
    });
    if (!ok) return;
    state.cart = [];
    state.cartWorkFilter = 'all';
    state.cartCollapsed = {};
    saveCartNow();
    log('info', 'cart-clear', '清空下载清单');
    renderBackground();
    toast(t('cartCleared'), 'info');
  }

  async function confirmClearLogs() {
    if (!state.logs.length) return;
    const ok = await openConfirm({
      title: t('logClearConfirmTitle'),
      message: t('logClearConfirmBody', { n: state.logs.length }),
      confirmLabel: t('logClear'),
      danger: true,
    });
    if (!ok) return;
    state.logs = [];
    saveLogsNow();
    renderView();
    toast(t('logCleared'), 'info');
  }

  function resetTemplate() {
    state.settings.template = DEFAULT_SETTINGS.template;
    saveSettingsNow();
    refreshPendingFilenames();
    log('info', 'settings', '恢复默认文件名模板', { key: 'template', value: state.settings.template });
    renderView();
    const input = els.shadow.getElementById('pud-tpl');
    if (input) {
      input.value = state.settings.template;
      try { input.focus(); } catch (e) { /* ignore */ }
    }
    toast(t('settingsSaved'), 'info');
  }

  function queueViewLog() {
    state.view = 'settings';
    render();
    const sec = els.shadow.getElementById('pud-log-section');
    if (sec && typeof sec.scrollIntoView === 'function') {
      try { sec.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ }
    }
  }

  // ---------------------------------------------------------------------------
  // Route watching
  // ---------------------------------------------------------------------------

  function handleRouteChange(opts) {
    const route = parseRoute();
    const changed = !state.route || state.route.key !== route.key || (state.route.offset || 0) !== (route.offset || 0);
    state.route = route;
    if (!changed && !(opts && opts.force)) return;
    log('info', 'route', '页面识别：' + route.type, { path: location.pathname, search: location.search, type: route.type, service: route.service || '', userId: route.userId || '', postId: route.postId || '', offset: route.offset || 0 });
    if (state.creator && state.creator.status === 'ready') cacheCreator(state.creator, els ? els.view.scrollTop : 0);
    if (state.post && state.post.status === 'ready') cachePost(state.post);
    closeLightbox();
    if (route.type === 'post') {
      if (state.view === 'work' || state.panelOpen) state.view = 'work';
      const creatorPost = findCreatorPost(route.service, route.userId, route.postId);
      const sel = creatorPost ? exportPostSelection(creatorPost) : null;
      state.creator = null;
      const pk = postKey(route.service, route.userId, route.postId);
      const cached = !(opts && opts.force) ? state.postCache[pk] : null;
      if (cached) {
        state.post = cached;
        if (sel) applyPostSelection(cached, sel);
        state.postFilter = 'all';
        state.splitKey = '';
        render();
      } else {
        loadPost(route.service, route.userId, route.postId, { artist: artistNameFor(route.service, route.userId), selection: sel });
      }
    } else if (route.type === 'creator') {
      if (state.view === 'work' || state.panelOpen) state.view = 'work';
      const prevPost = state.post;
      const prevSel = prevPost && prevPost.status === 'ready' && prevPost.service === route.service && prevPost.userId === route.userId ? exportPostSelection(prevPost) : null;
      const prevPostId = prevPost ? prevPost.postId : '';
      if (prevSel && prevPostId) syncSelectionToCreator(route.service, route.userId, prevPostId, prevSel);
      state.post = null;
      const offset = route.offset || 0;
      if (!(opts && opts.force) && state.creatorCache[creatorCacheKey(route.service, route.userId, offset)]) {
        restoreCreatorFromCache(route.service, route.userId, offset);
      } else {
        loadCreator(route.service, route.userId, { offset: offset, selection: prevSel && prevPostId ? { postId: prevPostId, sel: prevSel } : null });
      }
    } else {
      state.post = null;
      state.creator = null;
      render();
    }
    updateLauncher();
  }

  function checkRoute() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    handleRouteChange();
  }

  // ---------------------------------------------------------------------------
  // Event handlers
  // ---------------------------------------------------------------------------

  function onClick(e) {
    const target = e.target;
    const actionEl = target && target.closest ? target.closest('[data-action]') : null;
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    if (actionEl.tagName === 'A' && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1)) return;
    if (action === 'lb-canvas') {
      if (target && target.closest && target.closest('.lb-nav')) return;
      toggleZoom();
      return;
    }
    e.preventDefault();
    switch (action) {
      case 'toggle-panel':
        togglePanel();
        break;
      case 'close-panel':
        closePanel();
        break;
      case 'nav':
        setView(actionEl.getAttribute('data-view'));
        break;
      case 'work-refresh':
        refreshWork();
        break;
      case 'work-back':
        goBackFromPost();
        break;
      case 'work-filter':
        state.postFilter = actionEl.getAttribute('data-filter') || 'all';
        state.splitScrollToActive = true;
        renderView();
        break;
      case 'work-select-all':
        selectVisible(true);
        break;
      case 'work-invert':
        invertVisible();
        break;
      case 'work-download-selected':
        downloadSelected();
        break;
      case 'work-add-cart':
        addSelectedToCart();
        break;
      case 'work-deselect':
        deselectWork();
        break;
      case 'work-toggle-content':
        state.contentExpanded = !state.contentExpanded;
        renderView();
        break;
      case 'work-goto-post': {
        const post = state.post;
        const pid = actionEl.getAttribute('data-post');
        if (post && pid) {
          state.backStack.push({ type: 'post', service: post.service, userId: post.userId, postId: post.postId });
          const path = '/' + post.service + '/user/' + post.userId + '/post/' + pid;
          try { history.pushState({}, '', path); } catch (e) { /* ignore */ }
          lastHref = location.href;
          state.route = parseRoute();
          state.view = 'work';
          loadPost(post.service, post.userId, pid, { artist: post.artist || artistNameFor(post.service, post.userId) });
        }
        break;
      }
      case 'work-toggle-post':
        togglePostExpanded(actionEl.getAttribute('data-post'));
        break;
      case 'work-toggle-post-select':
        togglePostSelectAll(actionEl.getAttribute('data-post'));
        break;
      case 'work-download-post':
        downloadSinglePost(actionEl.getAttribute('data-post'));
        break;
      case 'work-download-all-posts':
        downloadAllPosts();
        break;
      case 'work-load-more':
        loadMoreCreator();
        break;
      case 'creator-load-all':
        loadAllCreatorPosts();
        break;
      case 'creator-load-range':
        loadCreatorRangeFromInputs();
        break;
      case 'creator-load-cancel': {
        const c = state.creator;
        if (c && c.loadingAll) {
          c.loadAllCancel = true;
          render();
        }
        break;
      }
      case 'work-open-post': {
        const svc = actionEl.getAttribute('data-service') || (state.creator && state.creator.service) || (state.post && state.post.service);
        const uid = actionEl.getAttribute('data-user') || (state.creator && state.creator.userId) || (state.post && state.post.userId);
        const pid = actionEl.getAttribute('data-post');
        if (!svc || !uid || !pid) break;
        if (state.view === 'work' && state.creator) {
          const post = state.creator.posts.find((p) => p.id === pid);
          if (post) {
            openPostFromCreator(post);
            break;
          }
        }
        openPostFromView(svc, uid, pid);
        break;
      }
      case 'work-view-mode': {
        const mode = actionEl.getAttribute('data-mode');
        if (mode !== 'list' && mode !== 'split') break;
        state.settings.viewMode = mode;
        saveSettingsNow();
        log('info', 'settings', '视图切换：' + mode, { key: 'viewMode', value: mode });
        renderView();
        break;
      }
      case 'creator-filter':
        state.creatorFilter = actionEl.getAttribute('data-filter') || 'all';
        state.splitScrollToActive = true;
        renderView();
        break;
      case 'creator-clear-query':
        state.creatorQuery = '';
        renderView();
        {
          const input = els.shadow.querySelector('[data-input="creator-query"]');
          if (input) input.focus();
        }
        break;
      case 'post-clear-query':
        state.postQuery = '';
        renderView();
        {
          const input = els.shadow.querySelector('[data-input="post-query"]');
          if (input) input.focus();
        }
        break;
      case 'creator-select-all':
        creatorSelectVisible(true);
        break;
      case 'creator-invert':
        creatorInvertVisible();
        break;
      case 'cart-filter':
        state.managerFilter = actionEl.getAttribute('data-filter') || 'all';
        renderView();
        break;
      case 'cart-clear-query':
        state.cartQuery = '';
        renderView();
        {
          const input = els.shadow.querySelector('[data-input="cart-query"]');
          if (input) input.focus();
        }
        break;
      case 'cart-select-all':
        cartVisibleItems().forEach((it) => { it.selected = true; });
        renderBackground();
        break;
      case 'cart-invert':
        cartVisibleItems().forEach((it) => { it.selected = !it.selected; });
        renderBackground();
        break;
      case 'cart-remove-selected': {
        const ids = cartSelectedVisible().map((it) => it.id);
        const removed = removeCartItems(ids);
        if (removed) toast(t('cartRemoved', { n: removed }), 'info');
        break;
      }
      case 'cart-copy-selected': {
        const urls = [];
        const seen = {};
        cartSelectedVisible().forEach((it) => {
          const u = it && it.url;
          if (!u || seen[u]) return;
          seen[u] = 1;
          urls.push(u);
        });
        if (!urls.length) break;
        copyText(urls.join('\n')).then((ok) => {
          toast(ok ? t('cartLinksCopied', { n: urls.length }) : t('cartLinksCopyFailed'), ok ? 'success' : 'error');
          log(ok ? 'info' : 'warn', 'copy-url', ok ? '下载清单复制所选链接：' + urls.length : '下载清单复制所选链接失败', { count: urls.length });
        });
        break;
      }
      case 'cart-clear':
        confirmClearCart();
        break;
      case 'cart-toggle-group': {
        const key = actionEl.getAttribute('data-group') || '';
        if (state.cartCollapsed[key]) delete state.cartCollapsed[key];
        else state.cartCollapsed[key] = true;
        renderView();
        break;
      }
      case 'cart-group-download': {
        const key = actionEl.getAttribute('data-group') || '';
        downloadCartItems(cartVisibleItems().filter((it) => cartWorkKey(it) === key));
        break;
      }
      case 'cart-group-remove': {
        const key = actionEl.getAttribute('data-group') || '';
        const ids = cartVisibleItems().filter((it) => cartWorkKey(it) === key).map((it) => it.id);
        const removed = removeCartItems(ids);
        if (removed) toast(t('cartRemoved', { n: removed }), 'info');
        break;
      }
      case 'cart-work-filter-reset':
        state.cartWorkFilter = 'all';
        renderView();
        break;
      case 'cart-item-remove': {
        const removed = removeCartItems([actionEl.getAttribute('data-id')]);
        if (removed) toast(t('cartRemoved', { n: removed }), 'info');
        break;
      }
      case 'cart-item-download': {
        const it = findCartItem(actionEl.getAttribute('data-id'));
        if (!it) break;
        if (it.type === 'link') copyUrlValue(it.url);
        else downloadCartItems([it]);
        break;
      }
      case 'cart-item-copy': {
        const it = findCartItem(actionEl.getAttribute('data-id'));
        if (it) copyUrlValue(it.url);
        break;
      }
      case 'cart-download-selected':
        downloadCartItems(cartSelectedVisible());
        break;
      case 'cart-download-all':
        downloadCartItems(cartVisibleItems());
        break;
      case 'cart-preview':
        openCartPreview(actionEl.getAttribute('data-id'));
        break;
      case 'cart-open-post': {
        const it = findCartItem(actionEl.getAttribute('data-id'));
        if (!it) break;
        if (it.service && it.userId && it.postId) {
          if (state.post && state.post.service === it.service && state.post.userId === it.userId && String(state.post.postId) === String(it.postId)) {
            if (state.view !== 'work') state.backStack.push({ type: 'view', view: state.view });
            setView('work');
          } else {
            openPostFromView(it.service, it.userId, it.postId, { artist: it.artist || '' });
          }
        } else if (it.sourceUrl) {
          window.open(it.sourceUrl, '_blank', 'noopener');
        }
        break;
      }
      case 'copy-url':
        copyUrlValue(actionEl.getAttribute('data-url') || '');
        break;
      case 'link-select-toggle': {
        const item = findItemByKey(actionEl.getAttribute('data-key'));
        if (item && item.type === 'link') {
          item.link.selected = !item.link.selected;
          renderBackground();
        }
        break;
      }
      case 'open-creator': {
        const svc = actionEl.getAttribute('data-service');
        const uid = actionEl.getAttribute('data-user');
        if (svc && uid) openCreatorPage(svc, uid);
        break;
      }
      case 'open-preview':
        openPreviewByKey(actionEl.getAttribute('data-key'));
        break;
      case 'split-select':
        state.splitKey = actionEl.getAttribute('data-key') || '';
        renderView();
        break;
      case 'item-download':
        itemDownloadByKey(actionEl.getAttribute('data-key'));
        break;
      case 'item-copy-url':
        itemCopyUrlByKey(actionEl.getAttribute('data-key'));
        break;
      case 'lb-close':
        closeLightbox();
        break;
      case 'lb-prev':
        lightboxGo(-1);
        break;
      case 'lb-next':
        lightboxGo(1);
        break;
      case 'lb-zoom':
        toggleZoom();
        break;
      case 'lb-download':
        lightboxDownload();
        break;
      case 'queue-pause-all':
        pauseAll();
        break;
      case 'queue-resume-all':
        resumeAll();
        break;
      case 'queue-clear-done':
        confirmClearFinished();
        break;
      case 'queue-clear-all':
        confirmClearQueue();
        break;
      case 'queue-view-log':
        queueViewLog();
        break;
      case 'queue-task-pause':
        pauseTask(actionEl.getAttribute('data-id'));
        break;
      case 'queue-task-resume':
        resumeTask(actionEl.getAttribute('data-id'));
        break;
      case 'queue-task-cancel':
        cancelTask(actionEl.getAttribute('data-id'));
        break;
      case 'queue-task-retry':
        retryTask(actionEl.getAttribute('data-id'));
        break;
      case 'queue-task-remove':
        removeTask(actionEl.getAttribute('data-id'));
        break;
      case 'history-redownload':
        redownloadHistory(actionEl.getAttribute('data-id'));
        break;
      case 'history-remove':
        removeHistory(actionEl.getAttribute('data-id'));
        break;
      case 'history-clear':
      case 'settings-clear-history':
        confirmClearHistory();
        break;
      case 'settings-reset-template':
        resetTemplate();
        break;
      case 'log-copy':
        copyLog();
        break;
      case 'log-export':
        exportLog();
        break;
      case 'log-clear':
        confirmClearLogs();
        break;
      case 'confirm-yes':
        settleConfirm(true);
        break;
      case 'confirm-no':
        settleConfirm(false);
        break;
      default:
        break;
    }
  }

  function onChange(e) {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    const kind = el.getAttribute('data-change');
    if (!kind) return;
    if (kind === 'file-select') {
      const file = findFileByKey(el.getAttribute('data-key'));
      if (file) {
        file.selected = !!el.checked;
        renderBackground();
        if (state.lightbox) syncLightboxSelection();
      }
    } else if (kind === 'link-select') {
      const item = findItemByKey(el.getAttribute('data-key'));
      if (item && item.type === 'link') {
        item.link.selected = !!el.checked;
        renderBackground();
      }
    } else if (kind === 'cart-select') {
      const it = findCartItem(el.getAttribute('data-id'));
      if (it) {
        it.selected = !!el.checked;
        renderBackground();
      }
    } else if (kind === 'cart-work-filter') {
      state.cartWorkFilter = el.value || 'all';
      renderView();
    } else if (kind === 'cart-group-select') {
      const key = el.getAttribute('data-group') || '';
      const checked = !!el.checked;
      cartVisibleItems().forEach((it) => { if (cartWorkKey(it) === key) it.selected = checked; });
      renderBackground();
    } else if (kind === 'creator-link') {
      const post = findCreatorPost(el.getAttribute('data-post'));
      if (post) {
        const link = (post.links || []).find((l) => l.key === el.getAttribute('data-key'));
        if (link) {
          link.selected = !!el.checked;
          renderBackground();
        }
      }
    } else if (kind === 'post-select') {
      handlePostSelect(el.getAttribute('data-post'), !!el.checked);
    } else if (kind === 'creator-file') {
      const post = findCreatorPost(el.getAttribute('data-post'));
      if (post) {
        const file = (post.files || []).find((f) => f.key === el.getAttribute('data-key'));
        if (file) {
          file.selected = !!el.checked;
          renderBackground();
        }
      }
    } else if (kind === 'lb-select') {
      const lb = state.lightbox;
      if (!lb) return;
      const file = lb.items[lb.index].file;
      file.selected = !!el.checked;
      if (file.cartId) {
        const it = findCartItem(file.cartId);
        if (it) {
          it.selected = !!el.checked;
          saveCartNow();
        }
      }
      syncLightboxSelection();
      renderBackground();
    } else if (kind === 'setting-template-mode') {
      state.settings.templateMode = el.value === 'custom' ? 'custom' : 'default';
      saveSettingsNow();
      refreshPendingFilenames();
      log('info', 'settings', '文件名模式：' + state.settings.templateMode, { key: 'templateMode', value: state.settings.templateMode });
      renderView();
      toast(t('settingsSaved'), 'info');
    } else if (kind === 'setting-concurrency') {
      state.settings.concurrency = clampConcurrency(el.value);
      saveSettingsNow();
      log('info', 'settings', '并发数：' + state.settings.concurrency, { key: 'concurrency', value: state.settings.concurrency });
      render();
      pump();
    } else if (kind === 'setting-mode') {
      state.settings.downloadMode = el.value;
      saveSettingsNow();
      log('info', 'settings', '下载方式：' + state.settings.downloadMode, { key: 'downloadMode', value: state.settings.downloadMode });
      renderHeader();
      renderView();
      toast(t('settingsSaved'), 'info');
    } else if (kind === 'setting-lang') {
      state.settings.lang = el.value === 'en' ? 'en' : 'zh-CN';
      lang = state.settings.lang;
      saveSettingsNow();
      log('info', 'settings', '界面语言：' + lang, { key: 'lang', value: lang });
      render();
      toast(t('settingsLangChanged'), 'info');
    } else if (kind === 'setting-theme') {
      state.settings.theme = el.value;
      saveSettingsNow();
      log('info', 'settings', '主题：' + state.settings.theme, { key: 'theme', value: state.settings.theme });
      syncTheme();
    } else if (kind === 'setting-template-commit') {
      if (!el.value.trim()) {
        state.settings.template = DEFAULT_SETTINGS.template;
        saveSettingsNow();
        refreshPendingFilenames();
        log('info', 'settings', '模板为空，恢复默认', { key: 'template', value: state.settings.template });
        toast(t('settingsTemplateInvalid'), 'info');
        render();
      } else {
        state.settings.template = el.value.trim();
        saveSettingsNow();
        refreshPendingFilenames();
        log('info', 'settings', '文件名模板：' + state.settings.template, { key: 'template', value: state.settings.template });
        const prev = els.shadow.getElementById('pud-tpl-preview');
        if (prev) prev.textContent = t('settingsTemplatePreview', { name: templatePreview() });
      }
    }
  }

  const SEARCH_INPUT_STATE = { 'cart-query': 'cartQuery', 'creator-query': 'creatorQuery', 'post-query': 'postQuery' };
  let composing = false;
  let searchDebounceTimer = 0;
  let compositionTimer = 0;

  function renderSearchQuery(kind, value, restoreFocus) {
    const stateKey = SEARCH_INPUT_STATE[kind];
    if (!stateKey) return;
    state[stateKey] = value;
    const active = els.shadow.activeElement;
    const sameInput = active && active.getAttribute && active.getAttribute('data-input') === kind;
    const pos = sameInput && typeof active.selectionStart === 'number' ? active.selectionStart : value.length;
    renderView();
    if (!restoreFocus) return;
    const input = els.shadow.querySelector('[data-input="' + kind + '"]');
    if (input) {
      input.focus();
      try { input.setSelectionRange(pos, pos); } catch (e) { /* ignore */ }
    }
  }

  function onCompositionStart(e) {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    if (!SEARCH_INPUT_STATE[el.getAttribute('data-input')]) return;
    composing = true;
    clearTimeout(searchDebounceTimer);
    clearTimeout(compositionTimer);
  }

  function onCompositionEnd(e) {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    const kind = el.getAttribute('data-input');
    if (!SEARCH_INPUT_STATE[kind]) return;
    composing = false;
    clearTimeout(searchDebounceTimer);
    clearTimeout(compositionTimer);
    compositionTimer = setTimeout(() => {
      const input = els.shadow.querySelector('[data-input="' + kind + '"]');
      renderSearchQuery(kind, input ? input.value : el.value, true);
    }, 0);
  }

  function onInput(e) {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    const kind = el.getAttribute('data-input');
    if (kind === 'setting-template') {
      const v = el.value;
      if (v.trim()) {
        state.settings.template = v.trim();
        saveSettingsSoon();
        scheduleTemplateRefresh();
      }
      const prev = els.shadow.getElementById('pud-tpl-preview');
      if (prev) prev.textContent = t('settingsTemplatePreview', { name: templatePreview() });
    } else if (kind === 'creator-range-a') {
      state.creatorRangeA = el.value;
    } else if (kind === 'creator-range-b') {
      state.creatorRangeB = el.value;
    } else if (SEARCH_INPUT_STATE[kind]) {
      if (composing || e.isComposing) return;
      const value = el.value;
      state[SEARCH_INPUT_STATE[kind]] = value;
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        const input = els.shadow.querySelector('[data-input="' + kind + '"]');
        if (!input || input.value !== value) return;
        renderSearchQuery(kind, value, els.shadow.activeElement === input);
      }, 120);
    }
  }

  function onKeydown(e) {
    if (e.key === 'Enter') {
      const el = e.target;
      const kind = el && el.getAttribute ? el.getAttribute('data-input') : '';
      if (kind === 'creator-range-a' || kind === 'creator-range-b') {
        e.preventDefault();
        loadCreatorRangeFromInputs();
      }
      return;
    }
    if (e.key !== 'Tab') return;
    const layer = state.confirm
      ? els.confirm.querySelector('.confirm-dialog')
      : (state.lightbox ? els.lb.querySelector('.lb-dialog') : null);
    if (!layer) return;
    const focusables = Array.prototype.slice.call(layer.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), video[controls], [tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null || el === els.shadow.activeElement);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = els.shadow.activeElement;
    if (e.shiftKey) {
      if (active === first || !layer.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function onDocKeydown(e) {
    if (!els) return;
    if (e.key === 'Escape') {
      if (state.confirm) {
        e.preventDefault();
        e.stopPropagation();
        settleConfirm(false);
        return;
      }
      if (state.lightbox) {
        e.preventDefault();
        e.stopPropagation();
        closeLightbox();
        return;
      }
      if (state.panelOpen) {
        e.preventDefault();
        e.stopPropagation();
        closePanel();
        return;
      }
      return;
    }
    if (state.lightbox && !state.confirm) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        lightboxGo(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        lightboxGo(1);
      } else if (e.key === ' ') {
        const tag = e.target && e.target.tagName ? e.target.tagName : '';
        if (tag !== 'INPUT' && tag !== 'BUTTON' && tag !== 'VIDEO' && tag !== 'A' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          toggleZoom();
        }
      }
    }
  }

  function onImgError(e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    if (img.getAttribute('data-lb-img') === '1') {
      const fb = img.getAttribute('data-fallback-src');
      if (fb && img.src !== fb) {
        img.src = fb;
        img.removeAttribute('data-lb-img');
        return;
      }
      const parent = img.parentNode;
      if (parent) {
        const ph = document.createElement('div');
        ph.className = 'lb-placeholder';
        ph.innerHTML = icon('alert') + '<strong>' + esc(img.getAttribute('alt') || '') + '</strong><span>' + esc(t('lbNoPreview')) + '</span>';
        parent.replaceChild(ph, img);
      }
      return;
    }
    if (img.getAttribute('data-split-img') === '1') {
      const fb = img.getAttribute('data-fallback-src');
      if (fb && img.src !== fb) {
        img.src = fb;
        img.removeAttribute('data-split-img');
        return;
      }
      const parent = img.parentNode;
      if (parent) {
        const ph = document.createElement('span');
        ph.className = 'media-placeholder';
        ph.innerHTML = icon('image') + '<span>' + esc(t('lbNoPreview')) + '</span>';
        parent.replaceChild(ph, img);
      }
      return;
    }
    if (img.getAttribute('data-fallback-hide') === '1') {
      img.style.display = 'none';
      return;
    }
    const holder = img.parentElement;
    if (holder && (holder.classList.contains('media-button') || holder.classList.contains('post-thumb') || holder.classList.contains('file-row-thumb') || holder.classList.contains('item-thumb') || holder.classList.contains('post-card-media') || holder.classList.contains('history-thumb'))) {
      holder.classList.add('is-broken');
    }
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  function init() {
    if (document.getElementById(HOST_ID)) return;
    loadPersisted();
    if (!mount()) return;
    const route = parseRoute();
    state.route = route;
    state.pageRouteKey = route.key;
    state.view = 'work';
    render();
    const info = (typeof GM_info !== 'undefined' && GM_info) ? GM_info : null;
    log('info', 'startup', '脚本启动 v' + VERSION, {
      version: VERSION,
      url: location.href,
      ua: navigator.userAgent,
      scriptHandler: info && info.scriptHandler ? info.scriptHandler : 'unknown',
      scriptHandlerVersion: info && info.version ? info.version : 'unknown',
      scriptVersion: info && info.script && info.script.version ? info.script.version : VERSION,
      downloadMode: state.settings.downloadMode,
      concurrency: state.settings.concurrency,
      viewMode: state.settings.viewMode,
      storage: storageKind,
    });
    log('info', 'route', '页面识别：' + route.type, { path: location.pathname, type: route.type, service: route.service || '', userId: route.userId || '', postId: route.postId || '' });
    if (typeof GM_registerMenuCommand === 'function') {
      try {
        GM_registerMenuCommand(t('menuOpen'), () => openPanel());
        GM_registerMenuCommand(t('menuQueue'), () => openPanel('queue'));
      } catch (e) { /* ignore */ }
    }
    if (route.type === 'post') loadPost(route.service, route.userId, route.postId, { artist: artistNameFor(route.service, route.userId) });
    else if (route.type === 'creator') loadCreator(route.service, route.userId, { offset: route.offset || 0 });
    setInterval(checkRoute, 500);
    window.addEventListener('popstate', checkRoute);
    window.addEventListener('pagehide', flushPendingSaves);
    window.addEventListener('beforeunload', flushPendingSaves);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushPendingSaves(); });
    try {
      const origPush = history.pushState;
      history.pushState = function () {
        const r = origPush.apply(this, arguments);
        setTimeout(checkRoute, 0);
        return r;
      };
      const origReplace = history.replaceState;
      history.replaceState = function () {
        const r = origReplace.apply(this, arguments);
        setTimeout(checkRoute, 0);
        return r;
      };
    } catch (e) { /* ignore */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
