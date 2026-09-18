# 工坊 · 工具箱

类似 [cabin.ccwu.cc](https://cabin.ccwu.cc) 的深色卡片导航站：首页一张卡片对应一个小工具，点进去就能用。

编码、哈希、二维码等计算都在浏览器本地完成，不经过服务器。

## 已有工具

- UUID 生成
- Base64 编解码
- 文字转二维码
- 哈希计算（MD5 / SHA）
- 时间戳转换
- JSON 格式化
- URL 编解码
- 密码生成
- 字数统计
- 颜色转换
- JWT 解析
- 大小写转换
- 图片转 Base64
- HTML 实体编解码

## 本地运行

需要 Node.js 18+。

```bash
npm install
npm run dev
```

浏览器打开 [http://127.0.0.1:43127](http://127.0.0.1:43127)。

生产构建（静态导出到 `out/`）：

```bash
npm run build
```

## 部署到 Cloudflare Pages

这个站没有后端接口，全部在浏览器里算完，所以用 **静态导出 + Cloudflare Pages** 最合适。推荐流程：VPS 用 HTTPS 推到 GitHub，再让 Cloudflare 连接这个 GitHub 仓库自动构建。

### 1. 在 GitHub 建空仓库

1. 打开 [https://github.com/new](https://github.com/new)。
2. Repository name 填 `tool-cabinet`（或你喜欢的名字）。
3. 选 Private 或 Public。
4. **不要**勾选 Add a README、.gitignore、license，保持空仓库，避免第一次推送冲突。
5. 创建后复制 HTTPS 地址，形如 `https://github.com/你的用户名/tool-cabinet.git`。

GitHub 已不接受账户密码。到 [Settings → Developer settings → Personal access tokens](https://github.com/settings/tokens) 新建 token：

- Classic token：勾选 `repo`
- 或 Fine-grained token：只授权这个仓库，Repository permissions → Contents → Read and write

把 token 存好，推送时密码栏填 token，不要填 GitHub 登录密码。

### 2. 在 VPS 上用 HTTPS 推上去

SSH 登录 VPS 后，先装 Git（Debian / Ubuntu）：

```bash
sudo apt update
sudo apt install -y git
```

如果代码还在 Origin，先克隆再加 GitHub 远程：

```bash
git clone <当前仓库的 git 地址> tool-cabinet
cd tool-cabinet
git remote -v
```

把下面的地址换成你的 GitHub HTTPS 地址：

```bash
git remote add github https://github.com/你的用户名/tool-cabinet.git
git branch -M main
git push -u github main
```

提示 `Username` 填 GitHub 用户名，`Password` 填刚才的 token。

如果这个目录的 `origin` 已经是 GitHub，直接推即可：

```bash
git remote set-url origin https://github.com/你的用户名/tool-cabinet.git
git push -u origin main
```

以后在 VPS 改完代码：

```bash
git add -A
git commit -m "更新工具"
git push
```

可选：把 token 交给 Git 凭据缓存，避免每次输入：

```bash
git config --global credential.helper store
```

下次成功推送一次后，会写到 `~/.git-credentials`。VPS 上请限制该文件权限：`chmod 600 ~/.git-credentials`。

### 3. 让 Cloudflare 连接 GitHub

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)。
2. **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → 授权 GitHub，选中 `tool-cabinet`。
3. 构建设置：
   - **Production branch**：`main`
   - **Framework preset**：`Next.js (Static HTML Export)`，没有就选 None
   - **Build command**：`npm run build`
   - **Build output directory**：`out`
   - **Root directory**：`/`（仓库根目录）
4. Environment variables 增加：
   - `NODE_VERSION` = `22`
5. **Save and Deploy**。

第一次构建成功后会给出 `https://tool-cabinet.pages.dev`（项目名不同则前缀不同）。之后每次 `git push` 到 `main`，Cloudflare 会自动再发一版。

在 VPS 上可先自检构建：

```bash
sudo apt install -y nodejs npm   # 或用 nvm 安装 Node 22
npm install
npm run build
```

成功会出现 `out/`。Cloudflare 构建时也会跑同一条命令。

### 4. 绑定自己的域名

Pages 项目 → **Custom domains** → 按提示加 CNAME。域名若已在 Cloudflare 托管，点一下就能接上。

### 5. 不经过 GitHub、直接用 Wrangler（备用）

```bash
npx wrangler login
npm run deploy:cf
```

适合临时发一版，或 GitHub 还没接上的时候。

### 不适合这条路的情况

以后如果加了需要服务器的功能（登录、数据库、Route Handler），再改用 [OpenNext](https://opennext.js.org/cloudflare) 或 [vinext](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) 部署到 Workers。当前这批工具用不到。

## 技术栈

Next.js、TypeScript、Tailwind CSS、shadcn/ui。二维码用 `uqr` 在前端生成。
