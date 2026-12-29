# 灵感图谱 CMS

`codex/cms-rebuild` 使用独立的本地 PostgreSQL 数据库和媒体目录。第一次启动时没有稿件或示例素材。后台使用 Strapi，读者页使用 React。页面只读取已发布文章，空栏目和空搜索不会加载预置内容。

## 在 Antigravity 中打开

通过「打开文件夹」选择本机的 `/Users/pat/Projects/tupu-cms`。这个目录已经检出重建分支。主站项目 `tupu` 是另一个仓库。

```sh
cd /Users/pat/Projects/tupu-cms
git branch --show-current
git status --short
```

若当前分支不同，先保存其他工作，再在此目录执行 `git switch codex/cms-rebuild`。同一目录里的编辑器共用当前分支。若其他工作树提示分支已被占用，直接打开上面的项目目录即可。

- [内容工作台](http://127.0.0.1:1340/admin/editorial) 管理草稿和已发布的文章。
- [读者首页](http://127.0.0.1:1340/academy) 显示公开内容。
- [读者数据](http://127.0.0.1:1340/reader-api/articles) 只提供已发布版本。

## 现有环境

使用 Node.js 24、npm 和本机 Docker 中的 PostgreSQL 容器 `tupu-pg`。已初始化的环境可直接使用。服务已启动时无需重复启动。重启服务前先停止这个项目正在运行的实例。

```sh
npm run build
npm start
```

开发时可用 `npm run develop`。修改 `reader/` 后执行 `npm run build:reader` 并刷新页面。读者包生成在 `public/reader/`，新上传的文件保存在 `public/uploads/`，两个目录互不覆盖。

## 全新安装

仅全新环境需要下列步骤。数据库初始化会检查同名角色、数据库和配置，发现已有环境时停止。首次运行需要有一个名为 `tupu-pg` 的本机 PostgreSQL 容器，映射本机端口 5432，并能在容器内用 postgres 角色创建数据库。

```sh
npm ci
npm run init:local
npm run build
npm start
```

启动成功后在另一个终端进入同一目录，执行一次 `npm run setup:local`，创建本机管理员、中文编辑布局和有时效的草稿令牌。此步骤不创建文章、分类或媒体。

数据库和专用角色均为 `tupu_cms_rebuild`，服务地址为 `127.0.0.1:1340`。配置、管理员凭据和受限令牌分别在 `~/.config/tupu-cms-rebuild/` 下的 `local.json`、`admin.json`、`mcp-token`。请勿把这些文件提交到 Git 或发给他人。项目级 MCP 配置位于 `.codex/config.toml`，仅开放内容读取以及文章草稿创建和修改。

## 内容结构

| 读者栏目 | 地址 | CMS 设置 |
| --- | --- | --- |
| 教程学院 | `/academy` | 教程学院，可选教学步骤或互动课程 |
| 学习路径 | `/paths` | 教程学院，展示类型选学习路径 |
| 创作案例 | `/cases` | 创作案例 |
| 提示词库 | `/prompts` | 提示词库 |
| 产品动态 | `/changelog` | 产品动态 |
| 官方博客 | `/blog` | 官方博客 |
| 帮助中心 | `/help` | 帮助中心 |
| 常见问题 | `/faq` | 常见问题 |

通过工作台创建文章并保存草稿。操作指南和问答可用文章的链接标识关联。学习路径按所填标识查找已发布课程。草稿预览链接有时效，未发布内容不会出现在读者列表和站内搜索中。

## 验证

```sh
npm run typecheck
npm test
npm run test:live
npm run test:ui
```

后两项需要已初始化且运行中的服务，界面测试还需本机 Chrome。测试不发布内容。品牌图形由 `reader/logoWordmark.ts` 定义，读者页图标为 `reader/favicon-32.png`。如需同步导出后台和预览图标，运行 `node scripts/brand.mjs` 后重新构建。
