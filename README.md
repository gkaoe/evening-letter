# 晚风邮局 · 月光版

包含手机竖屏小猫爱心定位修复。样信、星星和约会券均为示例。

## 直接打开

解压后用浏览器打开 dist/index.html 体验前台，或打开 dist/editor.html 写信、添加照片、预览和导出。编辑器关闭前请下载文件。更多操作见 dist/guide.html。

## GitHub Pages

当前站点从 `main` 的 `/docs` 发布。`docs/index.html` 是收信页，`docs/write/index.html` 是 [在线写信室](https://gkaoe.github.io/evening-letter/write/)。写信室用 GitHub API 提交公开信件和读写私有草稿。

草稿可保存到本机浏览器、导出为 JSON 文件，或存到私有仓库 `gkaoe/evening-letter-backups`。也能从已发布的 GitHub 页面读取内容。旧站加密快照保存在私有仓库，需要原口令才能恢复。

给两个仓库授予 `Contents: Read and write`，可使用同一个细粒度 GitHub 令牌发布和保存私有草稿。页面提供本机令牌保险箱，使用独立密码加密保存。

## 修改源码

- src/site.html、src/site.css、src/site.js 分别负责前台结构、样式和互动。
- src/editor.html 是写信编辑器。
- src/draft-storage.js 处理草稿备份、恢复和本机令牌保险箱。
- src/sample.json 包含示例信、六颗星的悄悄话和约会签。
- src/crypto.js 是口令加密功能。
- assets/ 包含横屏和竖屏插画。
- backend/worker.js 是在线后台的读取、草稿和发布逻辑。

在项目根目录执行 `node build.mjs`。构建只需要 Node.js，无需安装依赖。输出前台、编辑器和 Worker 到 dist/。

## 在线后台

dist/worker.mjs 按原 ChatGPT Sites Worker 环境生成，需要配置 R2 绑定 BUCKET、站点所有者邮箱密钥 EDITOR_EMAIL，以及由托管平台校验并注入的用户身份请求头。迁移到其他平台时，需要接入该平台的身份认证。客户端提交的身份请求头不能用作管理员凭据。包中没有生产配置、口令、线上草稿或仓库历史。

