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

这个站没有后端接口，全部在浏览器里算完，所以用 **静态导出 + Cloudflare Pages** 最合适。不需要 Workers、OpenNext 或 vinext。

### 1. 准备 Cloudflare

1. 注册并登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)。
2. 本机安装依赖后，先确认能构建：

```bash
npm install
npm run build
```

成功后仓库根目录会出现 `out/`，里面是可直接托管的 HTML/CSS/JS。

### 2. 命令行发布（推荐）

仓库在 Origin 上时，用 Wrangler 上传最省事。在项目目录执行：

```bash
npx wrangler login
npm run deploy:cf
```

第一次会提示创建 Pages 项目 `tool-cabinet`，通过后会给出 `*.pages.dev` 地址。

之后改完代码再执行一次 `npm run deploy:cf` 即可更新。

### 3. 用 Dashboard 连接 Git（可选）

如果仓库同时还在 GitHub / GitLab：

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → 接上仓库。
2. 构建设置填：
   - **Framework preset**：Next.js（Static HTML Export）或 None
   - **Build command**：`npm run build`
   - **Build output directory**：`out`
3. 保存并部署。之后推送到默认分支会自动发一版。

### 4. 绑定自己的域名

Pages 项目 → **Custom domains** → 按提示加 CNAME。域名若已在 Cloudflare 托管，点一下就能接上。

### 不适合这条路的情况

以后如果加了需要服务器的功能（登录、数据库、Route Handler），再改用 [OpenNext](https://opennext.js.org/cloudflare) 或 [vinext](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) 部署到 Workers。当前这批工具用不到。

## 技术栈

Next.js、TypeScript、Tailwind CSS、shadcn/ui。二维码用 `uqr` 在前端生成。
