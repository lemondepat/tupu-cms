# 企业管理内容核对笔记

2026 年 12 月 20 日，依据本地主站 `../tupu` 的 `4bd4c6c0` 版本静态核对。未进入真实账号，未请求业务接口，未操作付款、成员或生产数据。原站只作为问题索引。稿件中姓名、企业、数字和项目皆为虚构练习。

## 任务与依据

文件路径相对主站根目录。下文的控制台视图位于 `src/components/company/views/`。

| 任务 | 主要代码证据 | 编辑时避免的旧说法 |
|---|---|---|
| 入口、角色、七项日常工作 | `src/components/home/ClassicHub.tsx`、`CompanyScopeSwitcher.tsx`、`src/components/shell/UserChip.tsx`、`src/components/account/ProfileSettingsView.tsx`、`src/components/company/CompanyConsole.tsx`、`src/lib/app/router.ts` | 公司切换框位于设计空间，少于两个选项时隐藏。头像菜单可进控制台。公司管理员与团队管理员的权限不同 |
| 员工、调整角色、只读排障 | `SeatsView.tsx`、`server/routes/companyMemberRole.mjs`、`server/routes/companyRoutes.mjs` | 员工行的可用动作取决于托管与权限。移除公司成员和停用平台账号有不同后果。不能将项目成员直接升为公司管理员 |
| 邀请与注册 | `InvitesView.tsx`、`src/components/company/CompanySeatInviteDialog.tsx`、`server/domain/registration.mjs`、`server/routes/companySeatInviteAcceptRoutes.mjs`、`server/db/db.mjs` | 普通员工新注册会创建托管的个人空间。临时设计师新注册不会创建。既有账号接受新公司的席位邀请时不交出原个人空间。同身份通用码可复用，停用邀请码不会使既有成员退出 |
| 团队管理、协作、交接 | `TeamsView.tsx`、`ContentBrowseView.tsx`、`src/components/home/ProjectCard.tsx`、`src/components/company/RemoveMemberDialog.tsx`、`server/domain/companyMemberRemoval.mjs` | 勾选迁移按单一作者处理，无勾选按人接管。移除托管员工时才有两种画布处理选项。交接不包括插件、素材库、回收站。项目成员只收回公司范围权限。未确认法律权属，文中只描述可见性与系统行为 |
| 用量、预算、归组 | `UsageView.tsx`、`TeamUsageTable.tsx`、`BudgetView.tsx`、`server/domain/companyBudget.mjs`、`server/domain/companyBillingGroups.mjs` | 用量日期按查看者所在时区，预算自然月起点由 startOfMonthIso 取 UTC 月初。个人与计费组独立检查，0 会拦截，空限制需点取消。达到上限后拦截新操作，不承诺某一笔跨过上限时自动截断。跨月退回按入账月份处理 |
| 席位、金币、账单 | `src/components/company/` 内的 `EnterpriseWallet.tsx`、`EnterprisePurchaseOptions.tsx`、`EnterpriseCheckout.tsx`、`EnterpriseCashier.tsx`、`CompanyLedgerView.tsx`、`server/domain/enterpriseQuote.mjs` | 自定义金额整数元，当前自助上限 10,000 元，起充金额及有效期取当前报价。阶梯计算的实付可含小数。人工渠道、促销、套餐及权益不作承诺，上线前重新核对 |
| 公司资料与展示 | `ProfileView.tsx`、`src/components/canvas/ReviewWatermark.tsx`、`src/components/profile/PublicCompanyPage.tsx`、`ShowcaseCuratorCore.tsx`、`src/components/market/ProvidersView.tsx` | 控制台资料只有名称、编号及品牌标志。公司主页需已开通并具备对应管理员身份。编辑资料与保存展示分开。没有推定开通入口，也不承诺水印能阻挡截图 |
| 操作留痕 | `AuditView.tsx`、`server/routes/companyRoutes.mjs`、`server/domain/companyAudit.mjs` | 本页调用未指定条数时，服务端默认最近 100 条。未据此推断保留期限、完整历史或自动备份能力 |

## 本地验收

共 16 篇操作指南、9 篇常见问题和 4 门情境课。原站六个管理员问题分别由 `company-no-console`、`company-join`、`company-stop-invite`、`company-amount`、`company-limit`、`company-log-term` 回答。`switch-company` 是对既有问答的修订。四门课程各四步，围绕入职、预算、项目交接、查账设计选择题。情境模拟只展示示例数据，实际操作应在受授权的公司范围内进行。
