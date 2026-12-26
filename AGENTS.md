# 红中练习室项目工作说明

## 项目概况

这是湖南红中麻将出牌练习项目。页面由 `build.js` 将 `src/` 中的脚本和样式打包为根目录的 `index.html`。

核心练习范围：

- 入门：20 个独立牌例
- 进阶：100 个独立牌例
- 高手：500 个独立牌例
- 三档难度各自每轮随机排列，一轮内不重复同一独立牌例的变体
- 每组 5 题
- 错题本由三档难度共用
- 重练本组和错题复习不消耗本轮新题
- 进度包括各难度的当前题组、已确认答案、剩余题序和错题本

## 本地离线使用

直接打开根目录的 `index.html` 可以离线练习。离线进度保存在当前浏览器的 `localStorage` 中，不会自动同步到其他浏览器、设备或服务器。

## 本地局域网使用

双击 `手机练习.cmd`：

1. 输入练习室访问密码。
2. 脚本启动 `node serve.js`。
3. 电脑和手机连接同一个局域网。
4. 用窗口显示的地址打开页面。

局域网服务的共享进度保存在：

```text
data/progress.json
```

当前 `手机练习.cmd` 会要求输入 `PRACTICE_PASSWORD`。不要把密码写入项目文件或提交到版本库。

## 当前公网 VPS 部署

当前项目已部署到一台 Ubuntu VPS：

```text
公网地址：http://106.55.137.4/
```

部署方式是 **HTTP + Caddy 反向代理 + Node.js + systemd**，没有配置 HTTPS。Caddy 监听公网 `80` 端口并转发到 Node 的 `8108` 端口。

VPS 上的路径：

```text
项目目录：/opt/hongzhong-trainer
进度文件：/opt/hongzhong-trainer/data/progress.json
备份目录：/var/backups/hongzhong-trainer
环境配置：/etc/hongzhong-trainer.env
systemd 服务：/etc/systemd/system/hongzhong-trainer.service
Caddy 配置：/etc/caddy/Caddyfile
```

服务配置：

- Node 监听 `0.0.0.0:8108`
- Caddy 监听 `80`
- Node 服务由 `hongzhong-trainer.service` 管理
- Caddy 由系统自带的 `caddy.service` 管理
- VPS 防火墙开放 SSH 和 HTTP
- 外部不需要直接开放 Node 的 `8108` 端口
- 存档每天凌晨 3 点由 cron 备份
- 备份脚本安装在 `/usr/local/sbin/hongzhong-backup-progress`
- 备份保留最近 14 天

## 公网登录和安全边界

公网页面有游戏内登录页。登录密码只应保存在 VPS 的：

```text
/etc/hongzhong-trainer.env
```

环境变量名称：

```text
PRACTICE_PASSWORD
```

不要把访问密码、SSH 密码、环境文件或 `data/progress.json` 写入代码、文档或 Git。

当前使用 HTTP，因此登录密码和 Cookie 不加密。项目没有重要数据时可以暂时这样使用，但不应在公共 Wi-Fi 或不可信网络中输入与其他服务重复的密码。以后如有条件，应改为域名 + HTTPS，或者通过 Tailscale 等加密私网访问。

用户曾在聊天中公开过 VPS 凭据；后续操作不得把这些凭据再次写入文件、脚本、日志或回复。部署确认完成后，应更换 SSH 密码，并让游戏密码与 SSH 密码分开。

登录会话保存在 Node 进程内存中；Node 服务重启后需要重新输入游戏密码，但进度文件不会因此丢失。

## 服务管理命令

查看状态：

```bash
sudo systemctl status hongzhong-trainer
sudo systemctl status caddy
```

查看 Node 日志：

```bash
sudo journalctl -u hongzhong-trainer -f
```

重启 Node 服务：

```bash
sudo systemctl restart hongzhong-trainer
```

检查本机 Node 服务：

```bash
curl -i http://127.0.0.1:8108/
```

检查公网入口：

```bash
curl -i http://106.55.137.4/
```

## 发布更新到 VPS

本地修改代码后必须重新构建：

```bash
npm run build
```

然后将项目文件上传到 VPS 的 `/opt/hongzhong-trainer`。不要上传或覆盖：

```text
node_modules/
data/progress.json
/etc/hongzhong-trainer.env
```

在 VPS 上更新：

```bash
cd /opt/hongzhong-trainer
npm ci --omit=dev
npm run build
sudo chown -R hongzhong:hongzhong /opt/hongzhong-trainer
sudo systemctl restart hongzhong-trainer
```

更新前先备份：

```bash
sudo /usr/local/sbin/hongzhong-backup-progress
```

## 测试命令

修改后在本地运行：

```bash
npm test
npm run test:browser
```

`npm test` 覆盖牌型、进张、题目变化、三档洗牌、旧进度迁移、登录后的共享存档 API 等逻辑。

`npm run test:browser` 使用 Chrome 验证不同窗口尺寸、离线恢复、共享存档、设备切换和过期页面处理。

## 重要文件

- `src/app.js`：练习界面、答题、复习和进度状态
- `src/lessons.js`：题库变换、难度、整轮洗牌
- `src/progress.js`：进度格式校验、初始进度和旧存档迁移
- `src/storage.js`：离线存档、共享存档同步、登录界面
- `auth.js`：登录会话和密码校验
- `save.js`：共享进度 API
- `serve.js`：Node HTTP 服务
- `build.js`：生成单文件 `index.html`
- `deploy/hongzhong-trainer.service`：systemd 服务模板
- `deploy/Caddyfile.example`：Caddy 反向代理模板
- `deploy/backup-progress.sh`：存档备份脚本
- `docs/deploy-vps.md`：Ubuntu / Debian VPS 部署说明
- `GLOSSARY.md`：项目术语
- `docs/adr/`：架构决策记录

## 修改原则

- 修改 `src/` 后必须运行 `npm run build`，因为用户实际打开的是生成后的 `index.html`。
- 不要将真实存档、密码、SSH 凭据或环境文件提交到版本库。
- 进度格式发生变化时，要保留旧存档迁移逻辑，并增加对应测试。
- 不要删除 `data/` 中的真实存档或备份。
- 公网部署相关改动需要同时检查登录保护、HTTP/HTTPS、反向代理和存档备份。
