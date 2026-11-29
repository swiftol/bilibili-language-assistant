# B站语言助手 · 手机网页实验版

适用于可以加载解压扩展的 Android 浏览器。这是独立的手机版源码分支。

## 安装

1. 从 [GitHub Releases](https://github.com/swiftol/bilibili-language-assistant/releases/tag/mobile-v0.8.26) 下载手机安装包并解压。
2. 打开浏览器的扩展管理页，开启开发者模式，选择“加载解压缩的扩展”。
3. 选择包含 `manifest.json` 的目录，再打开 B 站视频页。使用源码时，选择本分支的 `extension/` 目录。

## 播放器

- 点一下播放器的“双语”按钮，选择中日、中英或原声。中日和中英可互换左右耳。长按并拖到选项上，松手确认。
- 弹幕图标旁边的设置按钮可以打开 B 站原生弹幕设置，向下滑查看高级选项。
- 在简介和评论间横滑时，评论区使用同一个原生评论组件。可用音轨取决于当前视频。

项目原创代码采用 MIT 许可。第三方说明见 [extension/THIRD_PARTY_NOTICES.md](extension/THIRD_PARTY_NOTICES.md)。
