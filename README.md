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

生产构建：

```bash
npm run build
npm start
```

## 技术栈

Next.js、TypeScript、Tailwind CSS、shadcn/ui。二维码用 `qrcode` 在前端生成。
