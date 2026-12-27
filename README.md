# Pawchive Ultimate Downloader

面向 **Safari + Tampermonkey** 的 Pawchive 下载工作台（独立油猴脚本，非桌面应用）。

## 功能

- **当前作品**：自动识别帖子页 / 创作者页；列表视图与分栏视图（默认分栏）；类型筛选（图片 / 视频 / 压缩包 / 链接 / 其它）与帖子标题搜索；筛选感知的全选 / 反选 / 取消所选。分栏视图切换分类时右侧保持选中的作品、左侧列表滚动到选中行；从原帖返回或浏览器后退时恢复选中的作品并滚动到该行。
- **创作者分页**：列表底部范围卡片显示「第 X–Y 帖 · 共 N 帖」；「从第 [A] 帖 到第 [B] 帖」范围加载（回车触发、自动对齐 50 帖一页、超界收敛、进度与取消）；「加载更多」追加下一 50 帖；「加载全部」从第 1 页加载所有页（节流渲染、可取消）；全部加载完显示「已加载全部 N 帖」。
- **临时链接**：支持 `preview_only` / `deferred` 临时链接文件（图片 / 动图），下载前自动刷新过期链接，文件行标注「临时链接」。
- **下载清单**：持久化购物车，按来源作品分组；作品筛选 + 类型筛选 + 与/或/非布尔搜索；组内全选 / 下载 / 移除 / 折叠；显示当前保存文件名与原名。
- **下载队列**：并发 1–4；暂停 / 继续 / 取消 / 重试；进度与速度、不确定进度条、失败回退；清除已完成 / 清空队列；清空与移除立即保存，页面关闭 / 隐藏时兜底写入。
- **文件名模板**：默认保持原始文件名，或自定义模板（默认 `[{artist}] {title} [{user_id}_{post_id}]`，可用变量 `{artist}` `{user_id}` `{service}` `{post_id}` `{title}` `{page}` `{name}` `{ext}` `{date}`），带变量说明与实时预览；模板变更会刷新队列 / 清单中的文件名。
- **历史记录**：缩略图、再次下载、清空；**诊断日志**：复制 / 导出 / 清空。
- **设置**：文件名模板、并发数（1–4）、下载方式、语言（简体中文 / English）、主题、数据清理与诊断日志；视图（列表 / 分栏）在工作区工具栏切换并记住选择。

## 安装（Safari + Tampermonkey）

1. 在 Mac App Store 安装 Tampermonkey，并在 Safari「设置 → 扩展」中启用。
2. 打开 `https://raw.githubusercontent.com/yuxic9894/Pawchive-Ultimate-Downloader/main/pawchive-ultimate-downloader.user.js` 安装，或在 Tampermonkey「实用工具 → 导入文件」选择本仓库的 `pawchive-ultimate-downloader.user.js`。
3. 打开任意 `https://pawchive.pw/...` 帖子页或创作者页，右下角出现悬浮启动按钮即安装成功。
4. 更新：Tampermonkey 仪表盘 → 检查更新，或重新导入脚本。

详细安装步骤、测试清单、日志导出方法与已知限制见 [docs/TESTING.md](docs/TESTING.md)。

## 兼容性

- Safari + Tampermonkey（主要目标）
- Chrome / Edge + Tampermonkey

## 项目状态

测试版（v0.3.13），持续迭代中。

## License

GNU General Public License v3.0（GPL-3.0）。完整许可全文见 [LICENSE](LICENSE)。

All versions of this project, including previously published versions, are licensed under GPL-3.0.

本项目所有版本（包括此前已发布的版本）均以 GPL-3.0 授权。
