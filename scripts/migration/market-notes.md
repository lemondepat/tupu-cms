# 灵感空间与画布复用核对记录

核对时间为 2026 年 12 月 20 日。下列路径相对于本地主站 `../tupu`，版本 `4bd4c6c0`。仅阅读界面和业务实现，未登录主站或操作真实交易、审核、发布和生成。旧版视频只用于确定用户任务。课堂使用示例情境。

## 入口与展示

- `market-access` 与 `market-studio` 对照 `src/components/landing/LiquidLandingView.tsx`、`src/components/market/MarketPage.tsx`、`ProvidersView.tsx`。访客可浏览，登录账号仍有可见性判定。创意工坊按类型、行业和名称筛选，创作者不出购买或收藏筛选项。
- `market-favorites` 对照 `src/components/market/MarketFavButton.tsx` 及 MarketPage 的 shownScopes。收藏需登录，筛选项随当前板块数据出现。行业按板块记忆。
- `market-personal-profile` 与 `market-company-showcase` 分别对照 `src/components/account/ProfileSettingsView.tsx` 和 `src/components/profile/` 内 PublicProfilePage、PublicCompanyPage、CompanyShowcaseCurator、ShowcaseCuratorCore。平台开通、本人或公司管理员身份、对外公开开关各自独立。资料与展示需分开保存。未从当前公司控制台调用处确认首次设主页的按钮，文中不承诺固定入口。
- `market-plaza` 与 `market-publish-access` 对照 `src/lib/app/flags.ts`、`src/components/canvas/HelpSidebar.tsx` 及 `src/components/WorkflowsView.tsx`。画布广场与市场发布由两个构建开关控制，缺省隐藏。画布卡片可进入只读预览，未查到 useImportWorkflow 的现行调用，故不保证预览页能导入。

## 买家与创作者

- `market-order`、`market-history`、`market-regenerate`、`market-buyer-lab` 依据 `src/components/market/TemplateCard.tsx`、`src/components/waas/MerchantSpaceView.tsx`、`src/components/market/template/` 下 TemplateConsole、TemplateStream、shared/StreamCard 和 shared/UploadZone。做同款进入详情，下单清空输入并呈现历史。初始订单失败退款见 `server/jobs/serviceRunner.mjs`。成功订单按输出位重生及次数约束见 `server/routes/serviceRoutes.mjs`。未承诺无限重生、额度或具体到账时间。
- `market-collection-buy`、`market-locked-work`、`market-publish-work`、`market-manage-work`、`market-gallery-lab` 依据 `src/components/waas/ArtworkPublishDialog.tsx`、`src/components/market/CollectionDetail.tsx`、`server/routes/collectionRoutes.mjs`。作品集从历史素材勾选，按页面顺序默认公开前三成并向上取整，至少一个公开项可做封面。界面没有任意拖排或通用改价，作者查看购买页也会看到锁。隐藏与删除分别处理。
- `market-publish-template`、`market-template-guard`、`market-template-review`、`market-template-lab` 依据 `src/components/canvas/SelectionToolbar.tsx`、`src/components/waas/` 内 MerchantModeBar、WaasConfigPanel、WaasPublishDialog、publishGuard 和 `server/routes/serviceRoutes.mjs`。至少一项输入、一项输出，行业单选，标签选填。价格校验依据最新成本。区分首次送审、涨价待审和审核员试跑，未将审核权限写给普通创作者。
- `market-earnings` 与个人发布管理依据 `src/lib/library/assetsFolders.ts`、`src/components/home/PublishedAssets.tsx`、`src/components/home/AssetStatsCards.tsx` 及 `server/domain/assetStats.mjs`、`server/jobs/serviceRunner.mjs` 和 `server/routes/collectionRoutes.mjs`。模板按成功订单的溢价计算，作品集按购买价格计算。未写死分成比例、定价范围或现金兑现承诺。

## 复用工作流

- `market-rerun`、`market-rerun-stale`、`market-rerun-stop`、`market-team-master`、`market-rerun-lab` 依据 `src/components/home/ProjectCard.tsx`、`src/components/nodes/NodeActionBar.tsx`、NodeContextMenu、ImageNode、`src/components/canvas/RerunBar.tsx` 和 `src/state/store.ts` 的 startRerun 及调度逻辑。替换上传在节点工具栏，起点不重算。未选的中间节点沿用已有内容。暂停只停止后续任务，已提交的仍会处理。

## 购买账号与付款方

模板和作品集购买分别由 `server/routes/serviceRoutes.mjs`、`server/routes/collectionRoutes.mjs` 调用 `server/domain/purchaseBilling.mjs`。这里的 `findUserCompany` 只传用户标识，`server/db/db.mjs` 只匹配托管关系。有已开通、有效的托管企业时按公司账户结算并校验预算。仅加入团队不改变市场购买的计费方。当前画布工作区决定的生成计费不能套用在市场下单上。
