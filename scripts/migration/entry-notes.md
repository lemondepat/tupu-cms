# 账号与设计空间的内容依据

2026 年 12 月 20 日。只读核对相邻主站工作区的界面、路由和处理逻辑。未运行主站，未查询用户记录或线上开关。以下路径相对主站的 src 目录，服务端文件另标。课程人物、组织和任务都是虚构练习。

## 首次访问与登录

- 官网双入口见 components/landing/LiquidLandingView.tsx，直达路径见 lib/app/router.ts 和 state/store.ts 的 applyRoute。主页未登录时会聚焦表单。从 /app 或团队文件夹直达时，会尝试在登录后回到原路由，仍需有访问权。
- components/market/MarketPage.tsx 的 marketVisible 区分游客公开浏览、账号权限限制和需登录的数字资产。未把登录等同于对所有板块开放。
- components/dialogs/AuthModal.tsx、components/auth 下 CodeLoginPanel、CodeField、PasswordLoginPanel 以及主站 server/routes/codeAuthRoutes.mjs 给出验证码、新号补邀请、已有账号和密码找回分支。未假定短信一定开放、邀请码一定含赠金或一定加入某个团队。
- 白屏排查结合 components/shell/AppErrorBoundary.tsx、components/canvas/ProjectLoadError.tsx、components/dialogs/AutosaveFailureModal.tsx。先保留未同步编辑，避免把清除站点数据当作第一步。

## 账户与团队

- components/shell 下 UserChip、UserMenuWallet 及 lib/account/accountSections.ts 决定账户菜单、支付方判断及席位入口。components/account 下 ProfileSettingsView、ContactBindingView、UsernameChangeView、AppearanceSettingsView、MemoryView 决定设置、绑定、用户名变更、主题和记忆。普通账号改用户名通常只有一次，按确认提示处理。
- components/billing 下 RecordsView、UsageDashboard、RechargeView 区分按任务查状态、流水与用量，充值渠道及有效期跟随页面。没有写固定价格、统一会员续费入口或退款承诺。
- components/home 下 CompanyScopeSwitcher、ClassicHub、WorkspaceHub、ProjectsSection、WorkspaceListTools、TeamPanelModal、FolderCard 核对公司选择、筛选、团队成员、文件夹操作。公司选择器仅在有多个范围时出现。团队链接不能授予成员身份。团队文件夹不允许直接移回个人空间。

## 编辑与创作

- App.tsx 的 handleDoubleClick 和 components/canvas 下 NodeTypePicker、PaneContextMenu、CanvasControls、HelpSidebar、ShortcutsPanel。Shift + 1 看全局，Ctrl 或 ⌘ 配合 0 回到 100%。锁定、评论和只读会影响部分编辑操作。
- components/nodes 下 NodePromptBox 和 Model3DNode 核实输入、上传 GLB、当前视角截图及只读限制。脚本与核图是练习建议。首尾帧要求所选模型支持。
- components/canvas 下 CanvasEmptyAsk、InspirePanel、AutoGenPicker、SkillsOverlay 及 state/store.ts 的 requestAgentPrefill。普通空画布「开始」默认直接发送，跟练草稿另有逻辑。手动确认约束节点生成，对话仍可能计费。
- components/canvas 下 PluginsSection、PluginDock、PluginOptionsModal、PluginConfigModal 区分单步插件、多步技能、选项注入、公司可见与公开审核。公司身份和运行入口影响结果，未承诺创建后仅自己可见。

## 本地校验

entry.json 包含 12 篇指南、8 条问答、4 门情境课、17 个步骤。已校验标识唯一、文章指向对应课程、答案下标有效、每步都有题干、选项、界面信息和反馈。课程均以 -lab 结尾。入库、视频和呈现由统一迁移流程处理。
