# Ubuntu / Debian 云 VPS 部署

这套部署适合一个人使用：Node 服务保存 `data/progress.json`，Caddy 提供 HTTPS，练习页面首次打开时显示登录框。密码只保存在 VPS 的 `/etc/hongzhong-trainer.env`，不会打包进网页。

## 0. 准备公网地址

没有自有域名时，可以先注册一个免费 DDNS 子域名（例如 DuckDNS），把它的 A 记录指向 VPS 公网 IPv4。下面假设最终地址是 `hongzhong-trainer.duckdns.org`，请替换成你的实际地址。

Caddy 要自动申请并续期 HTTPS 证书，必须满足：

- DDNS 的 A 记录已经指向 VPS；
- VPS 服务商防火墙和系统防火墙允许 TCP `80`、`443`；
- 没有其他程序占用 `80`、`443`。

Caddy 会自动处理 HTTPS 和 HTTP → HTTPS 跳转。不要用公网 IP 或 HTTP 长期传输登录密码。

## 1. 安装基础软件

在 VPS 终端执行：

```bash
sudo apt update
sudo apt install -y git curl caddy ufw
```

Node.js 建议使用 Node 20 或更高版本。确认：

```bash
node --version
npm --version
```

如果没有 Node，请按你的 VPS 发行版安装 Node.js LTS，再继续。

开放 SSH、HTTP、HTTPS：

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```

还要在云厂商控制台的安全组 / 防火墙里放行 `80`、`443`。游戏 Node 服务只监听 `127.0.0.1:8108`，不需要对外开放 8108。

## 2. 上传项目

有 Git 仓库时：

```bash
sudo mkdir -p /opt/hongzhong-trainer
sudo chown "$USER":"$USER" /opt/hongzhong-trainer
git clone <你的仓库地址> /opt/hongzhong-trainer
cd /opt/hongzhong-trainer
npm ci
npm run build
```

没有 Git 仓库时，可以在本地把项目上传到 `/opt/hongzhong-trainer`，然后在 VPS 执行：

```bash
cd /opt/hongzhong-trainer
npm ci
npm run build
```

创建一个不用于登录的系统用户，让服务不要以 root 运行：

```bash
sudo useradd --system --home /opt/hongzhong-trainer --shell /usr/sbin/nologin hongzhong || true
sudo mkdir -p /opt/hongzhong-trainer/data
sudo chown -R hongzhong:hongzhong /opt/hongzhong-trainer
```

## 3. 设置访问密码

生成一个随机密码：

```bash
openssl rand -base64 24
```

写入环境文件。把引号中的内容替换成刚生成的密码；如果密码含有单引号，请换一个密码或手动转义：

```bash
sudo tee /etc/hongzhong-trainer.env >/dev/null <<'EOF'
HOST=127.0.0.1
PORT=8108
PROGRESS_FILE=/opt/hongzhong-trainer/data/progress.json
PRACTICE_PASSWORD='把这里换成随机密码'
EOF
sudo chmod 600 /etc/hongzhong-trainer.env
sudo chown root:root /etc/hongzhong-trainer.env
```

## 4. 安装 systemd 服务

项目里已有 `deploy/hongzhong-trainer.service`：

```bash
sudo install -m 644 deploy/hongzhong-trainer.service /etc/systemd/system/hongzhong-trainer.service
sudo systemctl daemon-reload
sudo systemctl enable --now hongzhong-trainer
sudo systemctl status hongzhong-trainer --no-pager
```

如果服务没有启动，查看日志：

```bash
sudo journalctl -u hongzhong-trainer -n 80 --no-pager
```

先在 VPS 上确认 Node 服务只监听本机：

```bash
curl -i http://127.0.0.1:8108/
```

## 5. 配置 Caddy HTTPS

把示例中的 `YOUR_HOSTNAME` 换成你的 DDNS 地址：

```bash
sudo cp deploy/Caddyfile.example /etc/caddy/Caddyfile
sudo sed -i 's/YOUR_HOSTNAME/hongzhong-trainer.duckdns.org/' /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo systemctl status caddy --no-pager
```

然后打开：

```text
https://hongzhong-trainer.duckdns.org/
```

应该先看到“进入红中练习室”的密码框。输入环境文件中的密码后，存档会保存到 VPS 的：

```text
/opt/hongzhong-trainer/data/progress.json
```

## 6. 每日备份

进度文件很小，但仍建议备份。项目里的 `deploy/backup-progress.sh` 会保留最近 14 天的备份：

```bash
sudo install -m 755 deploy/backup-progress.sh /usr/local/sbin/hongzhong-backup-progress
sudo crontab -e
```

加入这一行，每天凌晨 3 点执行：

```cron
0 3 * * * /usr/local/sbin/hongzhong-backup-progress
```

备份目录是 `/var/backups/hongzhong-trainer`。这只是 VPS 本地备份；如果 VPS 整台损坏，还需要把备份复制到另一台机器或对象存储。

## 7. 更新版本

本项目当前 VPS 目录不是 Git 工作树，统一使用仓库中的发布脚本传输一个**不含 `data/` 和 `node_modules/` 的 Git 归档**，再由服务器上的 `sudo` 安装脚本完成备份、更新、构建和重启。这样不会把本地未提交文件带上，也不会覆盖真实进度。

用户已确认：以后明确要求发布时，由助手全程执行，不要求用户复制长命令。仅推送 GitHub 不代表授权上线。使用已配置的 `hongzhong-trainer-vps` SSH 别名，先核对本地构建、测试结果、目标提交与 `origin/main`，再检查 SSH 和本次非交互 sudo 权限：

```bash
ssh -o BatchMode=yes hongzhong-trainer-vps 'sudo -n true'
```

先核对线上版本和备份。若目标版本已安装、服务健康且下方验收通过，直接记录结果，不重复安装或重启。需要更新时，在项目根目录用 Git Bash 执行：

```bash
bash deploy/publish-vps.sh HEAD
```

发布脚本只负责暂存。核对远端归档和安装脚本的 SHA-256 与本地目标版本一致后，由助手执行脚本输出的安装命令，保留其路径、哈希和版本参数，将 `ssh -tt` 换为 `ssh -o BatchMode=yes`、`sudo bash` 换为 `sudo -n bash`。权限不足时暂停，请用户在自己的终端授权；不要收集密码、变更 sudo 策略或绕过认证。安装脚本按以下顺序工作：

1. 校验归档 SHA-256，并拒绝包含 `data/` 的归档；
2. 执行 `/usr/local/sbin/hongzhong-backup-progress` 备份现有进度；
3. 只复制应用文件，保留现有 `data/progress.json`；
4. 执行 `npm ci --omit=dev`、`npm run build`；
5. 检查生成页同时包含「看本手牌形」和「牌型变化训练」标记，重启 `hongzhong-trainer`，对本机 HTTP 服务最多重试 10 秒后再判定启动成功。

发布后核对备份时间早于更新、进度保留、环境文件未覆盖、Node 与 Caddy 均为 active，且 Node 仅监听 `127.0.0.1:8108`。核对公网首页 HTTP 200、登录框正常、匿名 `/api/progress` 为 401；比对本机 Node 和公网响应与目标 `index.html` 经 `serve.js` 注入 `data-shared` 后的内容。不要用真实密码做 HTTP 测试。

如果安装命令中断或未打印完成提示，先确认备份及实际运行版本，尤其要等 Node 启动后再查页面；不要盲目重复安装。备份失败时停止，不删除存档、备份或环境文件。脚本文件为 `deploy/publish-vps.sh` 和 `deploy/install-vps-release.sh`。

若服务器是全新部署或远端目录重新变成 Git 工作树，才使用 Git clone/pull 方式；当前这台 VPS 以后按上面的归档方式发布。

## 当前部署的安全边界

- 登录会话保存在 Node 进程内存中；服务重启后需要重新输入密码。
- 当前公网 IP 入口是 HTTP，登录密码和 Cookie 不加密；上文 HTTPS 是域名部署方案。不要在不可信网络登录。
- 页面代码可以被任何访问网站的人下载，但密码和进度 API 受登录会话保护。
- 不要把 `/etc/hongzhong-trainer.env`、`data/progress.json` 或登录密码提交到 Git。
- 如果要给多人使用，不应继续共用一份进度；应增加用户账户和每个用户独立的存档。
