# PP-Dao

Windows 顶部灵动岛效率工具：待办、剪贴板、音乐歌词、消息提醒、翻译、AI 额度、专注计时、蓝牙电量。

## 功能

- **灵动岛**：桌面顶部常驻，收起时显示当前待办 / 歌词，点击展开面板
- **待办清单**：输入框快捷添加，点击圆框完成，左滑出现 × 删除，支持每日笔记与 Markdown 保存
- **剪贴板历史**：记录最近复制内容，可收藏、加备注、删除
- **音乐与歌词**：读取系统媒体会话（网易云、Spotify、浏览器等），滚动歌词、可拖动进度、手动搜索缺失歌词
- **消息提醒**：读取 Windows 通知数据库，按应用展示未读内容，支持左滑删除与一键清空
- **翻译**：15 种目标语言，双箭头切换源/目标语言，DeepSeek API Key 本地保存
- **AI 额度**：DeepSeek / NewAPI / OpenRouter / 硅基流动等多来源余额查询
- **专注计时**：可自定义时长的番茄钟
- **蓝牙电量**：已连接设备电量圆环，读不到时可手动填写
- **外观**：经典纯黑与液态玻璃两种模式，可调强度、不透明度、纸色

## 安装

从 [Releases](../../releases) 下载最新安装包，运行 `PP-Dao_<version>_x64-setup.exe`。

> 未购买代码签名证书，首次运行时 Windows SmartScreen 可能提示，选择「更多信息 → 仍要运行」即可。

系统要求：Windows 10 1809 及以上（依赖 WebView2，安装包会自动引导安装）。

## 自动更新

安装版会定期检查 GitHub Releases 上的新版本，发现后提示更新并自动安装。

## 从源码构建

需要 Node.js 20+、pnpm、Rust stable 与 Visual Studio C++ 生成工具。

```powershell
pnpm install
pnpm tauri build
```

只生成可执行文件（不打安装包）：

```powershell
pnpm tauri build --no-bundle
```

## 致谢

基于 [Fly Island](https://github.com/flyl1u/fly-island)（MIT）改造而来，界面与交互经过大量重做。

## 许可

[MIT](LICENSE)
