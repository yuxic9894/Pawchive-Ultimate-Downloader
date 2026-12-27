# Pawchive Ultimate Downloader

面向 **Safari + Tampermonkey** 的 Pawchive 下载工作台（独立油猴脚本，非桌面应用）。

## 功能

- **当前作品**：自动识别帖子页 / 创作者页；列表视图与分栏视图；类型筛选（图片 / 视频 / 压缩包 / 链接 / 其它）与文件名 / 帖子标题筛选；筛选感知的全选 / 反选。
- **下载清单**：从任意作品把选中的文件、链接加入持久化购物车；按来源作品分组，支持作品筛选、类型筛选、与/或/非布尔搜索、组内全选 / 下载 / 移除、折叠展开。
- **下载队列**：并发下载（1–4）、暂停 / 继续 / 取消 / 重试、进度与速度、不确定进度条、失败回退。
- **文件名模板**：默认保持原始文件名，或自定义模板（默认 `[{artist}] {title} [{user_id}_{post_id}]`，可用变量 `{artist}` `{user_id}` `{service}` `{post_id}` `{title}` `{page}` `{name}` `{ext}` `{date}`），带变量说明与实时预览。
- **历史记录**与**诊断日志**：记录下载结果，支持复制 / 导出日志用于反馈问题。

## 安装（Safari + Tampermonkey）

1. 在 Mac App Store 安装 Tampermonkey，并在 Safari「设置 → 扩展」中启用。
2. 打开 `https://raw.githubusercontent.com/yuxic9894/Pawchive-Ultimate-Downloader/main/pawchive-ultimate-downloader.user.js` 安装，或在 Tampermonkey「实用工具 → 导入文件」选择本仓库的 `pawchive-ultimate-downloader.user.js`。
3. 打开任意 `https://pawchive.pw/...` 帖子页或创作者页，右下角出现悬浮启动按钮即安装成功。

详细安装步骤、测试清单、日志导出方法与已知限制见 [docs/TESTING.md](docs/TESTING.md)。

## 兼容性

- Safari + Tampermonkey（主要目标）
- Chrome / Edge + Tampermonkey

## 项目状态

测试版（v0.3.4），持续迭代中。

## License

GNU General Public License v3.0（GPL-3.0）。完整许可全文见 [LICENSE](LICENSE)。

All versions of this project, including previously published versions, are licensed under GPL-3.0.

本项目所有版本（包括此前已发布的版本）均以 GPL-3.0 授权。
