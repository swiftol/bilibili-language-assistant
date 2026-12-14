# B站语言助手 · 安卓手机版 0.8.161

**[下载安卓手机版 ZIP](https://github.com/swiftol/bilibili-language-assistant/releases/download/mobile-v0.8.161/bilibili-language-assistant-mobile-v0.8.161.zip)** · [发布页](https://github.com/swiftol/bilibili-language-assistant/releases/tag/mobile-v0.8.161) · [SHA-256 校验文件](https://github.com/swiftol/bilibili-language-assistant/releases/download/mobile-v0.8.161/bilibili-language-assistant-mobile-v0.8.161.zip.sha256)

这是给 Android 版 [Quetta 浏览器](https://www.quetta.net/downloads) 用的扩展，不是 APK。先把 ZIP 装进 Quetta，再从 B 站首页安装桌面应用。0.8.161 已经内置桌面安装清单，不用再下载第二个扩展。

## 一、在 Quetta 安装插件

1. 用手机下载上面的 **bilibili-language-assistant-mobile-v0.8.161.zip**，保留原文件，**不要解压**。不要下载 GitHub 自动生成的 `Source code (zip)`，也不要下载电脑端的 `v1.x` 包。
2. 打开 Quetta 新标签页，点拼图图标 **扩展**（或从浏览器菜单进入 **扩展**）。点扩展栏右侧的调节图标，进入 **管理扩展**。
3. 到页面底部点 **开发者选项…**，打开 **开发者模式**。这是 Quetta 里的开关，不用开手机的 USB 调试。
4. 点带有 **.zip / .crx / .user.js** 字样的本地安装按钮，在「下载」里选刚才的 ZIP，按提示确认。若装过旧版，先停用旧版，避免两个版本一起运行。
5. 在扩展列表确认 **B站语言助手 · 手机网页实验版 0.8.161** 已启用。重新打开 B 站视频页，播放器下方的设置图标下面也应显示 **0.8.161**。

## 二、把 B 站安装到手机桌面，去掉浏览器上下栏

1. 在 Quetta **普通标签页**打开 [B 站首页](https://www.bilibili.com/)。从首页操作，不要停在视频页、个人空间或收藏夹。
2. 如果跳到了 `m.bilibili.com`，点浏览器菜单 → **请求桌面版网站**，再打开 `https://www.bilibili.com/`。如果菜单写的是「请求移动版网站」，说明已经是桌面版，不用再点。
3. 等首页出现「首页、动态、历史、消息、我的」导航。打开 Quetta 菜单 → **添加到主屏幕**（Add to Home Screen）→ **安装**（Install），确认安装「B站 · 手机网页」。
4. 返回手机桌面，点新生成的 **B站** 图标。首页不再显示 Quetta 的地址栏和标签栏，B 站自己的导航仍然保留。

**只看到「创建快捷方式」或「无法安装此应用」？** 先确认插件已启用，再在普通标签页重新加载 `www.bilibili.com` 首页，等导航出现后再试。**不要选「创建快捷方式」**，它通常仍会打开带地址栏的浏览器标签页。旧快捷方式不会自动变成桌面应用，移除旧图标后用新图标启动即可。

## 三、关闭右侧悬浮的「小窗 / 全屏」按钮

1. 打开 **Quetta 浏览器本身**，不是 B 站播放器里的齿轮。点菜单 → **设置** → **视频选项**（Video Options）。
2. 关闭 **显示视频工具栏**（Show Video Toolbar）。如果点进去还有网站设置，关闭「在所有网站上显示视频工具栏」，并检查 B 站没有被单独设为显示。
3. 重新打开桌面上的 B 站，播放视频。右侧灰色的双按钮应消失，播放器自己的全屏键仍可用。**不需要关闭后台播放**。

[Quetta 视频工具栏说明](https://www.quetta.net/solutions/picture-in-picture-background-playback-quetta)

## 播放器

- 点「双语」选择中日、中英或原声，也可以长按并拖到选项上，松手确认。中日和中英可互换左右耳。可用音轨取决于当前视频。
- 弹幕图标旁边的设置按钮打开 B 站原生弹幕设置，向下滑可查看高级选项。
- 在简介和评论之间横滑即可切换，评论区使用同一个原生评论组件。

这是独立的手机版实验分支。项目原创代码采用 [MIT 许可](https://github.com/swiftol/bilibili-language-assistant/blob/mobile-v0.8.161/LICENSE)，第三方组件见 [许可说明](https://github.com/swiftol/bilibili-language-assistant/blob/mobile-v0.8.161/extension/THIRD_PARTY_NOTICES.md)。
