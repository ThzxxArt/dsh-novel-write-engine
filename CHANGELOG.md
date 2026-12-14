## 0.2.21

0.2.21 是 **DSH 兼容适配版**：引擎行为、状态文档、门控与任务书协议与 0.2.20 完全一致（`SCHEMA_VERSION` 仍为 1，面板 `payload_version` 仍为 7）。变的是插件对宿主的声明，以及一处只影响验收脚本的启动竞态。

### Changed

- **`engines.dsh` 从 `>=0.2.1-rc.2 <0.3.0-0` 放宽到 `>=0.2.1-rc.2 <0.4.0-0`**。DSH 0.3.0 起宿主会按这条声明**拒绝安装**不匹配的插件：0.2.20 在 0.3.0-rc.2 上装不上（`installation rejected: Plugin dsh-novel-write-engine@0.2.20 is incompatible with dsh 0.3.0-rc.2`），只能给每个版本单独开 `allow-version` 豁免。现在 0.3.x 直接安装。
- **五个 peer 依赖接受 `^0.3.0-rc.1`**（`dsh-tools`、三个 `dsh-client-ui-*`、`dsh-skill`），同时保留 `^0.2.x`，所以同一个包在 0.2 与 0.3 两代宿主上都能解析。这些包里插件只用到 `defineTool` 与 `ctx.slots.inject/register`，两个 API 在 0.3.0 中未变（`main`、`sidebar.panellist` 槽位仍在）。

### Fixed

- **真浏览器验收撞上新宿主的首启对话框**：DSH 0.3.0 的 Web 端首次加载会在约 2.5 秒后渲染一个全屏「Preview Notice」模态框，`check:visual` 原来只在固定延时后查一次「Continue 在不在」，抢不到就整轮超时——侧栏条目已经渲染出来，点击却被遮罩吞掉。现在改成「反复关掉当前所有模态框直到没有」并对点击做一次重试，0.3.0 与 0.2.3 两代宿主都能过。

### Compatibility

- 验证矩阵（命令与证据见 [docs/0.2.21-dsh-compat.md](docs/0.2.21-dsh-compat.md)）：

- **解析缓存改为按内容判定**：`readDoc` 的缓存原来按 `(size, mtime, ctime, ino)` 命中。Windows CI 上「同长度、恢复 mtime」的外部改写连 ctime/ino 都没有区分开，旧解析被原样返回——正是那个键要防的事。现在按文件字节的 sha256 命中：命中时仍读一次文件（毫秒级），只是不重新解析（600 章时间线解析 183ms）。新增 `FsStore.docParseCount` 供诊断。
- **`pnpm-lock.yaml` 随 peer 范围一并刷新**：放宽五个宿主 peer 后 lockfile 还记着旧 specifier，CI 第一步 `pnpm install --frozen-lockfile` 就失败，一个测试都没跑。新增断言把 importer 的 specifier 与 `package.json` 对上，漂移会先在本机变红。

  - **DSH 0.2.3-alpha.2**（本机安装版）：`check:host` 通过，`check:visual` 13 张截图通过。
  - **DSH 0.2.3-alpha.4**（0.2.3 线破坏性改动最多的一版）：`check:host` 通过。
  - **DSH 0.3.0-rc.2**（npm `latest`）：`check:host` 通过（挂载、面板 401→200、预设、headless 调用 `novel_init`、卸载），`check:visual` 13 张截图通过。

- 插件不改任何工具名、工具参数、门控、状态文档或面板协议；0.2.20 的项目与配置不需要迁移。

## 0.2.20

0.2.20 修的是「引擎说的和引擎做的不是一回事」：任务书超过宿主 8,192 码点会被从中间剪掉、读模型在 600 章规模上慢十几倍、门禁把「没人判」写成 `pass`、真实稿的合法写法被当成缺陷。仍是 28 工具、13 门控、15 维、150 分制、8 个风格包、8 个台账；`SCHEMA_VERSION` 保持 1。

### Added

- **`novel.yaml` 新增可选 `quotes: ascii | curly`（默认 `ascii`）**：对白引号风格由项目声明。`curly` 下弯引号与「」合法、半角 `"` 才是 `ILLEGAL_QUOTE`；两套混用仍然拦。`QUOTE_UNBALANCED` 在 `curly` 下按**跨段状态机**判（段首续引号不算新开，章末未闭合才报）。`novel_init` 可传；`novel_amend` 可在归档第一章前改一次。**引擎不会自动改写正文里的引号。**
- **项目字段 `strict_cross`（默认 `false`）**：设为 `true` 时 `RESOURCE_MISMATCH` 与 `LOCKED_DETAIL_DRIFT` 从 advisory 升为 blocker。`DUPLICATE_PARAGRAPH` 与 `TIME_REGRESSION` 无论开关都是 blocker。
- **`novel_check` 新增可选 `self_check_waivers: [{id, reason}]`**：自查行确实无法判定时显式豁免，理由写入 check 文档（`self_check.waivers`），PG-12 不再因此拦。机器项不可豁免。
- **项目字段 `self_check_required`（默认 `true`）**：唯一关闭「缺答即拒归档」的开关。
- **check 文档 `self_check.summary.unanswered`** 与每行的 `blocking` 标记：区分「本章不适用」（无对白、空章）与「没人回答」。
- **章节账本 `final_check_partial`**：`final_check` 记 `pass` 要求 content + integrity 双域都过；只跑一域时记 `fail` 并打此标记。
- **面板快照 `checkStale`**：check 的 `content_hash` 与当前正文不符时置位，清单与 advisory 一并置空，不再展示过期结论。
- **`novel_state {kind:'history', with_chars:true}`**：`chars` 改为显式请求。

### Changed

- **任务书窗口化**：七份任务书在 120 人物 / 4,800 时间线夹具与 600 章夹具上都 ≤ 8,192 码点（此前 P6 281KB @58 章、1.03MB @600 章）。`context_meta` 升 version 2：`complete` 是真布尔、`strategy: complete|windowed`、`budget{unit,limit,used,exempt,overflow}`、`omitted`、`compacted`、`fetch`（`novel_state` 或 `novel_export`）。**正文从「豁免」改为「最后裁、按段裁」**——宿主会从中间剪断且没有任何回执，按段裁 + 指针至少让读者知道自己缺什么。
- **按阶段装填**：`book_plan` / `scene_distribution` / `previous_ending` 只给 P1–P3 与 P5；P6/P8 不再带 `plan`（读的是要归档的 `summary`）；P4/P6/P8 不带计数口径字段。review / check / machine 超阈值时换成「码 + 段号 + 摘录」的定位器，完整文档用 `novel_state` 取；`self_check` 只留 id 与短标题，且只发 P3/P4。
- **规则阈值（真实稿误报治理）**：`PARALLEL_RUN` 不再把同主语/同人名的连续短句当排比（两字动词骨架仍报）；`ENUMERATION` 从 6 项提高到 7 项才报；`PUNCT_STANDARD` 的「中文字之间的半角空格」降为 advisory（半角逗号/括号仍是 blocker）；`CHAPTER_END_OPEN` 认「（本章完）」「本章完」与弯引号收尾；`LONG_PARAGRAPH` 改按 **CJK 字数（标点不计）** 计，默认值 90 → 150，`WordMetrics.paragraph_max_words` 同口径。
- **`TIME_REGRESSION` 升为 blocker**：故事时间倒退不再只是提示。迁移方式：用 `novel_amend` 修 `state/timeline.yaml`，或回 `novel_rollback {toStage:'P3'}` 重写本章时间；**没有关闭开关**。
- **自查缺答不再算 pass**：P6 `novel_check` 不回答 8 项且不豁免时，check 记 `na` + `blocking`，PG-12 拒绝归档。迁移方式：补 `self_check`，或用 `self_check_waivers` 说明理由，或项目级 `self_check_required: false`。
- **PG-08 在 `submitReview`（P4）也开始跑**：`fixed` 声明在被作出时就被判，不再等到 P6 才打回。证据必须逐字出现在当前正文，**且不能是上一版已有的句子**（同一段落被改写过的除外）。
- **PG-06 的卡片豁免只对已归档卡生效**：计划卡不再豁免「连续同类型」，只给出 `PG-06_CARD_WINS` 警告说明卡片钉住了类型。
- **读模型**：`FsStore.readDoc` 按 `(size, mtime)` 缓存解析结果（命中返回 `structuredClone`），`readJournal` 同样缓存；`effortProjection` / `report` / `panel` 的 journal 扫描从「每章一次」改成一次遍历建 Map；review attempts 按 journal 身份记忆。600 章 / 24,001 行 / 8.1MB journal 上的 p95：`getStatus` 1,774→72ms、`report` 1,689→94ms、`panelSection` 843→62ms、`auditHistory(50)` 769→31ms。

### Fixed

- **任务书被宿主静默剪断**：0.2.17 起 `context_meta.complete` 恒为 `true`，而宿主超过 8,192 码点只保留前 4,096 + 后 1,024。现在七阶段全部装得下，装不下时如实报 `overflow` 并给出取回路径。
- **`PARALLEL_RUN` / `ENUMERATION` / `PUNCT_STANDARD` / `CHAPTER_END_OPEN` 误伤真实稿**：50 段去标识化反例集在 0.2.19 上 28 条误报，现在 0。
- **`novel_review {amend_issues}` 丢掉分数门**：修正后与 `submitReview`/`rollback` 共用同一个 blocking 构造，不会出现「状态说没拦、归档却拒绝」。
- **面板自查清单展示过期 check**：正文改过之后仍显示上一版结论。

### 发布准备（0.2.20 发布前复审）

- **版本树统一到 0.2.20**：`package.json`、`PANEL_VERSION`、`DESIGN.md`、`README.md`、`CHANGELOG.md` 此前只有 CHANGELOG 是 0.2.20，其余仍是 0.2.19。现在五处一致，并由 `check:docs` 的四条 `version/*` 断言固定（`version/panel`、`version/design`、`version/changelog`、`version/readme`）。
- **`novel_status.project` 给出三个门控开关**：`quotes`（缺省按 `ascii` 显示）、`strict_cross`、`self_check_required`，以及绑定文风包时的 `style`。此前它们只能靠打开 `novel.yaml` 才能看到，作者做完升级迁移无法确认是否生效。
- **README 的升级须知按 0.2.20 重写**：五件必须知道的事（弯引号书声明 `quotes`、自查缺答不再算 pass、`allow_delete` 移除、`TIME_REGRESSION` 升 blocker、任务书形状变化）与三条行为变化；`quotes` 的迁移示例用 `add`（0.2.19 的书没有这个键，`replace` 会被拒）。
- **README 不再写死会变的数字**：覆盖率、包体大小、`check:hygiene` 文件数此前写死且已全部过期，现在只留能被门禁验证的测试文件数，其余指向 `docs/0.2.20-acceptance.md` 的门禁表。
- **README 的 7 个 `docs/` 相对链接改成 GitHub 绝对地址**：`files` 不含 `docs/`，npm 页面上相对链接是 404。
- **`tests/preset.spec.ts` 不再钉死版本字面量**：改为「名字对 + 合法 semver + engines 不变」，发版不再需要改与预设无关的测试。
- **测试与证据**：新增 `tests/0224-release.spec.ts`（迁移路径：`quotes`/`self_check_required` 可改、归档后不可改、`status.project` 可见）；产出 `docs/evidence/0.2.20/`（13 张截图）；新增 `docs/0.2.20-release-review.md` 记录本轮全部发现、红灯证据与门禁实测。

### Fixed（0.2.20 第六轮复审）

- **详情抽屉读失败后没有重试**：章节详情与质量详情的失败态只有一行文字，只能关掉重开。两个抽屉现在各带一个「重试」按钮，复用打开抽屉的同一个回调（传章号重新拉取）。
- **核实**：P5/P6 的 brief digest 覆盖 `summary` 一事**已由加载层保证**（`loadAt` 把 `pipeline.draft.summary` 补进内存里的 plan，digest 依赖项本就签 `plan.summary`）。本轮先按 brief 层再补一次实现，红灯测试未变红，遂删掉重复逻辑，只留回归测试。

### Fixed（0.2.20 第五轮复审）

- **面板 `worldbook` 的卷列表与大纲漂移不受预览预算约束**：50 卷可到 76 KB 而 `truncated` 仍是 `false`，400 行的 drift 更大。现在卷列表留 12 条、drift 留 10 条，两者都进 `counts`（`{total,shown}`）并参与 `truncated`。
- **概览「全书归档进度」的分子是章卡数**，图例却写「N% 已归档」，与 `novel_status.progress.percent`（按章节记录）不是一个数。改为归档章数。
- **章节详情的字数按码点算**，与旁边章节表的词数口径不同；改用引擎的 `countWordMetrics`。
- **`fetchPanel` 把 200 响应里的 `{error}` 信封当数据**：面板清空或读 `payload.selection.root` 抛错。现在识别为失败并显示原文；abort 也不再显示英文「This operation was aborted」。
- **`useIsNarrow` 缺 `addListener` 回退**：旧 Safari/WebView 上没有监听器，面板宽度永不更新。
- **`check:visual` 的文风卡选择器永远命中外层容器**：九行断言与浮点扫描实际在读整页。面板新增 `nwe-style-card` 钩子，门禁改为精确选择器并断言节点长度。
- **复核确认**：`amend_issues` 保留 check 阻断（第三轮）、`done` 退回后可 `reopen`（第三轮）两条已修，旧清单未更新。

### Fixed（0.2.20 第四轮复审）

- **`novel_report` 的大纲漂移列表不受预算约束**：400 章、卡名被改过的书返回 34 KB 并带 `window.complete: true`。收缩步骤补上 `outline.drift`（保留前 5 条，计数不裁）。
- **P5 任务书把评审带了两遍**：`issues` 一直是 `review.issues` 的逐字节副本，30 条 issue 的合法评审到 21,528 码点，`complete: true` 与 `overflow: true` 同时出现。副本删除；`review` 进入压缩集，保留**每一条** issue 的 `problem`/`fix`（各截 96 码点）与全部 blocker id，实在装不下才退成「阻断优先 + 前 10 条」。压缩后的 `issues` 仍是数组、键名不变，计数移到 `issue_counts`。
- **损坏台账的修复原文上限是 64 KiB 字节**：宿主只保留 8,192 码点，且按字节切会切断多字节字符。改为 5,600 码点、按码点截断，回执加 `raw_total` / `raw_path`。
- **`novel_archive` 会写出不在任何卷内的 archived card**：章号超出最后一卷时，`markOutlineArchived` 现在扩展该卷的 `end_chapter`（记 `OUTLINE_VOLUME_EXTENDED` 警告）；落在两卷之间的空档直接拒绝归档并说明改法。此前这种情况让之后每次 `novel_outline` 写入都被自己的不变量拦死。
- **`novel_restore` 恢复正文后用旧正文推导 blocking**：`pipeline.blocking` 现在按恢复后的文本重算，`novel_status` 不再展示与磁盘不符的 check 阻断。
- **锁被回收后仍会提交**：新增 `FileLock.assertOwned()` 与错误码 `ENGINE_LOCK_LOST`，事务在第一次 rename 前校验自己仍是锁的持有者。此前 `lockMaxAgeMs` 抢走一个慢事务的锁之后，两个 writer 都会 rename。
- **回滚删除新建文件后不 fsync 目录**：掉电窗口里会出现「日志说已回滚、文件还在」的台账。
- **`novel_diff` 原样回显 before/after**：整章 diff 可到 40 KB，宿主剪成半截 JSON。现在 `before`/`after` 各 1,000 码点、`hunks` 60 条，`added`/`removed` 仍是全量计数，被截时给 `truncated` 回执。
- **`novel_amend.patch[].value` 在宿主侧变成无类型无说明的参数**：`type: 'json'` 编译后是 `{}`，模型拿到的替换值参数没有任何说明。补上 description（schema 仍是开放的）。
- **`check:docs` 的两条恒真断言**：台账数量改成从 `STATE_FILES` 派生并逐本要求 `docs/states.md` 描述文件（`docs/states.md` 已补上八本台账的文件名）；自查 basis 从「全文出现」改成「这一行出现」。
- **三个错误码不在任何文档里**：`docs/tools.md` 补记 `ENGINE_JOURNAL_MISSING` / `ENGINE_TXN_IN_PROGRESS` / `ENGINE_CONFIG_INVALID` / `ENGINE_LOCK_LOST`。

### Fixed（0.2.20 第三轮复审）

- **工具结果按缩进 JSON 度量、按紧凑 JSON 之外的字节交付**：`jsonOutput` 用 2 空格缩进渲染，而每个预算都按 `JSON.stringify` 的紧凑结果算，实测 7,200 码点的页到宿主手里是 10,086——引擎证明「装得下」的结果仍被剪断。现在渲染紧凑 JSON，与预算同源。
- **P1 任务书在 65 章真实书上一条伏笔都装不下**：公平分配把 290 码点分给伏笔块，而最近的伏笔行裁到 80 字/条后仍要 330，块直接归零，同时全文只用了 4,354 / 8,192。现在严格裁剪不下的行再做一次「最小形态」（24 字/条、列表留 1）裁剪，并在公平分配之后把剩余预算还给仍被截断的块。真实书 P1 恢复 `open_foreshadows: 1/97` 并带 `clipped` 收据。
- **`novel_state {kind:'outline'|'worldbook'}` 完全没有预算**：600 张章卡的大纲 344KB、2,000 条设定可到 74KB，直接整份返回。现在这两类文档也收缩并回执 `truncated` / `omitted{key:{total,shown}}` / `hint`。
- **`novel_status` 的归档预检用另一套 gate 参数**：`archivePreflight` 自建 `{rulepack,minScore}`，curly 书被判 `PG-04 ILLEGAL_QUOTE`、`self_check_required:false` 的书被判 `PG-12`，而直接归档却能成功。预检与写路径现在共用 `gateOptions(snapshot)`。
- **`novel_rollback` 让 PG-08 把已修 blocker 判成「上一版就有」**：rollback 把当前正文复制进 `history/chapters`，`previousDraftTextFor` 取到这份同字节副本，之后任何 fixed 证据都不算新。基线现在跳过与当前正文相同的版本。
- **外部编辑后没有任何修复入口**：journal hash 闸门拦掉所有写，而 hint 让用户去 restore——restore 自己被同一闸门拒。`novel_restore` 现在把要回写的路径（全量恢复用 `'*'` 哨兵）交给闸门；`novel_amend` 允许重写它显式命名的那个文档。不相干的写仍然 `ENGINE_TXN_ABORTED`。
- **`novel_amend` 的删除守卫对 map 形台账失效**：`state/locks.yaml` 可以在没有 `deleted` 的情况下整段清空，而 lock 是 `LOCKED_DETAIL_DRIFT` 的 baseline。map 形 section 现在也逐行比对。
- **`novel_state` 的 `issues`/summary 变更不改变 P5/P6 任务书 digest**：原地 amend 台账或仅补 summary 后旧收据仍算 current。P3/P4/P5/P6/P8 的依赖补上 `summary`，P6 补上实际渲染的台账。
- **`novel_reopen` 在「下一章已起草再 rollback 到 P1」时永久拒绝**：`idle`/`P2` 现在算空章（草稿留在磁盘上会带 `REOPEN_DRAFT_LEFT` 警告）。上一轮改成 `stage==='done'` 后，这条合法序列成了死路。
- **锁：`stat` 失败被当成「锁没了」**：悬空 symlink / ELOOP 会让 `acquire` 在 deadline 之前无限忙等并永久占住项目互斥锁；现在只有 lstat 也失败才算消失，其余按 `ENGINE_IO_*` 立刻抛。
- **`release()` 先删 nonce 再 unlink**：并发 acquirer 会在这段 await 里把活锁判成遗留并抢走，随后被我们的 rm 删掉。nonce 现在在 `finally` 里删。
- **journal 解析缓存只按 (size, mtime)**：`cp -p` / `rsync -a` 恢复的等长 journal 会永远读到旧解析。键补 ctime/ino 与 5s TTL。
- **`reconcileJournal` 对「目标被换成目录」抛裸 EISDIR**：所有写与 `novel_audit` 变成非引擎错误；不可读的受跟踪路径现在记成 mismatch。
- **`pruneBackups` 在 mtime 相同时按目录名排序**，可能删掉刚提交事务的备份（reopen 因此永久失败）。排序主键改 manifest `at`。
- **`ascii` 引号按段算奇偶**：跨段续引（GB/T 15834 合法写法）被 `QUOTE_UNBALANCED` 拦。改为章节级状态机。
- **`line_start` 词条无视 `excludeRight`**：「话说得漂亮」「话说清楚」被判元叙述 blocker。
- **`好像` 不是比喻标记**：`METAPHOR_STACK` / 风格比喻密度对它永久漏报；同时把右侧窗口收到同一分句，避免把下一分句的 `墙` 当成喻体。
- **同一 span 两个零容忍 blocker**（`显而易见` + `显而易见地` 等嵌套词条）：长词条独占 span。
- **`【Day 3 · …】` 系统面板被判出戏**：`SYSTEM_LABEL` 现在豁免整段 `【】` 面板（与 S5 一致）。
- **`3～5 天` 被判特殊符号**：数值区间豁免。
- **`opening_repeat.exclude` 的两字项是死配置**：运行时只比首字；现在按 opener 前缀匹配。
- **`ENUMERATION` 一章只报第一处序数排比**：`reported` 是章级标志且从不重置；现在每个 run 报一次。
- **`CONCLUSION_FIRST` 把「觉得…所以…」判成结论前置**：`causals` 收窄为后置理由词（因为/由于/只因）。
- **`STYLE_PARAGRAPH_CHARS` 的守卫混用单位**（字符上限比字数上限）：改为「全局 blocker 已经拦下就让位」。
- **`TIME_REGRESSION` 只认阿拉伯数字**：`第十日` / `第三日` 现在也能解析（`story_time` 从不校验格式，等于一条 blocker 规则可被写法关掉）。
- **面板 bundle 的 etag 活过 `missing`/`busy`**：恢复项目后刷新永远 304，面板停在「项目不在了」。无 etag 的 payload 现在清空校验值，且只有 ready 视图才发 `if-none-match`。

### Fixed（0.2.20 复审轮）

- **`quotes` / `strict_cross` / `self_check_required` 不在项目 schema 里**：`novel_init {quotes:'curly'}` 会写出引擎自己读不回来的 `novel.yaml`，之后所有写都被 `PROJECT_UNREADABLE` 拦死。三个字段现在都进 schema，`novel_init` 与 `novel_amend` 都能设置。**这是本轮唯一的 P0。**
- **窗口化回执不诚实**：行内字段被截到 80 字、嵌套列表只留 2 条时不再谎报 `complete:true`；`omitted` 新增 `clipped` 计数，`complete` 转 false 并给 `fetch`。行装得下就整行给（一章五个事件不会再变成两个）。
- **P4 任务书超上限**：必填块（活跃人物卡）现在也能被按行窗口化并写收据；P4 的 machine 块改为「计数 + 字数指标」形态；`BRIEF_DIGEST_PLACEHOLDER` 改为真实 digest 长度（此前少算 96 码点）。8 张 400 字人物卡的项目上 P4 从 11.4KB 降到 ≤8,192。
- **两阶段 `novel_brief` 超上限**：合并结果装不下时仍返回全部阶段（调用方要的），但附 `BRIEF_BATCH_OVERSIZE` 警告，提示逐份调用取回的 digest 与本批相同。（0.2.20 复审更正：原条目误写为「只返回第一个 + `BRIEF_BATCH_SPLIT`」，该警告码从未实现。）
- **`novel_state` / `novel_report` / `novel_audit` 被宿主静默剪断**：真实 58 章书上分别到 19.8KB / 15.6KB / 16.3KB。分页类读模型按成形后载荷自适应收页并标 `reduced`；`report` 新增 `window:{complete,omitted,fetch}`；`auditHistory` 默认页改为头部（cursor 可向后走完全部），新增 `latest:true`，超限给 `JOURNAL_PAGE_PARTIAL` 警告。
- **PG-04 不传 `quotes`**：`quotes:'curly'` 的书在 P3 被 `ILLEGAL_QUOTE` 拦死（P6 与归档都传了真值，只有 PG-04 用默认 ascii）。
- **PG-10 不传 `strict_cross`**：`strict_cross:true` 下 `RESOURCE_MISMATCH` / `LOCKED_DETAIL_DRIFT` 在 P6 是 blocker，在 PG-10 却仍是 advisory。
- **字节不变的修订能关掉 blocker**：首次修订没有历史基线，PG-08 的「这句话是不是新的」形同虚设。修订现在以被替换的正文为基线；`amend_issues` 把 blocker 标 `fixed` 还要求正文真的变过；首次 review 也不能「生而 fixed」。
- **`novel_restore` 可删掉已归档章**：恢复 `state/chapters.yaml` 现在要求每个已归档行的 `content_hash`/`archive_digest` 原样保留。
- **归档后的 P1 任务书让 `novel_reopen` 永久失败**：`state/briefs.yaml`（追加式收据）移出「归档后变更」检查与 reopen 回滚集——这正是 `novel_status.next` 自己推荐过的下一步。
- **释放墓碑能抢走活锁**：`.dead` 现在必须 pid/startedAt/nonce 全等才被采信，`acquire` 成功即清墓碑。
- **补偿失败仍写 `aborted`**：事务补偿不完整时保留 `pending`，下一次写判 `partial` 并拒绝，不再在半恢复的项目上继续。
- **`novel_amend` 路径可污染 `Object.prototype`**：`__proto__` / `constructor` / `prototype` 段一律拒绝，遍历改用 `Object.hasOwn`。
- **SC-CONCRETE 不可答 pass、未回答的纯模型行不阻塞**：`pass` 冲突只对 `hybrid` 行生效；纯 `model` 行未回答 = `na` + blocking。
- **面板 600–760px 章节表一行不渲染**：`NARROW_QUERY` 与 CSS 断点统一到 760px，首帧读 `matchMedia`。
- **面板其余 11 项**：切换失败后仍向失败项目发请求、304 毒化失败页、失败刷新丢 payload 使回退横幅不可达、栏目无超时、两个详情面板互相取消后永久 spinner、`not_registered` 不重置查询状态、过滤器跨项目残留、页签计数是当前页、`FoldBlock` 不惰性、推进次数不渲染、页签简介与表头计数不一致。
- **存储/规则层 16 项**：`detail.anchors` 注入、`readDoc` 缓存只按 (size,mtime)、`normalizeLegacyCheck` fail-open、`pruneBackups` 静默失败、卷改名误报；AI-tone 段号、顿号阈值、S5 豁免、`他说：` 误报、退化 frame、分隔符双报、C8 覆盖数掩盖零容忍 blocker、未知 `AI_TONE_*` 码、curly 下未闭合半角引号、`max_stacks` 形同虚设。
- 详细清单、复现证据与**未修复项**见 `docs/0.2.20-review.md`。

## 0.2.19

0.2.19 把「投稿前自查表」那 13 项从**编辑脑子里的经验**变成引擎里的**可核查对象**：各有稳定 id、判定来源与证据段落；同时把 `DESIGN.md` 写了很久、代码里一行没有的「机检度」补上——格式硬性 15 分从自评改成引擎给分。

仍是 28 工具、13 门控、15 维、150 分制、5 个语义项、8 个风格包、6 种导出；`SCHEMA_VERSION` 保持 1，`payload_version` 保持 7。

### Added

- **投稿自查清单 13 项（`SC-1` … `SC-13`）**：5 项纯机器（破折号、标点、段落、分行、转场）、7 项「机器举证 + 模型下结论」、1 项纯模型（画面感）。`novel_check` 的 check 文档新增 `self_check`，13 行恒按清单顺序，带判定、规则码与段落证据；`docs/selfcheck.md` 与代码里的 `SELF_CHECK_SPEC` 逐行比对（`check:docs`）。
- **11 个新规则码**：`METAPHOR_STACK`、`PROSE_ABSTRACT`、`FRAME_REPEAT`、`PARALLEL_RUN`、`ENUMERATION`、`DIALOGUE_RUN`、`QUOTE_UNBALANCED`、`PUNCT_STANDARD`、`SHORT_PARAGRAPH`、`MID_SENTENCE_BREAK`、`CHAPTER_END_OPEN`。其中只有 `QUOTE_UNBALANCED`（引号未配对）与 `PUNCT_STANDARD`（中文稿里的半角标点/空格/装饰符）是 blocker，其余 9 个都是 advisory。
- **规则包新增可选块 `selfcheck`**：阈值、关联词帧、抽象名词表、序数表、装饰符表。整块可选——旧规则包没有它时 11 个新码全部静默，输出与 0.2.18 一致。
- **机检度（`MACHINE_SCORING`）**：`R-W-06` 段落长度、`R-W-07` 去 AI 味、`R-W-08` 硬性禁令、`R-W-09` 字数、`R-W-10` 标题——这 5 维共 15 分由引擎按 `min(cap, weight × hits)` 计分，模型的声明值被记录但不生效。`novel_review` 回执新增 `adjusted[]`（你写的 / 引擎算的）与 `machine_scores`，review 文档同步落盘；`novel_brief P4` 提前给出机器分，模型按它复算总分。
- **`R-W-13 信息增量` 由 ● 改 ◐**：设计纠偏——「这一章有没有给读者新信息」没有可辩护的机械读数，标成「引擎给分」是文档错误。
- **全书报告 `self_check`**：章节账本记住每章的清单结果，`novel_report` 聚合 13 项的 pass/fail/na 与 `fail_rate`，并给出最差三项。
- **口径变更标记 `scoring_basis`**：归档时在章节账本写下 `machine`（评审带 `machine_scores`）或 `self_report`（0.2.18 及更早的旧行）。`novel_report` 遇到旧行时给出 `scoring_basis.legacy_chapters`，说明「重跑 P6 会按机检度重算、分数可能下降」，不再把两种口径悄悄平均。
- **面板「自查清单」卡**：13 行、√/×/—，一行一句判词；390px 不横向溢出。

### Fixed

- **`AI-TPL-001` 从来没命中过**（D1）：AI 腔正则编译时只给 `g` 旗标，而这条模式的 `^…$` 意味着「整章就是这一句」。新增条目级 `multiline: true`，并让编译器**拒绝**带 `^`/`$` 却没声明的模式——同一类缺陷不能再从新条目回来。
- **比喻计数把「好像 / 画像 / 偶像」算成比喻**（D2）：标记「像」是单字，纯子串计数让它在一句话里数出三个比喻。匹配器现在要求左侧不是复合词词头（好/图/画/偶/石/木/泥…）、`似的` 必须挂在 `像/跟/和/如` 后面、右侧 12 字内要有具体名词或量词，`像他这样的人` 这种介词用法不算。实测真实 57 章稿：0 误报。
- **P4 任务书只带 12 条禁句**（D4）：`banned_patterns.slice(0, 12)` 让 5 个内置包被截（最多丢 5 条），模型被扣分却从没被告知那几条。现在全量带上，示例也全量。
- **`DIALOGUE_RATIO_SKEWED` 零直接用例**（D5）：56 个码里唯一没有规则层断言的，补齐正例、两个反例与判定细节断言。
- **`STYLE_PARAGRAPH_CHARS` 对 7 个包静默**（D3，判定修正）：不是代码缺陷——包上限 ≥ 全局 90 时，包要报的段落集合是 `LONG_PARAGRAPH` 已拦住集合的子集，让它开火只会在已被 blocker 挡住的段落上再叠一条 advisory。真缺陷是 7 个包装了声明的不可达约束且无人断言；本轮写进 `docs/stylepack.md` 并逐个断言该 guard 语义。
- **风格包 `……` 模板改为惰性匹配**：贪心的 `{0,12}` 会让「不是要钱，而是要命。他不是怕死，而是怕疼。」只算**一次**帧——一次匹配吞掉两处。计数要用最近的 B，不是最远的。

### Changed

- `PANEL_VERSION` / `package.json` 升到 0.2.19。
- README 的规则码表、工具与文档计数、工作树验证数字按实测更新。
- `novel_check` 新增可选入参 `self_check`：只接受 hybrid/model 行；机器行传了直接拒；机器已判 fail 的行不得填 pass。

### 迁移

- 在飞草稿可能因为两个新 blocker 突然过不了格式门：两者都是机械可修的，`novel_check` 回执给逐段证据。
- 格式硬性五维的分数以引擎为准；总分请按 `novel_brief` 返回的 `machine_scores` 复算，否则 `ENGINE_SCORE_MISMATCH` 会同时回显两个数字。
- 旧规则包没有 `selfcheck` 块时 11 个新码静默，check 文档不写 `self_check`；给包补上该块即可启用。紧急情况可用 `exemptions: [PUNCT_STANDARD]` 单条关闭，不改代码。

## 0.2.18

0.2.18 修一个宿主升级后的**面板 400**：DSH 0.2.2 起把 `Connection` 放进 Cordis 服务隔离，插件从外部调用 `connection.admit()` 会抛 `cannot get property "connection.authentication" without inject`，宿主把处理器抛出的异常统一回成裸 400，于是面板显示「书稿读取失败」。同一个版本移除了 `connection.requestRejection`，改由路由自身的 `auth` 策略在进入处理器前认证。

### Fixed

- **面板在 DSH 0.2.2 上返回 400**：路由现在显式声明 `auth: 'required'`，由宿主完成认证；插件只在宿主仍提供 `connection.requestRejection`（旧版）时用它做第二道栅栏，不再调用 `admit()`。
- **回归门禁**：`pnpm check:host` 现在会在新版宿主上直接失败（`authenticated panel request should be 200, got 400`）；新增单测覆盖「宿主隔离 Connection、只暴露 `admit`」的形态，断言路由不调用它且照常出数据。

### Changed

- `PANEL_VERSION` / `package.json` 升到 0.2.18。

## 0.2.17

0.2.17 做两件事：给书一个**文风层**，并把 20 处「门看起来在、其实没在」的证据洞补上。仍是 28 工具、13 门控、15 维、5 语义项、6 导出；`SCHEMA_VERSION` 保持 1，`payload_version` 保持 7。

### Added

- **8 份内置风格包**（`stylepacks/*.yaml` + `index.yaml`）：冷峻悬疑、热血快节奏、群像权谋、无限流、轻松日常、女频拉扯、稳健种田、怪谈克苏鲁。每份含句长分布、段长/句数、对白目标、禁句、示例、评审要点与阈值；`pnpm validate:stylepacks` 编译即验证。
- **风格包编译器**（`src/rules/style.ts`）：14 条断言，坏包在启动前被拒；英文题材标签经 `STYLE_GENRE_ALIASES` 归一成 12 个中文枚举；`不是……而是……` 按模板 `A[\s\S]{0,12}B` 匹配而不是子串。
- **十条 `STYLE_*` 规则**与**九项风格指标**（句长分档、变异系数、段宽、段句数、对白双口径、抽象情绪密度、比喻密度、爽点空窗、情绪线索密度）。九条 advisory，只有 `STYLE_BANNED_PATTERN` 超过包内 `banned_patterns_max` 才升 blocker。
- **七类 `AI_TONE_*` 规则**：39 条 entry，带 `scope`/`window`/`escalation`/`exclude_if_matches`/`replacement`；同一 span 与零容忍重叠时 AI 腔胜出（一个词一个 owner）。
- **创建期与迁移确认门控**：`novel_init` 在写盘前把五个不可变字段摆给用户确认一次；旧项目设 `style` 走 `novel_amend` 时同样确认。`confirm: false` 跳过；无回答方/子代理/非活动会话降级为 `skipped:*` 并在返回里标注，用户取消则中止且不写任何文件。
- `/novel style list`、`/novel style show <id>`；`novel_status.style`、`novel_report.style`、面板文风行与质量栏风格指标。
- `pnpm check:docs`：断言工具数、门控数、操作数、内置风格包数与两处 8 行清单逐行一致。

### Fixed

- **字数口径**：全角缩进 `U+3000` 不再计词（此前每段凭空 +2 词，1,900 字章可过 2,000 字门）。
- **证据连续性**：引文只允许跨相邻两段拼接，不再 `join('')` 后匹配；跨段时返回 `span`。
- **PG-09 短章**：1–2 段章节不再数学上不可满足；三处引文归一化后必须互异。
- **语义匹配器统一**：`semantic.ts` 与 PG-08/09 共用 `matchEvidence`，全角引号与跨段判定一致。
- **词表误杀**：`话说`/`读者`/`书友` 改 `line_start`，`似乎`/`仿佛`/`不禁` 改 `standalone`；「他话说了一半」「杂志的读者」不再被拒。
- **锁定基线**：外貌锚点下限 8→2 字；无基线时报 `LOCK_BASELINE_MISSING` 而不是静默不跑。
- **handoff 跨章**：按章差循环推进并拒绝倒退；`reopen` 清 `cjk_words`；location `detail` 落盘。
- **briefs 死锁**：`state/briefs.yaml` 损坏后 `status` 指向 `novel_amend`，doctor 报 `briefs-unreadable`。
- **amend_issues 证据化**：blocker 改 `fixed` 必须带正文原句。
- **restore 护栏**：`next_seq` 不得低于已分配 id 的最大序号；`locks.locations` 悬挂报错。
- **锁回收**：`rename` 回退路径不再删别人新建的锁；`EPERM/EACCES` 三次有界退避；`staleMs` 90s→8s。
- **事务终态**：`committed` 落盘后不再回滚；新增 `rolled_back` 终态，`reconcileJournal` 按 txid 取最后终态。
- **面板可见性**：切栏目回来不再显示「暂无数据」（304 无缓存载荷时重取）；设定页显示 `shown/total`；刷新失败保留项目列表与选择器。
- **批量任务书**：`stages:['P6','P8']` 逐段渲染，不再只输出第一阶段。
- **status 警告**：`PENDING_RECOVERABLE/ABORTABLE` 与 `state_errors` 在工具与命令两条通道都可见。
- **check 计数**：部分 scope 的 pass 计入 `partial_checks`，PG-11 能终止 content-only 空转。

### Removed

- **上下文预算裁剪整体删除。** 任务书不再按阶段字节上限删台账、裁列表。原设计（`CONTEXT_BUDGETS`、分层裁剪、`truncated`/`omitted`/`floor_kept`/`required_omitted`/`over_budget`/`style_omitted`）会让模型拿到一份「缺了它正在被评判的那些行」的任务书，而作者无法从 `omitted` 计数里还原缺了什么。现在 `context` 是完整 pack，`context_meta` 只保留 `{version, stage, used, complete: true, strategy}`，`used` 是返回文档自身的 UTF-8 字节数，不设上限。
- 随之删除 `STYLE_CONTEXT_BUDGETS` 与风格块裁剪（`fitStyleBlock`）；P2–P6 的风格块每次都是完整的。

### Changed（破坏性）

1. `novel_init` 新增**必填** `style`（8 个包 id 或 `none`）与 `confirm`（默认 `true`）。省略 `style` 会被拒绝并列出可选值。
2. `novel_status.dialogue` 的 `target` 从区间改为风格瞄准点（`number | null`），新增 `range` 承接原区间语义。
3. `amend_issues` 把 blocker 改为 `fixed` 时必须提供 `evidence`。
4. 全角缩进不再计词，历史章记录不回写；`doctor` 报 `WORD_COUNT_BASIS_CHANGED` info。
5. `context.context_meta` 不再是 `{budget, over_budget, protected, truncated, omitted, ...}`，改为 `{version, stage, used, complete, strategy}`；读取旧字段的调用方会拿到 `undefined`。
6. P6 的 `context.characters` 改为按名字排序（此前按存储顺序），以便同一台账的不同行序产生同一份任务书。

### Verified

- 全量 113 个测试文件 / 1382 项通过；`tests/0217-*.spec.ts` 七个文件覆盖 20 条 P1、风格编译、十条风格规则、七类 AI 腔、确认门控七种结果与端到端集成。
- 每条 P1 回归先在旧实现上跑红再转绿；确认门控的「拒绝」「中止」两条路径都断言目标目录**不存在**。
- 真实 DSH 宿主门（`pnpm check:host`）在临时 HOME + 真实端口上装包、挂载、面板鉴权、headless 模型调用、`style` 落盘、降级上报、卸载全通过。

### 收口 review（同版本内修复）

- **迁移窗口双 owner**：确认门（`styleMigration`）只看章节索引行，语义闸（`amendProblems`）却要求索引为空且无归档正文；索引丢行时会出现「问了用户、用户同意、写入被拒」。现在两处共用 `styleWindowOpen`，并同时计入「非当前章的正文章」。
- **禁句匹配器两份实现**：`rules/style.ts` 与 `domain/style.ts` 各写一遍同一正则，改一处就会让指标和规则对不上。现在只有 `domain/style.ts` 一份，编译器复用它。
- **C8 只按整串相等去重**：零容忍词只是 AI 腔短语的子串时两边都会报。改成包含判定。
- **面板文风状态是死数据**：`overview` section 里算出的 verdict 客户端从不请求（概览页读 bundle）。现在 verdict 进 `bookData.style_verdict` 并真的渲染。
- **空章节自称「贴合」**：没有正文时 verdict 为 `pass`，面板显示「本章贴合」。新增 `no-draft`，面板显示「尚无正文」；`novel_report.style.verdict` 与面板共用同一个 `styleOverview`。
- **宿主门用的是旧契约**：`check:host` 的 mock 模型不传必填的 `style`，项目建不出来；这条门禁此前被 `| tail` 吞掉退出码而未被发现。现在按当前契约调用并断言 `style` 落盘与 `skipped:no-provider` 降级上报。
- **契约文档缺口**：`docs/tools.md`、`docs/states.md` 完全没有 0.2.17 段，新增必填参数与三态字段无处可查。已补两节。
- **C3 在运行时没生效**：引擎解析风格包时没传零容忍表，于是 `仿佛`/`不禁`/`空气仿佛凝固`/`命运的齿轮` 既留在 `banned_patterns` 里、又由 `LEX_ZERO_TOLERANCE` 报一次，同一个词被两个 owner 计分。`validate:stylepacks` 折叠过、引擎没折叠，命令行与运行时对不上。现在引擎把自己的零容忍表传进去，`cold-suspense` 的禁句是 8 条（此前运行时是 12 条）。
- **风格包缓存键忽略零容忍表**：`stylePackMap` 用单一全局缓存，谁先调用谁决定全进程看到哪一版。改为按零容忍集合签名分桶，两种顺序都返回正确结果。
- **确认门把「用户打字」当成同意**：用户没点选项而是写了「风格换成怪谈」，`selected` 为空即被当作确认，项目会用他刚否掉的值建出来。现在任何自由文本都 fail-closed，并把原话回显给模型。
- **`stylePackIds()` 的文档与行为不符**：注释说「按 index 顺序」，实际返回编译期按 id 排序后的字母顺序。改为按 index 顺序，与 `/novel style list` 和 `novel_guide` 一致。
- **`src/stylepack.ts` 覆盖率 66%，逐文件门禁没覆盖它**：加载器的价值在拒绝行为，缺文件、坏 YAML、空清单、重复 id、非法包名、坏包体六条包装故障此前都没测。补 `tests/0217-stylepack.spec.ts` 十一条，并把 `src/stylepack.ts` 纳入逐文件门禁（95/95/95/95）。
- **面板契约缺 `style_targets` 声明**：服务端下发、客户端读取，但 `panel-contract.ts` 里没有这个字段，类型层看不见它。已补声明（含 `cool_point_every_chars`）。

### 第二轮收口 review（真浏览器）

前两轮的面板验证都停在「把 React 渲染成静态字符串」。这一轮装了真 Chromium、在临时 `DSH_HOME` 里打开真面板逐页签截图，才发现下面四处只在像素上暴露的问题，并补上一道只能靠像素验证的门禁。

- **千字指标显示原始浮点**：`情绪线索` 渲染成 `10.204 / 千字`，同一张卡的其他行是 `12.5%`、`0.0%`。改为统一一位小数（`rate()`），`抽象情绪`/`比喻标记` 同样受影响。
- **无卷的书显示「第一卷 · 第一幕 2/5」**：handoff 的默认脚手架会被当成作者设定投影到书脊，而同一屏的档案卡写着「卷 0 · 这本书还没有蓝图」。`volumeLabel` 现在只在书纲真的定义了卷时才显示位置。
- **章节页签徽标与它下面的表不一致**：徽标读 `stats.chapters`（已归档 1），表格写「共 2 章」。改为与表格同一投影。
- **文风卡只有 8 项，方案要求 9 项**：`burstiness_min` 是规则真的在判的指标，却不在卡上。补「句长变异 `cv / 下限`」并与其余指标一样在低于下限时标警告色。
- **新增 `pnpm check:visual` 门禁**：临时 profile 装包 → 真端口启动 → Chromium 打开面板 → 逐页签截图 → 断言书脊标题、九项指标与目标值、警告色、390px 无横向溢出、控制台无报错。缺 Playwright 时 `exit 2`，不静默跳过。

真实模型链路（临时目录，同一引擎）：

| 模型              | 正文             | 被引擎真实拒绝                          | 结果                                                                                      |
| ----------------- | ---------------- | --------------------------------------- | ----------------------------------------------------------------------------------------- |
| `agnes-2.5-flash` | 1,089 字 / 27 段 | P1×1、P4×4                              | 归档 1,034 词、评分 150、P6 `verdict=pass`（模型语义证据）、导出 3 文件、`doctor.ok=true` |
| `agnes-3.0-flash` | 1,056 字 / 32 段 | P4×1、P6×1，另有 4 个弯引号被驱动规范化 | 归档 989 词、评分 142、P4 与 P6 各有一次**模型输出被接受**、导出 3 文件                   |

两条链路都经过 `P1 → P8 → 归档 → 导出`。P4 评分表与 P6 语义证据由模型生成；模型写不成立（总分与 Σdelta 不闭合、引文非逐字原文、引文同句/重叠、引文段落号错位）时被 `PG-09`/`PG-10` 当场拒绝，未写入、未消耗轮次。

## 0.2.16

0.2.16 只修 `/novel scan` 的取目录链路：在项目工作区里执行却回答「请在项目工作区中执行」。仍是 28 工具、13 门控、15 维、5 语义项、6 导出；`SCHEMA_VERSION` 保持 1，`payload_version` 仍为 7。

### Fixed

- **服务快照改为按调用解析**：`apply()` 原先在加载期抓一次 `workingDirectory` 服务，宿主提供方此时仍处于 LOADING 时该快照永久为 `undefined`，之后每次取工作目录都失败。现在命令与工具都通过 `resolveWorkingDirectory()` 在每次调用时解析，提供方晚到也能找到。
- **失败原因不再被吞**：`withInvocation` 与工具守卫原先用空 `catch` 吞掉 `ensure()` 的异常，导致「服务拿不到」「agent 上下文缺失」「目录读不了」三种完全不同的故障都显示成同一句「请在项目工作区中执行」。现在原因随 `Invocation.cwdError` 传递给需要的命令，`/novel scan` 会原样回报。
- **`/novel scan` 不再无谓拒绝**：invocation 没有目录时回落到当前会话已绑定的项目根，并在首行注明「扫描根：<路径>（来源：会话绑定）」；只有既无目录也无绑定时才报错，且报出具体原因。

### Changed

- `PANEL_VERSION` 升到 0.2.16。

### Verified

- 新增 `tests/0216.spec.ts` 四条：插件加载后才注册 `workingDirectory` 服务时 `/novel scan --register` 仍成功；无目录时回落到会话绑定并标注来源；无服务且无绑定时报出「宿主没有提供 workingDirectory 服务」而非笼统文案；工具按调用解析目录（连续两次调用各触发一次 `ensure`）。
- 四条用例先在旧实现上跑红（4/4 失败），恢复修复后全绿。
- 全量 105 个测试文件 / 1206 项通过；覆盖率 94.19/89.05/97.28/94.19（逐文件门禁通过）。
- `typecheck`、`lint`、`build`、`check:pack`（27 文件）、`check:artifacts`、`check:install`、`check:host`（面板 401→200、headless `novel_init` 执行、移除层）、`check:crash`、`check:hygiene`（173 文件）、`test:isolated`（65 源文件）、`validate:rulepack`、`check:preset`（13 包）全部通过。

### Upgrade

- 无需迁移：命令输出只多一行扫描根与更具体的原因，契约字段不变。
- npm `latest` 已指向本版；安装用 `dsh plugin --profile web add dsh-novel-write-engine@latest`，离线场景用对应 Release 附件里的 tarball。

## 0.2.15

0.2.15 只做一件事：把面板「删行代替分页」这一个病根从所有栏目拔掉。仍是 28 工具、13 门控、15 维、5 语义项、6 导出；`SCHEMA_VERSION` 保持 1，`payload_version` 仍为 7，新字段可选。

### Fixed

- **`panelSectionBudget` 已删除**：这是病根本体——它按数组顺序 `pop` 行来迁就 64KB 上限，迁就完再把 `next_cursor` 置空。任何栏目只要单页超限，用户看到的就是「一条数据 + 没有下一页」。现在没有任何路径在分页之后删行。
- **分页自己撑住字节上限**：`panelSectionPage` 在发页之前就把超限的页缩短，并把游标改写到第一条没放下的行。页变小，但每一行都还有回去的路。`chapters`、`characters`、`foreshadows`、`timeline`、`relationships` 五个可翻页台账全部走同一处。
- **人物栏补上翻页**：`characters` 服务端一直支持游标，客户端却只渲染列表、从不发 `cursor`，超过一页的人物没有任何入口。现在人物栏和章节、线索共用同一个分页控件；改动栏目、搜索词或项目时游标清零。
- **设定栏不再静默丢行**：`worldbook` 的 14 组列表（含 `ledger` 与 `outline_cards`）改为按组预览，每组上限 50 行，并按字节预算收缩最大的那组；每次收缩都写进 `counts` 的 `total`/`shown`，面板显示「显示 X / 共 Y」，不再假装列表是完整的。
- **分页文案只有一个 owner**：`sectionPager` 统一「还有下一页 / 预览已截断 / 部分文本已截断 / 已显示全部」四种状态，章节栏原先内联的一份已合并。

### Changed

- `PANEL_VERSION` 升到 0.2.15。

### Verified

- 新增 `tests/0215.spec.ts` 三条：五个可翻页台账逐页走完且行数等于 `total`；单页超限时缩短页面并保留游标（旧实现此处 `next_cursor` 为 `null`）；`worldbook` 的 `counts` 与渲染行数一致。
- `tests/client.spec.ts` 两条：人物栏渲染翻页控件、点击「下一页」回传游标。
- 五条新用例均在旧实现上先跑红再转绿：回退 `src/engine/service.ts` 时 3/3 失败，回退 `src/client/panel.ts` 时 2/2 失败。
- 全量 104 个测试文件 / 1202 项通过；覆盖率 94.17/89.05/97.18/94.17（逐文件门禁通过）。
- 真实项目只读验收（临时副本，31 章 / 90 条伏笔）：`foreshadows` 两页走完 90/90，单页最大 49,361 字节；`counts` 报 `foreshadows 50/90`、`timeline 50/352`、`relationships 32/32`。

### Upgrade

- 无需迁移：面板契约只增字段，`counts` 为可选。刷新页面即可看到人物栏与设定栏的计数与翻页。

## 0.2.14

0.2.14 是账本语义、诊断可达与长跑收敛版本：把两份实测清单的 36 条收口到 19 个根因、12 个工作包，并连带修掉 12 个同根因缺陷。仍是 28 工具、13 门控、15 维、5 语义项、6 导出；`SCHEMA_VERSION` 保持 1，新字段可选，旧文档不迁移。

### Added

- **诊断契约**：`EngineError.details` 与 `BlockingItem.details`（field/expected/received/received_type/allowed/example/nearest/candidates）；工具输出追加 `details: {...}`。`state_delta` 的字段错误、未知键、`no_change` 非法字段都带结构化上下文；`patch.edits[i]` 失败给 `old_text` 片段、匹配数与最近 3 段。
- **格式门控可读化**：PG-04 仍是 1 条 blocking，但摘要按 `CODE ×N` 分组并给 3 个样本；`machine.violations` 仍逐条。
- **PG-01 可解释**：brief 收据保存各依赖块摘要；stale 时返回 `details.stale_reason/stale_stage/required_tool/changed`，不再只说「state changed」。journal 中止行带 `intended_revision`。
- **per-stage brief 依赖**：`BRIEF_DEPENDENCIES` 取代整本文档摘要；`rounds`、无关台账不再使 P4/P6/P8 失效；`novel_brief` 新增 `stages[]`，一次事务签发多阶段。
- **收据压缩**：归档把该章 superseded 收据移到 `history/briefs/chNNN.yaml`，热文件每章每阶段只留 current + 最近 2 条（合计 ≤3）；`novel_state {kind:"briefs", view:"current"|"all"}` 合并读取。
- **资源语义**：`current_state.resources` 是绝对值（set），`summary.resource_changes[].delta` 是增量（add）；同章同角色同资源双写拒绝（`ENGINE_RESOURCE_DOUBLE_COUNT`）；负余额错误统一回显「原值 / Δ / 结果」，`targets.allow_negative_balances` 可开启债务（`novel_amend` 可写），`novel_report.debt` 列出负数余额。
- **标量可写**：`CharacterDelta.unset` 清空顶层键；`null` 仍是值；doctor 新增 `scalar-state` info，列出日期/期限类字段（如 `deadline`）供作者 unset，不自行判断故事时间。
- **amend 局部修改**：`novel_amend {patch:[{op,path,value}]}`（JSON Pointer 子集），与 `content` 二选一；返回 `before/after/changes`；服务端行数/主键比对拒绝截断，`allow_delete:true` 才允许有意删除。
- **台账恢复**：`novel_restore.paths` 接受 `state/characters|world|locks|timeline|foreshadows|relationships|handoff.yaml`，恢复后校验 `next_seq` 不降。
- **P1 预算保底**：P1 只保护 worldbook 的 premise/setting/rules 与 book_plan 的 premise/logline/strict；`open_foreshadows ≥ min(8,N)`、`recent_summaries ≥ 2`、`active_cast` 全量；`context_meta` 新增 `floor_kept/required_omitted/over_budget_reason`。
- **advisory 生命周期**：同章同 code 聚合为一行，`instances[]` 保留每条实例 id；`novel_check` 返回 `advisory_instances`；台账级 finding 定位 `{ledger, entity}`；`acknowledge_until_chapter` 支持到期复核；面板与 `novel_check` 使用同一 ack 过滤（code + 实例 id）。
- **数字三态**：`facts_unused` 与 `NUMERIC_FACTS_UNUSED` advisory；算式校验量纲（`2 元 × 3 斤 = 7 个` 不再当 2×3）；`一米八五` 作为身高、不参与距离/速度；速度矛盾要求同句且有主语线索。
- **证据归一**：`matchEvidence` 统一 PG-08 evidence、PG-09 引文、delta anchor；引号/空白/跨行归一，失败给最近段；PG-09 中文引文下限降到 8 字。
- **对话/字数口径**：`check.machine.dialogue` 与 `novel_status.dialogue` 给出双口径、目标与 `verdict`（pass/line_out/char_out/both_out/skewed）；`novel_status.target_words` 明示「含标点 + 汉字下限」。
- **doctor baseline**：`novel_doctor {baseline:true}` 写 `state/doctor-baseline.yaml`，同 id+detail 不再 warning；`reset:true` 清空；未到目标章数的 coverage 只 info（归档章缺卡仍 warning）。
- **关系/伏笔质量**：report 的 `relationships` 增加 `classified/uncategorized/coverage`，`uncategorized` 不再当分类；strict 模式下新 plot 伏笔缺 `planned_resolve` 拒绝（`ENGINE_FORESHADOW_UNPLANNED`），非 strict 给 advisory。
- **评审修正**：`novel_review {amend_issues}` 就地改 location/problem/fix/severity/status，不消耗评审轮次；`total` 可省略，由引擎实算。
- **PG-06 卡优先**：章卡存在时，连续同类型只给 `PG-06_CARD_WINS` warning；无卡仍 block；P2 提交计划时预检并提示。
- **PG-07 透明**：分数不一致时 `details` 回显 `engine_total/raw_total/exclusions_applied`（逐条 rule/location/delta/dimension/reason）。
- **计数同源**：新增 `EffortProjection`；`report.effort`、`status.previous_chapter_effort`（journal 回填 + `basis`）、面板共用；`quality.attempts === effort.reviews`。
- **读模型安全**：`novel_state` 输出经 `jsonSafeValue`（去 undefined、断环、失败回退摘要）；损坏台账 raw 上限 64KB 并标 `raw_truncated`，并给出 `summary`（字节/行/`next_seq`/样本 id 与名称/是否缺尾换行），损坏时不再只剩一条错误。
- **台账恢复护栏**：`novel_restore` 恢复台账后校验跨台账引用（locks/timeline/relationships 指向的人物必须在 characters 中）与 handoff 卷号/章序；只拒绝本次恢复**新引入**的悬空引用，已坏的旧项目仍可逐文件修复。
- **章卡与紧凑行带汉字数**：`ChapterRecord.cjk_words` 与归档章卡的 `cjk_words`，紧凑 `chapters` 行给 `cjk_words`（0.2.14 之前归档的行是 `null`）。
- **pipeline 视图补齐 effort**：`novel_state {kind:"pipeline"}` 增加 `previous_chapter_effort` 与 `effort: {lifetime, basis}`，与 `novel_report` / `novel_status` 同源。

### Fixed

- 旧 check 的 advisory 在 restore 时不再回放成 blocking；`legacyIssues` 以「缺 scope / advisory 混在 violations」判旧格式，不再把干净的新 check 误标。
- `readDoc` 对缺失 `schema_version` 的旧文档统一补 1 再窄化，不再「先按 1 迁移、再以缺字段拒绝」。
- `novel_amend` 对新增/状态变更的 resolved 伏笔强制 `resolved_anchor`（无 anchor 的既有 resolved 行仍可迁移）。
- `RESOURCE_MISMATCH` 只在前一从句没有金额时借资源名；detail 改为中文并回显被判定的小句。
- `WATER_WORDS` 按最长词优先、不重复计数；密度以配置窗口为分母，短章不再虚高。
- `DUPLICATE_PARAGRAPH` 章号取真实前文章号；没有 8 字连续重合时不再伪造 overlap，也不升级为 blocker。
- `LOCKED_DETAIL_DRIFT` 报告最差段落而非最佳段落；自然改写用「关键词 ≥2 且顺序一致」放行；实体名本身不再被当作保留细节。
- `PERIOD_DENSITY` 只判 ≥80 字段落；`PLEASURE_DENSITY` 窗口取 `min(600, 文本长度)`；motif dormancy 允许 0。
- 提交成功后宿主监听器抛错不再把已提交的归档变成失败（`EVENT_LISTENER_FAILED` warning）。
- 归档预检优先暴露内容门控（PG-07 等），不再先要求刷新 P8 brief。
- brief 收据读模型重建时保留 `dependencies`：此前 PG-01 永远只能说 "state changed"、`changed` 为空；`stale_reason` 现按 `text → review → check → …` 的修复顺序取名，正文改动先报 `text`。
- `novel_amend {patch}` 的 `changes[]` 精确到操作路径（`items.1.title`），不再只报父键 `items`。
- `current_state`/`profile`/`growth` 类型错误带 `field/expected/received_type/example`，与 U4/M16 的验收一致。
- 0.2.0 旧 check（无 `scope`、advisory 混在 `violations`）读时归一：advisory 移到 `machine.advisories` 并标 `legacy_format`，`doctor` 逐章列出行号，restore 不再把 advisory 当 blocker。
- `LOCKED_DETAIL_DRIFT` 只把「有外貌/陈设线索」或「已重合一半以上」的段落当描写；单纯提及（「他推开旧办公室的门，里面没有人」）不再误报，真实改写的段落仍然报。
- `novel_amend {path:"novel.yaml", patch:[…]}` 现在可用：补丁只提交真正变化的键，不再因为文档里存在 `genre/platform/created_at` 就判定为"要改不可变字段"。
- `patch.edits[i]` 的「0 匹配」先于唯一性/occurrence 判定，提示带最近段落与相似度；`occurrence: 0` 在服务层即拒绝。
- `novel_review {amend_issues}` 写回的评审可被再次读取（`amendments` 进入 review schema）。
- doctor 的 `scalar-state` 按当前章把章号型期限分成「已过期 / 仍待办 / 无法判断」，有已过期时升为 warning；`doctor-baseline` 另报已不再复现的过期条目，`{baseline:true}` 重写基线时清除它们。

### Audit follow-up

按 `docs/0.2.14-plan.md` §9 逐条回放实现时，发现 8 处「写了但没生效」「验收点没有任何断言覆盖」或「同一概念两个数」，同版修完，不另开迭代（详见方案 §10）：

| 编号 | 缺口                                                                                    | 修法                                                                        | 回归                                                        |
| ---- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| A1   | PG-01 永远报 `stale_reason="state"`、`changed=[]`                                       | 收据重建保留 `dependencies`                                                 | `tests/0214-audit.spec.ts`「names the changed dependency…」 |
| A2   | 依赖变化按字母序取名，`check` 先于 `text`                                               | 固定优先级 `text → review → check → plan → …`                               | 同上                                                        |
| A3   | `amend {patch}` 的 `changes[]` 只报父键                                                 | 有 `patch` 时按操作路径生成                                                 | 「edits one field by path…」                                |
| A4   | `allow_negative_balances` 无法写入、report 无 `debt`                                    | amend 白名单 + schema 校验 + `report.debt`                                  | 「debt is opt-in and visible」                              |
| A5   | 评分不一致没有 `exclusions_applied`                                                     | `applyExclusions` 返回 `dropped_entries`，错误回显 `engine_total/raw_total` | 「review total is explained」                               |
| A6   | 0.2.0 旧 check（无 `scope`）实际读不出来                                                | `readDoc` 读时归一 + doctor 逐章列号                                        | 「legacy check documents」                                  |
| A7   | 真实 23 章仍有 2 条 `LOCKED_DETAIL_DRIFT` 结构性误报                                    | 有描写线索或重合 ≥50% 才算描写                                              | 真实项目脚本 + `rules-extra` 三分支                         |
| A8   | `report` 报 50 次评审，`status`/`pipeline` 报 48（`effortProjection` 少传评审历史计数） | 三处统一传 `attemptCounts`；归档快照同规则；`readableCurrent` 改惰性解析    | 「counts a history-only review copy…」                      |

第二轮四路独立证伪审计（探针 + 真实项目副本）又确认 13 处，已同版修完：无 `dependencies` 的旧收据不再被 replay（PG-01 能说清变了什么）；`state_delta` 的形状错误补齐 `details`，工具层不再丢弃 `error.details`；`cast[].knowledge` 的错误带 `received_type`，`knowledge` 放宽为数组由引擎校验元素；restore 旧 check 先做 legacy 归一（此前直接失败）；`acknowledge_until_chapter` 从前一章结转、跨章生效（此前完全不生效）；`一米八五` 能匹配 `身高=1.85 米`（此前报 unused）；`quality.sample_chapters` 输出参与均值的章号；归档压缩严格 ≤3 条并暴露失败；`readDoc` 先补 `schema_version` 再走 legacy check 分支；`getBrief` 的 `previous_chapter_effort` 传 projection；台账级 advisory 不再显示 `paragraph undefined`；`pipeline.briefs_source` 按实际来源标注；资源 set 通道回显真实旧值与结果。

### Audit follow-up II（§10.1 的 R1–R10）

第二轮遗留的 10 项已全部收口（编号与 §4 的根因 R1–R19 不是同一套，见方案 §10.1）：

| 编号 | 缺口                                                                   | 修法                                                                                                                                                              | 回归                                  |
| ---- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| R1   | `novel.yaml` 的 patch 模式必失败（整份文档过 `mergeProjectAmendment`） | patch 后只把真正变化的键（含 `targets` 子键）交给合并                                                                                                             | `tests/0214-followup.spec.ts` R1 三条 |
| R2   | restore 只守 `next_seq`，不守 handoff/跨台账一致性                     | `ledgerReferenceProblems`：新引入的 locks/timeline/relationships 悬空引用拒绝；handoff 卷号与章序校验                                                             | R2 两条                               |
| R3   | 损坏台账只回 `{error,message,raw}`                                     | `damagedLedgerSummary`：字节/行/`next_seq`/样本 id 与名称/缺尾换行                                                                                                | R3 + 单元用例                         |
| R4   | PG-09 段号漂移不回传该段首 20 字                                       | 失败信息与 `hint` 带该段前 20 字                                                                                                                                  | R4                                    |
| R5   | PG-04 的 samples 不含命中字符与规则名，且是全局前 3                    | 格式违规 detail 带命中字符与前后文；样本按 code 各取一条并标 `code`/`count`                                                                                       | R5 三条 + 首尾边界                    |
| R6   | 「0 匹配」提示不可达；nearest 丢 similarity                            | 0 匹配先判（含最近段与相似度），再判唯一性与 occurrence                                                                                                           | R6                                    |
| R7   | `chapters` 紧凑行与章卡行无汉字数                                      | `ChapterRecord.cjk_words` 归档写入；紧凑行给值（旧行 `null`）；归档章卡带 `cjk_words`                                                                             | R7                                    |
| R8   | doctor 不区分期限「已过期/仍待办」                                     | 章号型标量按当前章三档；有已过期升 warning；baseline 另报「已过期条目」                                                                                           | R8 三条                               |
| R9   | `novel_pipeline` 不返回 effort                                         | 增加 `previous_chapter_effort` 与 `effort: {lifetime, basis}`                                                                                                     | R9                                    |
| R10  | 六处假绿断言 + PG-06 预检/面板实例确认/三入口证据归一缺用例            | 全部改成可失败断言（压缩前后集合相等、review 必有 issue、覆盖率 0.5、受保护 plan 造超预算、两章同类型后第三章计划告警、面板豁免前后差分、同一引文过 PG-08/PG-09） | R10 四条                              |

同时修掉一个被 R10 暴露的真缺陷：`novel_review {amend_issues}` 写出的评审文档带 `amendments`，而 review schema 未声明，导致**引擎读不回自己刚改过的评审**（`REVIEW_UNREADABLE`）；已在 `store/schema.ts` 声明该字段。

### Compatibility

- 破坏性行为变化（升级前请逐条核对，全部是「以前静默接受、现在拒绝或降级」）：
  1. 资源双写（`current_state.resources` 与 `summary.resource_changes` 同章同资源）从静默累加改为拒绝 `ENGINE_RESOURCE_DOUBLE_COUNT`；
  2. 有章卡且卡上 `scene_type` 与提交一致时，PG-06 从 block 改为 `PG-06_CARD_WINS` warning；卡上是别的类型时仍然 block；
  3. 新实体锚点下限从 2 字收紧到 8 字（输入侧；旧 world 文档里的既有短锚点仍可读）；
  4. `state_delta` 的未知键从静默忽略改为拒绝并列出 `allowed`；
  5. `no_change` 条目再带 `current_state`/`profile`/`growth`/`unset` 从静默忽略改为拒绝；
  6. 台账 `novel_amend` 删行现在一律要求 `allow_delete:true`（以前只有超过 200 行才判）；
  7. `DUPLICATE_PARAGRAPH` 在没有 8 字连续重合时从 blocker 降为 advisory（误报治理，不是放松门控）；
  8. `novel_restore` 恢复台账时 `next_seq` 不允许回退，并拒绝本次恢复新引入的悬空引用；含 ID 分配的事务前像因此不可 restore（`character/lock` 这类不自增 ID 的台账不受影响）。
- `novel_amend {content}` 仍是完整文档路径；新增 `patch` 与 `allow_delete` 为可选。
- `SCHEMA_VERSION` 仍为 1；旧 `briefs.yaml`、旧 check、旧 timeline 下标、旧关系/伏笔均可读。
- `PANEL_VERSION` 升到 0.2.14。

### Tests

- 新增 `tests/0214.spec.ts`：资源双通道/负余额/`unset`、未知键 details、strict 伏笔、引文归一与真段号、advisory 聚合与实例、台账定位、预算保底、P8 依赖、收据压缩、amend patch/截断守卫/台账恢复、评审修正、doctor baseline、PG-06 卡优先、effort 同源、facts_unused、对话 verdict。
- 全量测试与覆盖率门禁见发布说明。

### Build

- **`prepack` 硬闸**：`npm pack` / `npm publish` 前由 `scripts/check-build-fresh.mjs` 校验 `lib/` 不旧于任何源码或构建配置（`src/**/*.ts`、`tsdown*.config.ts`、`tsconfig*.json`），陈旧则 `exit 1` 并报出「哪个源文件比哪个产物新」。此前 `check:pack` 只能证明「文件在、没泄漏」，分辨不出 `lib/` 是新是旧，打 tag 前忘记 build 会把旧产物发出去。校验成功时不输出任何内容，避免污染 `check:pack` 解析的 `npm pack --json`。

### Audit follow-up III（实施后逐项 review）

四路只读审计各自写探针证伪，又确认 21 处，全部在本版修完：

- **门禁自身的漏洞**：`pnpm typecheck` 在上一轮收尾时是**红的**（两处内联 `ReviewDocument` 缺 `schema_version`），而 `vitest` 不做类型检查，所以「1181 项全绿」把它盖住了；已补字段并把 typecheck 纳入收尾必跑项。
- **两条假绿断言**：收据压缩用例只种了比 current 更旧的行，旧实现「current + 最近 3」同样得到 3 条；PG-08 的断言跑在 `submitReview` 上，而该操作从不执行 PG-08，断言恒真。前者改成「被提升的旧 current + 3 条更新行」并断言恰好 3 条，后者改到 `submitRevision` 上并加「捏造引文必红」的对照。
- **可伪造的审计证据**：归档章卡与 outline 卡都没有 `cjk_words`（`narrow` 还会把该字段丢掉），而它正是核对 PG-03 汉字下限的数字；现在归档写入、读回保留，且 `novel_amend` 改它与 `word_count` 一样被拒绝。
- **诊断仍然是散的**：`state_delta` 约 30 处 `fail()` 不带 `details`，实测 5/5 错误只有散文；`fail()` 现在兜底派生 `field`/`expected` 并标 `derived: true`。
- **契约不可发现**：`novel_restore` 的工具 description 与 README/`docs/tools.md` 仍只写「章节/大纲/损坏 pipeline」，7 台账能力只有实现知道；`novel_review {amend_issues}` 在工具面还要先传一个空的 15 维数组。
- **读模型说谎**：纯 legacy 项目的 `briefs_source` 点了不存在的文件；`report.effort.review_basis` 恒报 `committed_review_submissions`；`over_budget_reason` 把「floor 自己撑爆预算」报成 `protected_block`；聚合 advisory 被确认一条后，定位仍指向已确认的那条。
- **误判与漏判**：`身高1米85` 不匹配（小数尾只认汉字数字，报成 facts 未使用）；PG-06 对任意章卡让路（卡上写着别的场景类型也静默放行）；损坏的 `locks.yaml` 摘要报 0 行（7 个台账里唯一的 map 形状）。
- **失败面**：压缩的 fail-open 只覆盖读，`history` 是普通文件时整个归档中止；PG-04 的文档级规则缺上下文并显示「第 0 段」；省略 `total` 时排除项只报条数。
- **补齐 B4、B5、B6、B10、B13–B20 的可失败回归**：新增 `tests/0214-audit-iii.spec.ts` 十一条（B5、B6、B10、B13–B20），并在既有 restore 用例上补 `hint` 断言（B4）。十二条都先按旧实现逐处回退验证变红，恢复后全绿，不再有「代码改了但没人能证明它会退回去」的项。补齐过程中 B17 暴露出上一轮**没修干净**：`(第 0 段)` 后缀去掉了，PG-04 的 `@第0段` 标签仍在，`TITLE_FORMAT` 依旧指向一个不存在的段；本轮改为段号 >0 才渲染。B6 的 `paths` 描述同期从 `state/characters|world|…|handoff.yaml` 的简写改为逐条列出七个完整路径，模型不必再猜扩展名。
- 文档同步 11 处：`total` 可省略、`acknowledge` 收实例 id、损坏体字段分档、服务操作 34（含 2 个工具子操作）、压缩「current + 最近 2」、破坏性变更 8 条、P4/P6 段落口径、重放语义、`cjk_words` 措辞等。

证据：`docs/0.2.14-plan.md` §10.2；回归分布在 `tests/0214*.spec.ts`（B5、B6、B10、B13–B20 在 `tests/0214-audit-iii.spec.ts`，B4 的 `hint` 断言在 `tests/0214-followup.spec.ts`；十二条均先经旧实现回退验证变红）。本轮收尾实测：103 个测试文件 / 1193 项测试、覆盖率 93.99/89.08/96.89/93.99（逐文件门禁通过）、`tsc`（host+client）、`eslint`、`prettier`、`build`、`check:pack`（27 files）、`check:artifacts`、`check:hygiene`（171 files）、`check:real-project`（23 章，源目录 md5 不变）全部通过。

## 0.2.13

0.2.13 是台账可信度与自评校准版本。仍是 28 工具、13 门控、15 维、5 语义项、6 导出；`SCHEMA_VERSION` 保持 1，所有新字段可选，旧文档不迁移。

### Added

- **计量**：`WordMetrics` 新增 `dialogue_chars`、`dialogue_char_ratio`、`punctuation_breakdown`；`targets.min_cjk_chars` 与 `dialogue_ratio_metric` 进入 `novel_init`/`novel_amend`，PG-03 同时判总字数与汉字下限，`DIALOGUE_RATIO` 支持行/字符/两者口径。
- **数字**：`check.machine.numeric` 汇总 `facts_declared/facts_checked/equations_checked/findings`；算式扩展到 `+ - × ÷`，strict 模式 facts 为空时出 `NUMERIC_FACTS_EMPTY` advisory。
- **锁定**：新增 `resolveLockBaseline`，世界书地点描述优先，人物只认显式 `appearance`（`description` 里的传记不再被误当外貌基准），`locks` 只在没有世界书条目时提供 1–3 条短锚点；无基线的实体不报漂移，doctor 给 `LOCK_BASELINE_MISSING` 提示。
- **关系**：`type_code` 枚举与 `RELATIONSHIP_TYPE_CODES`；新建关系必须给 `type_code`，旧关系不猜；`RELATION_UNKNOWN` 只保留归档合并后的唯一 owner，P6 不再先报。
- **伏笔**：`planned_resolve`、`resolved_anchor`、`kind`（`plot|motif`）、`advance_log[].anchor`；新 resolve 必须有正文证据；新增 `FORESHADOW_OVERDUE`/`FORESHADOW_DUPLICATE_TITLE` advisory；report 增加 planned/unplanned/overdue/resolved_without_evidence/duplicate_titles/motifs。
- **时间线**：稳定 `event_key`（`E{chapter}-{index+1}-{hash}`），P8 支持下标或 event_key；旧条目读取时计算，不重写。
- **brief**：收据增加 `id/current/superseded_at/superseded_by`；同章同阶段同 digest replay 不写盘，旧 digest 可重新提升为 current；`novel_state {kind:"briefs", current_only:true}`。
- **告警**：`Violation.id`，`acknowledge` 接受 code 或实例 id，`acknowledge_reasons` 强制理由，`CheckDocument.machine.acknowledged_findings`（兼容读旧顶层位置）；`DUPLICATE_PARAGRAPH` 给出章/段与 40 字重合片段。
- **分页**：`novel_state` 新增 `limit/cursor/status/include_history/current_only`，返回统一 `page`；cursor 绑定 section+filters；foreshadows 默认 50 条且只给 `advance_count`；`novel_amend` 拒绝把截断/过滤页当完整文档。
- **自评**：P3/P4 写死 1–5 与 low/mid/high 锚点；`BookReport.pacing.calibration` 与 doctor `QUALITY_SELF_SCORE_FLAT`；题材 profile 支持 `pleasure_keywords`、`motif_min_dormancy`、`foreshadow_dormant_after`，并校验类型/正整数。
- **返工**：`StatusReport.previous_chapter_effort` 与 P1 brief 字段，归档后仍能看到上一章 review/revise/check/rollbacks。

### Fixed

- advisory id 改为 `sha256(detail).slice(0,12)`，不再用 48 位 SimHash 截断；同码不同详情不再并成一条。
- 旧 timeline 的 `event_key` 以章节记录的 `summary.events` 为准，不再用被覆盖的 `description`；真实 209 条只读校验 0 个 key 不一致。
- 角色 worldbook 行存在但无 `appearance` 时不再回退首现段落，避免第 21 章 3 条锁定误报；`locks` 只在 worldbook 无该实体时提供短锚点。
- legacy brief 收据只追加/晋升受影响行，不再在第一次新 digest 时物化全部旧行；旧行保持原顺序与字段。loader 与 `novel_state` 共用 current 派生：提升较旧的无 current 行后，PG-01 与 current 视图不会再分别相信不同 digest。
- `planned_resolve`/`kind` 在 advance/resolve delta 上真正落账；P3 PG-05 先拒绝非法 planned_resolve/kind/anchor；`advance_log` 的 advance/update anchor 与 resolve 一样必须逐字出现在正文，条目校验 chapter/note/new_info/anchor。
- 普通动作段不再因为只提到实体名就被判 `LOCKED_DETAIL_DRIFT`；只有带外貌/布局/改写线索的低覆盖段才进入漂移比较，world anchors 单独存在的实体也纳入检查。
- 旧 timeline 的稀疏行从 `summary.events` 下标派生事件键；显式 `event_key` 按章+数字事件序排序，不再按字符串把 10 排在 2 前。
- integrity-only check 的 `numeric` 汇总不再保留未执行的 content 计数；foreshadows 的 advance/update anchor 也做逐字正文校验；`novel_amend` 带 anchor 的新增/变更 resolved 行同样按章正文校验，无 anchor 的旧行保留迁移入口。
- 超过单页上限的 world/characters/locks 台账去掉 `page` 后仍不能静默删行；错误提示明确要求合并所有 cursor 页。

### Compatibility

- `english_punct`、`types`、`acknowledged`、timeline 数字下标、旧 `briefs.yaml` 都保留；旧记录不自动改写。
- `SCHEMA_VERSION` 仍为 1；`REMOTE_VERSION` 仍为 6；`PANEL_VERSION` 升到 0.2.13。
- 安装与产物校验见 GitHub Release 的 tarball 与 `SHA256SUMS.txt`；npm 版本为 `dsh-novel-write-engine@0.2.13`。

### Tests

- 98 个测试文件 / 1071 项全绿；覆盖率 94.01 / 89.02 / 96.88 / 94.01，逐文件与 `src/rules` 分支门禁通过。
- 新增 0.2.13 回归覆盖：纯 SHA-256 向量、分页/过滤页写回拒绝、旧 timeline 键规范化与稀疏派生、数字序排序、同码 advisory 实例 id、确认实例不替同码其他实例背书、收据 current 与 PG-01 一致性、旧行不物化、legacy 页脚、archive motif/题材阈值、PG-05 非法 planned_resolve、关系 type_code 与 resolved_anchor 迁移守卫、advance/update anchor 逐字校验、普通叙事不误报锁定漂移、world anchors 单独基线。

## 0.2.12

0.2.12 是工作台滚动与角色标签修复版本，不新增或改变阶段、工具、操作、门控、语义项、导出、schema 或配置键。

### Fixed

- **页面滚动**：撤销 0.2.11 的固定顶栏与 `nwe-workbench` 内滚动，恢复宿主固定高度裁切盒内的整页滚动；顶栏、下一步卡和栏目导航随内容移动，页面根滚动条隐藏，滚轮、触控和键盘仍可滚到底。
- **局部滚动**：人物、时间线、线索、设定、全书资料、章节表与卷列表改为有界局部滚动；列表滚到边界后，滚轮继续滚动页面，不再形成滚轮陷阱。
- **展开卡片**：设定与线索分组中任意卡片展开时，整个分组跨两栏、卡片通栏显示；不再被锁在左半栏或右半栏。
- **全书资料标题**：删除 `summary::before` 的 `+`/`−` 伪元素，避免展开时多出第四个子项把标题和副标题挤进 14px 箭头列、贴到最右侧；标题行在打开和关闭状态都保持三列。
- **角色标签**：补齐 `antagonist` 的中文映射「反派」，人物卡不再裸出英文规范值；未知角色仍按原值兜底。

### Tests

- 95 个测试文件 / 1011 项测试全绿；覆盖率 94.00 / 89.20 / 96.86 / 94.00，逐文件门禁通过；client 函数覆盖 85.34%，client bundle 239.97 KB（react-dom 外置）。
- 新增根滚动、宿主裁切盒、局部列表滚动、展开卡片跨整行、全书资料标题三列与 `antagonist` 中文标签回归；`typecheck`、`lint`、`build`、`check:pack`（27 files）、`check:artifacts`、`check:install` 通过。

## 0.2.11

0.2.11 是工作台内容层与命令教程版本，不新增或改变阶段、工具、操作、门控、语义项、导出、schema 或配置键。

### Changed

- **工作台内容层**：七栏内容区固定在面板高度内独立滚动；顶栏、下一步卡与栏目导航不随长内容移动。所有折叠详情、资料卡、章节/质量详情与章节表改为有界滚动，章节表固定表头；长内容不再把整页无限向下拉长。
- **命令教程**：面板「? 教程」新增「全部命令」，覆盖 5 个入口、`/novel` 的 25 种带名写法、6 种导出、25 个 admin 操作与 5 组常用组合；标注 `--prune --yes`、`--register`、`admin` JSON 对象等边界。命令参考数据集中在 `src/command-reference.ts`，教程与 `/novel admin` 帮助共用。
- **版本**：`PANEL_VERSION` 从 0.2.10 升到 0.2.11，面板协议 `payload_version` 保持 7。

### Tests

- 95 个测试文件 / 1009 项测试全绿；覆盖率 93.99 / 89.21 / 96.86 / 93.99，逐文件门禁通过；client 函数覆盖 85.34%，client bundle 238.90 KB（react-dom 外置）。
- 新增命令参考测试，逐项校验 5 个入口、25 种带名写法与 25 个 admin 操作无重复，并与实际 admin 操作表一一对应；client 教程测试逐项断言所有命令与操作名已渲染。
- `typecheck`、`lint`、`build`、`check:pack`（27 files）、`check:artifacts` 通过。

## 0.2.10

0.2.10 是工作台呈现层版本，不新增或改变阶段、工具、操作、门控、语义项、导出、schema 或配置键。

### Changed

- **工作台布局**：七栏内容区改为全宽，顶栏、下一步卡与栏目导航重新编排；概览统计与图表置顶，全书资料收进可展开区域；人物、线索、设定、质量、健康改为带图标的卡片墙，线索与设定按组两栏排列；章节在桌面保留可筛选/排序/翻页台账，窄屏切换为双行章节卡。
- **概览图表**：新增最近 10 章评分趋势折线与最近 8 章字数柱状图，带 0/75/150 网格、点标题、峰值、章号、空态与 `role="img"` 可访问标签；窄屏自动改为上下堆叠。
- **响应式与视觉**：统一墨色/陶土强调色、细边框与卡片间距；桌面内容全宽，窄屏改为单列；浅色与深色主题分别检查。
- **版本**：`PANEL_VERSION` 从 0.2.9 升到 0.2.10，面板教程文案同步；面板协议 `payload_version` 保持 7。

### Tests

- 94 个测试文件 / 1003 项测试全绿；覆盖率 93.76 / 89.17 / 96.75 / 93.76，逐文件门禁通过；client 函数覆盖 86.04%，client bundle 209.95 KB（react-dom 外置）。
- 新增/更新的客户端测试覆盖卡片墙、概览图表空态/单点/多章、章节窄屏卡片、tab 全宽布局与图表可访问文本。

## 0.2.9

0.2.9 是可信工作台与工具契约版本，不新增阶段、工具、操作、门控、语义项或导出种类。

- **归档卡证据链**：归档时把受保护章卡字段（title/scene_type/target_words/cast/goal/conflict/hook/notes/archived_at）写入 `ChapterRecord.archive_card` 及 digest；`novel_amend` 优先用该证据，outline 不可读且无前像时 fail closed，不再从 candidate 伪造旧卡。`chapters.yaml` 不可读时同样拒绝新建/改写归档卡。
- **工具契约**：把 26 个自由 JSON 入参收敛为类型化 schema，只剩 `state_delta` 值、`new_element_anchors` 等真正动态映射；`summary`/review/check/archive/handoff/worldbook 定形；删除“JSON 字符串也可以”的模型提示；加入 2,000 字引号/换行压力用例和 32KB 参数预算。
- **面板 v7**：新增 overview/chapters/characters/foreshadows/timeline/relationships/worldbook/quality/health section，带 `{total,returned,truncated,next_cursor}` 与 ETag/304；bundle 与 section 都支持 304，bundle 连续 304 按 30s/60s 退避；`chapter_detail`/`quality_detail` 详情不套 400 字自由文本上限；section 缓存键纳入 journal identity；`listHistory` 默认不读正文，面板基础 section 不读归档 review；所有 section 有 64KB 字节上限。人物/线索/设定/质量/健康改为语义卡片，章节改为可筛选/排序/翻页、可懒加载详情的表格，不再裸出 section JSON。
- **面板可信度**：修复未定义 CSS 变量导致的空维度条/焦点环、教程复制不可键盘操作、轮询失败仍称自动同步、项目选择无法回到跟随当前项目；新增顶部七栏、跟随当前项目、同步失败提示、浅/深色 token、12px 最小字号、模态背景 inert、图表可访问数值、本地时间、草稿未评审不显示 0/150、章节计数分离、长 hash 换行。
- **读模型**：health.present 改为“文件存在且无 error”；无目标书 `progress.percent=null`、coverage 回退 card coverage；quality 维度带 max；`listHistory` 默认不读正文；`stats` 在 chapters 不可读时返回 `state_errors/partial`；配置根缺失显示 missing；`summary.quality.averageScore` 明确为全书均分并新增 `last_ten_average`。
- **规则包**：修复角色短名子串 (`甲`/`甲某`)、数值单位 `一米八`、资源符号/角色绑定/证据词；LOCKED_DETAIL_DRIFT 检查每个有描述段落、取最高覆盖，仅当全部低于阈值才报告并引用最佳段落；新增可选 `genres.*.profile`（period_density/water_words/pleasure_density，仅 advisory），doctor 显示规则包版本与 profile 数；compiler 默认 period_density 与规则包同步为 10。
- **大纲**：卷 upsert 支持稳定 id 改名，拒绝重复 id/title/区间；Markdown 导入不再把声明 1–3 章的卷悄悄扩到 9 章。
- **文档**：README、DESIGN、docs/tools、docs/states、docs/rulepack 与 0.2.9 验收记录同步；DSH 侧 malformed tool JSON 诊断包含工具名/参数片段，并把 `MALFORMED_RESPONSE` 纳入有限重试。
- **验证**：真实模型 P3 20 章跑通到 archive（P1/P2/P4/P6 为确定性夹具）；第二轮以 `agnes-2.5-flash` 复跑都市/玄幻/西方奇幻三题材各 1 章完整 P1→archive；静态 Chromium 390/768/1440 浅/深色视觉检查；真实宿主临时 profile 空态 1440/390 截图；未做有项目态真实宿主、触屏真机与屏幕阅读器验收。
- 测试：94 个文件 / 1000 项通过；覆盖率 93.47 / 89.01 / 96.82 / 93.47，client 函数 85.59%，逐文件门禁通过；client 158.50 KB（react-dom 外置）。

# Changelog

## 0.2.8

0.2.8 是边界与可信性版本，不改工具、阶段、门控、schema、导出或配置键。

### Fixed

- **章节边界读模型**：归档第 N 章后 `pipeline.chapter` 指向 N+1、`stage` 仍为 `done`，旧读面把它拼成“当前第 N+1 章，阶段 done”。新增 `ChapterProgress` 单一投影，`/novel status`、`/novel resume`、`novel_status`、`novel_pipeline`、`novel_guide`、`novel_doctor`、面板摘要与复制续写指令统一显示“第 N 章已归档；下一章第 N+1 章从 P1 开始”。全书达到目标后 `finished=true`，引擎续写文本返回 `null`；`/novel resume` 改为显示“全书已完成”，不再把它当成故障态。
- **备份路径安全**：`backups/` 改用 `FsStore.ensureDir` + `safePath` 创建和解析，符号链接目录返回 `ENGINE_PATH_ESCAPE`，项目外零写入；备份 staging 写入前重复检查项目根，避免删除根后被 `mkdir` 重建；备份列表/retention 跳过 `backups/` 下的符号链接子项，不再因一个用户文件整体失败。
- **叙述者别名**：新增 `src/domain/narrator.ts`，PG-05、`state_delta` 的存在性与 locks 取证共用 `isNarratorAlias`；`narrator: "林砚（第一人称）"` 不再因为正文只写“我”而卡在 PG-05 或归档；只接受第一人称“我”，排除第三人称与无关括号引号，locks 优先非对白段落。
- **面板健康缓存**：`panelCacheKey` 纳入 journal 行数、末尾行与 `journalBlocking` 摘要，外部 ledger 改动或 journal 追加后不再返回旧 `health.ok`/旧 activity。
- **归档卡字段**：归档卡的 `goal/conflict/hook/notes` 与 `title/scene_type/target_words/cast` 一样不可改写；省略字段仍保留原值。`novel_amend` 在 `chapters.yaml` 不可读时也以旧大纲卡为证据，不能借损坏窗口改写。
- **created growth**：`state_delta` 的 `created` 角色不再丢弃已声明的 `growth`，按当前章写入 ledger。

### Changed

- `stats()` 与 `/novel stats` 的 `totalWords` 统一为“归档 + 活动草稿”，并新增 `archivedWords`/`draftWords` 拆分；面板同步新增 `archivedWords`/`draftWords`，头部总字数与命令口径一致。
- 面板九阶段名称改为与 README/DESIGN 一致：P7 状态同步、P8 终审、P9 归档；教程注明首次章卡提交默认 strict、纯文本 `novel_word_count`/`novel_diff` 不绑定会话。

### Tests

- 91 个测试文件 / 923 项测试全绿；覆盖率 93.55 / 89.23 / 98.14 / 93.55，逐文件门禁通过。新增归档边界、完结续写与命令文案、P8 brief 回归、面板缓存、字数拆分、备份符号链接、第一人称归档、created growth、归档字段保护、损坏 chapters 下的 amend 保护、空 legacy 卡重交、locks 对白取证、提交叙述者优先级回归。

### Migration

- `progress`、`archivedWords`、`draftWords` 均为 additive 字段；`REMOTE_VERSION` 保持 6，旧标签页刷新即可。
- 无 schema、工具、阶段、门控、导出或配置键变更；项目文件不需要迁移。

## 0.2.7

0.2.7 是通用性与发布边界版本，不改工具、阶段、门控、schema 或规则阈值。

### Changed

- **产品面去具体项目化**：`novel_brief P8` 的示例、`state_delta` 错误提示、规则注释和 `CHANGELOG` 中的历史验收段落不再引用具体书稿的人物、地点、货币或道具，统一使用 `角色甲`、`地点甲`、`资源名`、`代币` 一类中性占位。
- **测试夹具中立化**：单元与集成测试改用合成人物、地点、资源，不再依赖某一本书的专有名词；资源正负号、实体锚点、PG-05、锁细节、数字事实等判定语义保持不变。
- **文档收口**：当前分支只保留 `docs/tools.md`、`docs/states.md`、`docs/rulepack.md` 三份维护文档与 `CHANGELOG`/`DESIGN`/`PLAN`；历史版本方案与验收稿留在对应发布 tag，不再复制进 `main`。

### Added

- **三题材归档矩阵**：新增 `tests/generality.spec.ts`，用玄幻修仙、都市现代、西方奇幻三组互不相关的原创文本各跑一遍 `init → P1 → P2 → P3 → P4 → P6 → P8 → archive`，并断言题材持久化与章节推进。
- **发布面隐私守卫**：`tests/privacy.spec.ts` 扫描 `src / briefs / skills / presets / rulepacks / docs` 与根文档，阻止真实项目名、人物名和宿主绝对路径进入随包内容；同时断言扫描目标存在，避免目录缺失时空跑通过。

### Tests

- 91 个测试文件 / 910 项测试全绿；覆盖率 93.51 / 89.13 / 98.12 / 93.51，逐文件门禁通过。
- typecheck、lint、build、validate:rulepack、check:pack（26 files）、check:artifacts、check:install（26 packages）、check:preset（13 packages）、check:host、check:crash、check:hygiene（156 files）、test:isolated（62 源文件）全过。

### Migration

- 无 schema、工具、阶段、门控、导出或配置键变更；升级后不需要迁移项目文件。
- 面板教程版本更新到 0.2.7，旧标签页刷新即可。
- 历史版本的内部方案与验收稿不再随 `main` 分发；需要溯源时使用对应发布 tag 或 Release 快照。

## 0.2.6

### Added

- **语义证据配对**：`novel_check` 失败项新增 `conflicts`（`duplicate`/`same_sentence`/`interval_overlap`，带 `other_id`、重叠原文/字数/比例、段落、句子），submission 错误的 message 汇总最多五条配对；aborted journal 写紧凑 blocking，失败后仍可审计。句边界统一由 `domain/text.ts` 的 `splitSentenceSpans` 提供，支持 `…` 与英文句点。
- **world 实体锚点**：`summary.new_element_anchors` 支持 `name + anchors`；PG-05 与新世界实体归档共用 `entity-anchors.ts`，新 ledger 持久化 `anchors`，旧数据无 anchors 继续按 name 回退。
- **panel v6**：`summary.bookData` 增加身份/蓝图、当前章卡与 metrics、世界/人物/关系/伏笔/时间线、15 维质量、节奏、逐章 effort、outline drift、state_errors/pending/damaged 区分；`quality` 明确区分全书 `average` 与 `last_ten_average`。
- **pipeline 恢复**：`novel_restore { paths: ["state/pipeline.yaml"], txid }` 可从有效备份恢复损坏 pipeline；status/doctor 报 `PIPELINE_UNREADABLE`，普通写操作在恢复前 fail-closed。
- **回归**：summary-only 的 PG-01 旁路只对紧接的 P6 check 生效；outline restore 复用归档卷守卫；PG-05 对 null world row 不再崩溃；PG-09 重复句匹配所有段落。

### Fixed

- `resources:null` 不再被当成空对象；summary-only 不再静默吞掉 `issues`/`proof`；rulepack 递归 unknown-key 覆盖 `reader_intrusion`/`god_view`、`genres.*`、`water_words.scene_thresholds`。
- 面板 `pending` 不再丢失，活跃章详情改读 `pipeline.draft.summary`，`revisionLabel` 用本章 revise 轮次，samples/attempts 不再倒挂，章节行补齐 dialogue ratio 与 archived_at，教程版本升至 0.2.6。
- 测试与 docs 移除真实项目正文，新增覆盖 docs 的隐私扫描；工具数固定 28 并断言全集；R7 识别 `skipIf`；panel v6 从真实 engine 快照集成验证。

### Migration

- check/world/summary 新字段均为 additive；旧文档可读，不自动迁移 anchors。
- 面板 v6 与 v5 不混用；旧标签页显示刷新。
- 工具 28、操作 32、语义项 5、门控 13、导出 6 均不变。

## 0.2.5

### Fixed

- **语义证据跨句/跨段**：`novel_check` 的引文不再要求落在同一句；支持句末收尾引号、跨段证据，逐条返回 `pass|fail|missing|invalid|not_found|too_short|duplicate|overlap|same_sentence`，并在失败时给出 `nearest`/`conflict_with`。同一段被两条证据复用、或同一句不同子串仍按 `overlap`/`same_sentence` 拒绝；真实 r0076 的四段双句引文全部通过，r0075 的编造 POV 引文只报 `not_found`。
- **check submission/content 分流**：形状、缺项、引文不存在等提交错误改为 `ENGINE_CHECK_SUBMISSION_INVALID`，不写 check、不增加 blocking、不消耗 `rounds.check`；只有正文/机器门真正的 content failure 才写 check 并 `counted:true`。工具错误行会回传逐条 `items`。
- **world delta 双真源仲裁**：`summary.new_elements` 只作为意图声明；`state/world.yaml` 的存在性为真源。已有实体写 `created` 归一化为 `updated`，新实体写 `updated`/`no_change` 在 kind/正文可判定时归一化为 `created`；kind/detail 冲突仍拒绝。`archiveChapter` 返回 `delta_warnings` 与 `normalized_world`，warning 不再静默。
- **pending 只读诊断**：`inspectPending` 分类 `none|complete|untouched|partial`；status/doctor/audit/panel 对 complete/untouched 给 warning、partial 给 `ENGINE_PENDING_PARTIAL`，不再误报 hash mismatch。`novel_init` 会先恢复/拒绝崩溃 init，partial 不被 PROJECT_EXISTS 掩盖。
- **outline 归档不变量统一**：`novel_blueprint`、`novel_outline_import`（含 dry-run）、`novel_amend(outline)` 与 `novel_outline` 共用 `assertArchivedCardVolumes`/`assertArchivedCardsInVolumes` 和 active 卡保护；即使旧卡缺失或卷重排，归档章也必须由最终卡指向覆盖它的卷。`reindexed`/`would_reindex` 显式回显，omitted 归档卡不再伪造 `archived_at`。
- **summary-only 修复**：`novel_revise` 可只传 `summary`：正文 hash、章文件和历史不变，不消耗 revise 轮次，保持/推进到 P6；不要求 P4/P6 proof，接下来可直接 check/archive。summary-only 明确拒绝 `issues`/`proof`，避免静默吞掉评审/证明。P8 与工具文档已改为先 summary-only、只有正文需要改才走 P5。
- **PG-05 前置**：P3/P5 即检查 `summary.new_elements` 名字在正文出现、已在 world ledger 时报“remove/use updated”，并校验 `characters_appeared` 正文/叙述者别名，避免错误留到 P8。
- **资源余额**：`current_state.resources` 与旧余额深合并，保留兄弟资源；created/updated 都校验有限非负整数，负值/字符串/null/数组拒绝；P8 示例与错误提示改为非负。

### Hardened

- brief digest 绑定完整 project/outline/worldbook/plan/worldPlan，而不只是裁剪后的 context。
- characters/world 重复实体名在 load 与 amend 均拒绝；`strict_explicit` 只允许内部 provenance，公共 outline 写入拒绝该字段。
- FsStore 将 EACCES/EPERM/EROFS 包装为 `ENGINE_IO_PERMISSION`；rulepack 对每个 section/nested object 递归 knownKeys，包括 `reader_intrusion`/`god_view`、`genres.*` 与 `water_words.scene_thresholds`。
- worldbook 导出补 `数值事实`；duplicate paragraph 指回原章真实段落号；time regression 指向正文段落；timeline.characters 必须是已声明角色；export 在 artifact 缺失时使 replay 失效并重写。
- migration 备份 `backups/migrations/` 不参与 retention prune；无硬链接文件系统（FAT/SMB/WSL）用受控 rename fallback 回收 stale lock；面板选择中配置 projectRoot 优先于单行 registry；commands 错误行与 tools 一样保留 blocking/items。

### Migration

- check 文档 schema_version 不变；新增字段可选，旧 check 可读。旧项目已消耗的 rounds 不回滚。
- archive 遇到旧 `summary.new_elements` 与 ledger 冲突时按新规则成功并给 warning；不会回写旧 ledger。
- summary-only 是新增调用模式，旧 content/patch 修订语义不变。
- `strict_explicit` 若曾被外部写入，仍可被读取；新的公共写入必须改用 `strict`。
- 详细验收与真实项目/模型证据保留在 0.2.5 发布快照中。

## 0.2.4

### Changed

- **BREAKING：`novel_outline` 改为按标识 upsert**：`chapters` 按 `num`、`volumes` 按 `title` 合并；省略的卡保持不动，不再因“提交集合就是全集”而静默删除。删除必须显式 `remove` / `remove_volumes`，活动章、归档章、不存在的卡和已完成卷都会被拒绝。
- **可解释写入**：`novel_outline` 新增 `dry_run`（返回 `would_add`/`would_update`/`would_remove`，零写盘、零 journal）、`added`/`updated`/`removed` 变更回显、`outline/outline.deprecated.yaml` 一级回退副本；`novel_restore` 支持 `paths: ["outline/outline.yaml"]`、不要求 `chapter`。
- **工具契约**：持久集合的数组参数声明 upsert/replace/remove 语义；`novel_blueprint` 的卷列表仍是 replace，但删除卷必须显式 `confirm_remove:true`。DSH 的强制 JSON Schema 子集不接受未知 `x-semantics` 关键字，因此语义落在参数描述与 `src/tools/semantics.ts` 契约表中，并由 `tests/tool-contract.spec.ts` 强制。
- **文档**：`novel_outline` 描述明确“upsert by key”，P2 brief 增加“未提交卡保持”的提示，工具文档与升级说明同步。

### Migration

- 老的**全量提交**调用在 upsert 下等价，无需改动。
- 老的**部分提交**以前会删掉未提交卡，现在只改提交的卡；这正是本次修正。
- 想清空计划卡：以前空数组可行，现在空数组是 no-op；必须显式 `remove: [3,4,...]`。数据格式不变，无需迁移文件。
- 同名卷会被新写入拒绝（upsert 以 `title` 为键，同名无法区分）。老项目只读加载仍兼容；若要提交 `volumes`/`remove_volumes`，先用 `novel_amend` 给其中一卷改名。

### Tests

- 新增 `tests/024.spec.ts`（部分 upsert、显式删除、active/unknown/submitted/archived 拒绝、dry_run 零写入、deprecated、outline 恢复、volumes upsert/remove、blueprint confirm）与 `tests/tool-contract.spec.ts`。
- 质量：80 个测试文件 / 848 项测试全绿；覆盖率 93.97 / 89.14 / 98.00 / 93.97，逐文件门禁通过。

## 0.2.3

### Changed

- **报表账本**：`novel_report.effort` 对旧章按 committed journal 回填 `submitReview`/`submitRevision`/`runCheck`/`rollback` 与 `archived_at`，旧 `final_check` 从 check 文档补读；`quality` 改为每章一份最终评审，新增 `samples`（章数）、`attempts`（committed 评审轮次，含历史）与 `trend_basis`，样本不足时 `trend` 为 `null` 而不是伪造 0。
- **简报按章隔离**：`state/briefs.yaml` 仍是全书 append-only 审计，但 `pipeline.briefs` 与 `getBrief` 只取当前章收据；重复领取同一章同一阶段直接 replay，不写 journal、不升 revision；仍取项目写锁做 journal 一致性检查，避免误恢复其他写者的 pending 事务。
- **角色与伏笔**：旧 `extra` 角色可从 worldbook/P1 或叙述者修正；伏笔 `resolved` 同步写 `advance_log`，记录章节、note 与 new_info。
- **归档失败可直接修订**：`ready_to_archive` 增加 `submitRevision` 回 P4，不必先 `novel_rollback`；P5 任务书与所有 brief 暴露 `manuscript_hash`/patch 示例。
- **P8 契约**：brief 带最小 `state_delta` schema、每段示例和 `worldbook_facts_empty`；delta 错误回显 expected 形态；`ENGINE_ISSUE_IMMUTABLE` 区分“格式错”和“评审归属不可改”。
- **提示降噪**：advisory 按 code 每章一条并合并去重后的证据；`LOCKED_DETAIL_DRIFT` 带 expected/actual 片段，重复段带阈值；`RESOURCE_MISMATCH` 只在正文明确写反向符号时报，不再把中文省略符号当矛盾。strict 模式下 `facts` 为空时 doctor 提醒；同段“数量×单价/人数×单价”算式不一致会报 advisory；中文句密度上限校准为 10/100 字。
- **失败重试**：有 key 的写操作在 journal 记录 `retry_key`/`retry_context`；与上次被拒尝试内容、brief、stage、revision 完全相同时返回 `ENGINE_RETRY_UNCHANGED`，防止原样重试浪费事务；换 brief 或改内容后放行。
- **默认规则包 1.0.1**：`period_density.max` 8→10（中文短句校准），并加入同段乘式/人数×单价算式 advisory。
- **面板 v5**：紧凑顶栏、首屏“当前章/下一步”、双栏工作台、统计条；项目选择器按写作/待修复/失效分组，失效默认折叠、可搜索、同名用父目录区分；advisories 与 legacy 独立展示；payload v5，旧标签页刷新。
- **项目卫生**：`check:host` 同时隔离 `HOME`/`DSH_HOME`，用临时注册表正控证明 `novel_init` 确实写入了隔离行，并回查真实 `projects.yaml` 未新增 Host Smoke；新增 `/novel projects --prune [--yes]`，默认只列失效登记，`--yes` 才删登记行，不删项目目录。
- **升级审计**：doctor 新增 `legacy-data`，只读标出旧 check、缺 rounds/archived_at、extra 角色、pre-0.2.3 无 anchor 伏笔、stale `pipeline.briefs`；`state/briefs.yaml` 的跨章历史收据是正常 append-only 审计，不误报；不自动改历史。新伏笔用 `format_version:1` 区分合法 anchorless 条目。
- **发布前复核**：`ready_to_archive` 的可修订归档阻断改推荐 P5→revise；锁定细节、资源归属、千分位/枚举算式、重复段证据定位修正；quality `attempts` 补齐 journal 缺口；`check:host` 在创建临时 home 前验 DSH、保留隔离正控；`check:artifacts` 校验 `dsh.client` 清单。

### Tests

- 新增 0.2.3 报表回填、quality 样本/attempts、briefs 按章、brief replay、ready_to_archive 直接修订、P5 hash、doctor legacy、面板分组/advisory/legacy、`projects --prune` 与 advisory 去重测试。
- 质量：78 个测试文件 / 836 项测试全绿；覆盖率 94.12 / 89.28 / 97.96 / 94.12，逐文件门禁通过；typecheck、lint、build、pack、artifacts、install、preset、host、crash、hygiene、isolated、rulepack 全过。
- 真实模型：`agnes-2.5-flash`（275 字 / 6 段）与 `agnes-3.0-flash`（373 字 / 8 段）在临时项目完成 P1→P8、归档、report/doctor/panel v5、六种导出、reopen 与重新归档；P1/P2/P3 真实，P4/P6 确定性夹具。
- 版本升 0.2.3；`REMOTE_VERSION` 4 → 5；工具 28、服务操作 32、核心工具 10、门控 13、语义项 5、导出 6 均不变。

## 0.2.2

### Changed

- **会话级项目选择**：删除 `EngineService.lastRoot`；显式 `project_root` 成功加载后写入 `stateDir/session-bindings.yaml`，按 DSH `SessionId` 持久化，DSH 重启后仍在。A/B 会话不再因为“最近一次工具调用”互相串书。
- **四层解析**：显式参数 → 会话绑定 → 会话 cwd 的有限工作区发现（`cwd`、`cwd/novel`、唯一直接子目录）→ 唯一注册项目/配置 `projectRoot`。有 Agent 且多项目无上下文时返回 `ENGINE_PROJECT_AMBIGUOUS`，不再用 `active` 静默兜底。
- **删除/移动/替换 fail-closed**：绑定目录消失返回 `ENGINE_PROJECT_MISSING`；同路径换成另一本 `created_at` 不同（或新项目没有 `created_at`）的书返回 `ENGINE_PROJECT_IDENTITY_MISMATCH`；不自动回退、不自动重建、不自动清登记/绑定。移动后若注册表有同 `created_at` 的其他 root，错误提示候选但不会自动跳转。
- **注册表增强**：`projects.yaml` 保持 v1，新增可选 `created_at`；注册按规范化 root upsert，同一路径始终一行；重复注册幂等，显式 `register` 在路径被替换时返回 `replaced:true`；`active` 降级为面板默认与无 Agent 默认。
- **`novel_init` 的 root 规则**：省略 `project_root` 时只使用配置 `projectRoot`，不读会话绑定/工作区/active；创建成功后才绑定当前会话并登记。
- **工具 schema**：`novel_init` 使用独立的 `project_root` 说明；其他工具说明四层顺序；`novel_status` 新增 root/source 文本与 JSON `selection`。
- **面板 v4**：新增项目选择器、choose/missing 状态、`summary.root`、`projects[]`、`selection`、`resume`、`missing`；选择只改 GET `?root=` 与浏览器 `localStorage`，不写会话绑定；加入请求竞态/Abort、未登记偏好回退、损坏项目提示、移动端选择器布局。面板读取使用 `loadAt`，不会因查看项目而登记或绑定。

### Added

- **新增命令**：`/novel projects|current|use <path|title|.>|unbind|scan [--register]|resume`。`scan` 只扫有限工作区、最多 50 个候选、不递归/不跟随符号链接；普通 scan 不写，`--register` 只登记健康项目且不改 active/绑定，单条登记失败不中断整批。`resume` 与面板复制共用 `formatResumePrompt`，只读，不写绑定/注册表/项目；scan/resume 不是新工具（工具仍 28、操作仍 32）。
- **复制续写指令**：下一步卡新增只写浏览器剪贴板的按钮，文本与 `/novel resume` 同源；剪贴板失败时展示可手动选中的只读文本。

### Fixed

- **完整卷视图**：修复 0.2.1 只显示前 8 卷的 UI 截断，全部卷在滚动容器中展示并高亮当前卷；不新增 DTO 字段或接口。
- **删除项目的写入与事务**：写操作在取项目锁前确认 novel/state 证据，`FileLock` 不再把已删除目录重新 mkdir；事务在每次 rename 前与提交后检查 root，root 在 rename 之间消失时 abort、跳过补偿且不补写 journal，避免被后续 mkdir 从空目录重建。
- **扫描批次与只读**：`scanWorkspace` 在第一个超过 50 的候选处停止检查；`scan --register` 的登记写入失败按候选记录为 skipped，不中断后续候选；`resume` 和面板查看不再通过 `load()` 自动登记/绑定。
- **面板/初始化旧口径**：修正面板教程中“跟随最近工具调用/activate 切换”的旧说法，README 的初始化 root、旧面板版本号、注册表提示和工具写入说明。
- **第二轮全量 review 补强**：`novel_amend` 保留已解析 Selection，绑定路径被替换时不再绕过 `created_at` 身份检查，workspace amend 不再产生持久绑定；绑定有身份而磁盘项目失去 `created_at` 时 fail-closed；写工具/amend 在项目锁前返回 `ENGINE_PROJECT_MISSING`，doctor/guide 不再把丢失绑定伪装成“还没有项目”。
- **元数据与扫描**：重复显式读取不再抢 metadata 写锁；`SessionBindings.bind` 不因 source 变化重写文件；scan 不为已登记候选构建完整 Snapshot，新增候选快照 damaged 时不写占位登记；相对 `project_root` 按会话 cwd 解析，与 `/novel use` 一致。
- **读取容错与纯文本 diff**：显式 `project_root` 的读取不再因绑定/登记元数据损坏或不可写而失败，无 root 解析仍 fail-closed；`novel_diff` 的 `before`+`after` 纯文本模式不再读取项目，`chapter` 缺省返回 0。
- **事务根身份**：staging 期间根目录被删除或替换时 fail-closed，不重建、不写入替换目录；`FsStore.writeText/writeBytes/appendText` 不再用 recursive mkdir 重建缺失根。
- **面板与契约**：切换项目时显示骨架并隐藏旧书数据/复制按钮；`AbortSignal.any` 缺失时保留 10s 超时；missing 提示中文化并区分 `unreadable`，`/novel current` 显示失效绑定状态；`novel_word_count` 纯文本与 `novel_diff` 纯文本模式明确不读项目、不绑定会话；`check:host` 从构建产物派生 28 个工具名并校验 v4 字段。

### Tests

- 新增会话绑定、选择矩阵、并发绑定、扫描封顶、扫描单条写失败、命令、面板 v4、只读 resume/panel、damaged 绑定、符号链接根、工作区优先级、可见加载竞态、事务 root 删除、完整卷与剪贴板测试；README/DESIGN/docs/tools/面板教程与错误码同步。
- 版本升 0.2.2；`REMOTE_VERSION` 3 → 4；工具 28、服务操作 32、核心工具 10、门控 13、语义项 5、导出 6 均不变。
- 质量：77 个测试文件 / 772 项测试全绿；覆盖率 93.87 / 89.15 / 97.89 / 93.87，高于 0.2.1 基线；typecheck、lint、isolated、build、pack、artifacts、install、preset、host、crash、hygiene 全过。真实模型两条 P1→P8 链路通过。

## 0.2.1

- **面板可滚动**：`nwe-root` 改为 `height:100%; overflow-y:auto; overscroll-behavior:contain`，宿主 `overflow:hidden` 不再裁掉下方内容；教程弹框保持 fixed，Esc/遮罩/焦点返回不回归。教程弹框新增「续写下一章」可直接复制给 Agent 的话术：先 `novel_pipeline` 确认状态，缺章卡用全量 `novel_outline`，目标章数满了用 `novel_amend`，再按 P1→P8 推进并在归档前确认 `state_delta`。
- **指标单一 owner**：`outlineSummary` 接收目标章数与已归档章号，输出规划覆盖、归档覆盖、缺卡数与逐章 `card_coverage`；`novel_status`、`novel_report`、`novel_doctor`、panel、`/novel outline` 全部消费同一结果，40/800 不再显示 100%。剩余字数按实际平均字数估算，并保留最小目标口径。
- **字数说真话**：`WordMetrics` 新增 `punctuation_chars`；PG-03 失败消息并列汉字/标点/英文词/数字；brief 增加 `word_count_policy` 和 `dialogue_ratio_target`；中文弯引号、破折号、省略号归入中文标点，对话行按四种引号统计。
- **失败可审计**：通过参数形状校验、进入项目锁后被 gate/delta/state 拒绝的写操作在 journal 写 `status:"aborted"`、`attempt:true` 行，带 `code/reason/hint/blocking`；事务提交失败与崩溃恢复的 aborted 行也带 `code`；锁前纯参数形状错误不写 journal。`AuditRow` 增加 `seq/code/reason/hint/stage/attempt/blocking`；`novel_audit` 支持 chapter/op/status/since/until/cursor。
- **历史不再只活最后一份**：评审、校验、正文、废弃稿、P2 计划按 pipeline revision 写入 `history/`；`novel_state {kind:"history"}` 全量列出（`total`），按 chapter+正整数 revision 读取；`novel_report` 从历史评审聚合维度样本，`ChapterRecord` 保存 lifetime `rounds`（含 `rollbacks`）/`final_check`/`archived_at`，report 新增 `effort`；`novel_amend` 不能改写这些归档证据。
- **备份可列可恢复**：事务备份写入 `manifest.json`；P2/P4/P6 在已有旧文件时也建备份，因此计划/评审/校验可从真实事务恢复。`novel_state {kind:"backups"}` 列出 op/chapter/revision/files；新增 `novel_restore`，只恢复活动章且不做 replay（外部再次改动后同一 txid 仍会真正恢复），已归档章先 `novel_reopen`，恢复本身再建备份。`novel_reopen` 的 journal/manifest 现在记录被重开的章节。
- **计划与摘要分权**：P2 计划文件不再被 P3/P5 写入 summary；活动标题/场景/叙述者/摘要存入 `pipeline.draft`，旧项目回退读 plan.summary；P5 不再改写 P2 证据。归档前校验 `draft.content_hash` 与正文一致，正文被外部改动时拒绝封存（`DRAFT_STALE`/`ENGINE_TXN_ABORTED`）。
- **修订成本**：`novel_revise` 支持 `patch:{expected_hash,edits}`；hash 不匹配、锚点不唯一/越界/重叠都会零写入拒绝。
- **简报收据独立**：`state/briefs.yaml` 保存 receipt，pipeline.briefs 仅作旧项目回退；重复 digest 直接 replay，rollback 后不再无条件重签。
- **伏笔标签与锚点**：`title` 可保留可读短语，新增 `anchor` 作为正文逐字校验证据，且至少 8 个字符（单字锚点不再能绕过）；无 anchor 时仍要求 title 出现在正文；P8 brief 给出规则和示例。
- **质量门禁分层**：`check.machine.violations` 只放 blocker，advisory 放 `machine.advisories`；`acknowledge` 只接受本次 advisory code。新增 `DIALOGUE_RATIO`、`NUMERIC_CONTRADICTION` 与 `NUMERIC_FACT_MISMATCH`；数字矛盾因无法判定主语固定为 advisory，数字事实只匹配“别名+数字+声明单位”的相邻写法；worldbook 支持声明式 `facts`，并进入计数、brief 上下文、搜索与 P6 检查。
- **初始化与角色**：空 author/description 返回 warning；角色 role 从显式值、P1 计划、worldbook、narrator 推导，不再一律 extra；`insight` 的 cast/维度排序改用稳定 code-unit 比较。
- **真实模型**：`agnes-2.5-flash` 与 `agnes-3.0-flash` 在临时项目完成 P1→P8、归档、report/doctor/panel、六种导出、`novel_reopen` 与重新归档；P3 366 / 490 字，P2/P3 叙述者分别继承 P1 的角色甲/角色乙；2.5 的 564 字在更早 600 字目标下被 PG-03 真实拒绝，本次 76 字由驱动脚本 300 字下限拦截（未进引擎）。
- **发布前回归收口**：无 target 时 status/stats/panel 的 null 覆盖显示不再伪装 100%；report 对重复评审去重；novel_state pipeline 返回合并后的 briefs、briefs 查询保留 0.2.0 pipeline.briefs 回退；restore review/check 重算 blocking；archive 把 P2 计划纳入事务哈希，reopen 拒绝归档后被改动的计划；doctor 只推荐活动章可恢复备份；amend/rollback 不再用旧 revision 缓存吞掉外部改动；worldbook entries 计入 facts。
- 版本升 0.2.1；panel payload v3；工具 27 → 28（新增 `novel_restore`），服务操作 31 → 32；文档、教程、任务书与测试同步。
- 质量：72 个测试文件 / 667 条测试；覆盖率 93.86 / 89.04 / 97.81 / 93.86；per-file 门禁通过。

## 0.2.0

- **整书生命周期**：新增 `outline/outline.yaml`（书级蓝图 + 卷 + 章卡）与 `outline/worldbook.yaml`（世界观设定集）。`novel_init` 自动建立两份空文档；旧项目缺少它们时按空规划读取，不报错。
- 新增 9 个工具 / 9 个操作：`novel_blueprint`、`novel_outline`、`novel_outline_import`、`novel_worldbook`、`novel_search`、`novel_doctor`、`novel_report`、`novel_guide`、`novel_reopen`。工具总数 18 → 27，服务操作 22 → 31；`toolsMode=core` 10 个。
- 大纲支持 Markdown / YAML / JSON 导入；`novel_outline_import` 可 `dry_run` 预览，关键字段缺失带行号报错。Markdown 模板与导出模板同形。
- 新增 PG-13 `OUTLINE_ALIGNMENT`：严格模式下 P2/P3 与归档都必须有当前章卡，标题、场景类型、目标字数区间、cast 必须与章卡一致；已归档卡不可改，要改先 `novel_reopen`。非严格模式只校验已存在的章卡。
- 归档事务同步回写章卡 `archived/archived_at/word_count/score`；非严格模式归档时自动补卡，大纲因此始终是完整进度视图。
- P1/P2/P3 任务书与上下文包自动带入 `book_plan`、`outline_card` 与相关 `worldbook` 条目；P1 章卡 cast 必须在世界计划中登记。
- 新增 `novel_reopen`：只允许紧邻的已归档章、活动章尚未开始时，从该章归档事务的备份恢复索引/台账/handoff/正文并把管线重开到 P3；备份缺失即拒绝。
- P6 语义项从 4 条增至 5 条，新增 `L2-POV`（叙述视角与计划一致），五条证据必须来自不同句子。
- 新增 `novel_report`（进度/大纲漂移/世界观/质量趋势/节奏/角色/伏笔/时间线/关系/活动）、`novel_doctor`（项目/流水线/状态/journal/正文 hash/孤立正文/大纲覆盖与漂移/当前阶段产物/锁/备份/目标进度/下一步）、`novel_search`（正文/摘要/大纲/世界观/台账）与 `novel_guide`（六态：no-project/new/planning/writing/blocked/finished）。
- `novel_status` 增加书级摘要；`/novel stats` 与 `/novel-stats` 都输出大纲覆盖、蓝图就绪、世界观条目、严格模式与目标章数。
- 导出扩展到 6 种：`md` / `txt` / `epub` / `outline` / `worldbook` / `proposal`；导出幂等键纳入大纲与世界观摘要。
- 面板 payload v2：新增全书规划（进度条、卷列表最多 8 卷并提示剩余卷数）、世界观计数、质量趋势、项目健康、最近活动；旧版本面板提示刷新。面板保持只读。
- 面板右上角新增「教程」帮助入口：可访问的弹框按开书准备、P1–P8 单章流水线、下一章循环与导出给出完整步骤，并包含面板说明、常见排错、起手话术和完成清单；支持 Esc、遮罩关闭、焦点返回与移动端滚动。
- 命令新增 `/novel outline|guide|report|doctor|search`，`/novel export` 与 `/novel-export` 支持 6 种 kind；`/novel admin` 暴露全部新增操作。
- 事件新增 `novel/planned`、`novel/reopened`、`novel/exported`。
- 修复：非活动章 `planWorld` 读取补 `validateWorldPlanShape`；大纲/世界观损坏进入 `state_errors` 并阻断依赖写操作；init 的“空目录”判定包含 outline/worldbook，避免覆盖只有规划文件的项目；`novel_report` 按章去重角色出场；`runTransaction` 的 committed journal 保留 pre-image hash 以支持 `novel_reopen`。
- 规划与重开修复：outline/worldbook 读取改走 `narrow`（未知顶层键、schema 版本、book 未知键都拒绝）；`novel_amend` 对大纲先做完整语义校验并保护归档卡 cast/target_words/word_count/score/archived_at，worldbook 校验 capacity/必填文本；`novel_reopen` 改为 reason 必填、损坏 outline 拒绝覆盖、旧 journal 无 `before` 时从备份恢复；`novel_outline_import` 不再把已有蓝图/卷的 `strict:false` 强制翻成 true；列表/世界观/统计的 present 以内容为准；doctor 增加大纲覆盖率与当前阶段产物；panel 健康纳入 journal、质量均值只取最近 10 章、进度条改用目标章数；search 覆盖 world abilities/artifacts/factions/rules、locks 与 handoff；P1–P3 的 worldbook context 做硬截断。
- 规划/归档一致性修复：损坏 outline/worldbook 不再被 blueprint/outline/import/worldbook 覆盖，outline/worldbook 纳入 journal 外部改动检测；chapters 不可读时禁止规划写并保护 amend 归档卡；`novel.yaml` 降低目标章数会校验现有卷/卡；`novel_reopen` 自动补卡、对齐归档 plan、提交前校验 outline；显式 `strict:false` 通过 `strict_explicit` 保留；Markdown 导出/导入保留前提、卷外卡不再被并入末卷、归档元数据给出明确警告；`novel_diff` 支持纯文本模式；`novel_worldbook` 返回逐段 counts；report 质量趋势/角色最后出场、guide 完成态、doctor journal 下一步与 0% 覆盖率口径修正；import 重算 preview 并拒绝过期 revision；panel 显示卷的计划/归档（最多 8 卷 + 剩余提示）与 0.2.0 工具中文标签。
- 状态与日志恢复修复：replay 缓存按 revision 失效（export 按内容键跨无关 revision 幂等）；损坏的 `archive-digests.json` 从 chapter index 重建且不再拖垮 journal；缺失 journal fail-closed；尾部撕裂日志只裁剪最后一个无换行片段；崩溃前 pending 的 staging 目录清理；写临时文件失败清理 `.tmp`；worldbook `updated_at` 稳定；search 包含活动草稿并按 gate 段落口径编号；report/doctor 暴露损坏评审；reopen 拒绝覆盖归档后的 amend；规划写拒绝 projectError；卷迁移自动推导归档卡卷；时间线角色类型校验；文本 diff 可脱离项目；admin plan_chapter 不再注入非法默认值；stats 命令补齐新增字段。
- 持久化与观测修复：卷范围重排时归档卡按新区间推导卷号；`novel_amend` 保护归档索引的标题/场景/字数/评语/摘要/评分/状态等派生事实；4 位章节文件名纳入孤立正文与归档卡校验；journal 只含 lock-reclaim/空文件时 fail-closed，stale lock 不再隐藏 journal 诊断；备份先写入 staging 再原子移入 backups，崩溃不再留下不可回收目录；PG-09 引用与 check 文档先窄化再落盘；hand-edited outline 可省略 nullable 归档字段；`novel_plan_chapter` 的 target_words 不再硬编码 2000–3000 且工具 schema 补齐必填；`/novel admin` 透传 warnings/replayed；volume-only Markdown 大纲可回导；面板/命令的 next reason 中文化；docs 的 report 字段、PG-13 码、工具计数与 P4 版本同步。
- 发布前回归修复：`novel_plan_chapter` 的必填字段在工具 schema 与服务端重新对齐；`check:host` 改为先 build，再断言宿主声明全部 27 个工具，并校验预设名与面板空态/结构；README 文档链接改为 GitHub 绝对地址，修正 `toolsMode`、`novel_panel`、六种导出与工具计数等文档漂移；事务 abort 行追加前修复撕裂日志尾；同 pid 但非 live nonce 的锁按 stale 读取，不再伪装成活跃 writer；journal 对账与 `auditHistory` 在读取期间出现 writer 时丢弃半提交误报；lock reclaim 仅在原锁确实被移除时写审计行。
- 真实模型验证：`agnes-2.5-flash` 与 `agnes-3.0-flash` 在发布前最终构建的临时项目完成单章 P1→P8、归档、report/doctor/search/panel、六种导出、`novel_reopen` 与重新归档；P3 分别 931 字 / 898 字，均通过 P6，重开后无 state_errors。
- 质量：新增 `tests/book-020.spec.ts`、`tests/book-domain.spec.ts`、`tests/insight-020.spec.ts`、`tests/coverage-020.spec.ts`、`tests/review-probe-020.spec.ts`、`tests/second-review-020.spec.ts` 与 `tests/third-review-020.spec.ts`；当前 71 个测试文件 / 625 条测试；覆盖率 93.94 / 89.16 / 98.02 / 93.94；门禁为全局 statements/lines/functions 90、branches 89，engine 90/85、commands 85、client 85、viewmodel 95，新增 `engine/book.ts`/`engine/insight.ts` 的 lines/statements/functions ≥95、branches ≥93。

## 0.1.3

- 八个权威台账（chapters/characters/world/locks/timeline/foreshadows/relationships/handoff）以及 `novel.yaml` 损坏或丢失时不再拖垮 `novel_status`/panel；`state_errors` 暴露全部错误，`novel_state` 对 ledger、project、review、check 返回损坏文档的 `raw` 文本，`next` 指向 `novel_amend`。
- `novel_amend` 会为当前所有不可读状态文档豁免 journal 的既有 hash；真正可读文件的外部改动仍 fail-closed。amend 增加 chapters 只含已归档章、不减少、已归档 `content_hash`/`archive_digest` 不可改写、`next_seq` 不得复用已归档 assigned ids、locks/relationships 引用闭合、chapters 与章节文件 hash 一致、handoff 续写点与 open_hooks 闭合等不变量。
- `archiveChapter` 将每章 digest 写入 journal 跟踪的 `state/archive-digests.json`，修复 chapters 索引时用它校验归档幂等性，避免重建索引时伪造/丢失 digest。
- `novel.yaml` 可通过 amend 修改 `title/author/description/targets.total_chapters`；`genre/platform/created_at/words_per_chapter/dialogue_ratio` 保持不可变；`total_chapters` 不得低于已归档章数；项目文件损坏/丢失时接受完整项目文档并优先用备份恢复不可变基线。
- P2/P3/P4/P5/P6 brief 包含 P1 `world_plan`；P3/P4 的 `characters` 只放本章活跃角色完整卡，`other_characters` 是压缩索引；P2 的 `characters` 是 P1 候选角色；P6 新增受保护的 `active_cast`。角色排序改为 cast → 正文/计划提及 → `last_seen` → 稳定 key；正文新出现的已知角色会补进显式 cast，独立提到的短名不会被长名误杀。
- `novel_plan_chapter` 新增可选 `cast`（1–8 人：`name/entry_state/goal/knowledge/exit_change`）；名字必须来自 P1 世界计划或角色台账；旧 plan 不需要 cast 也能读。
- 归档 handoff 继承上一章 volume/volume_name；`act`/`act_progress` 从上一章推进（第五幕/1/5，不再在第 21 章重置成第一幕），`handoff.act`/`act_progress` 可覆盖且会校验；`open_hooks` 按最久未动优先。status/panel/P1 显示活跃章的下一幕位置。
- `novel_state {kind:"chapters"}` 默认返回紧凑索引（num/title/word_count/score/status），新增 `include_summary` 与 `chapter_range`；300 章默认 ≤64 KB；panel 只送最近 30 行，并显示卷/幕标签和幕内进度；panel 平均分改用全书 archived 分数，不再被 30 行上限截断。
- 只跑 `content` 或 `integrity` 的 check 通过后停留在 P6，不再进入 archive 死循环；返回 `CHECK_SCOPE_PARTIAL` warning。check 始终执行 PG-03 字数与 PG-07 评分下限，scope 只控制 PG-04/PG-10 等机检。
- 新增 `src/domain/stable.ts`：`compareText` / `stableJson` 使用 code-unit 排序，替换 localeCompare 与 registry 排序；brief digest 不再随 `LANG` 变化。
- 删除 `TRANSITIONS[].guards` 死字段，`applicableGates` 是门控唯一 owner；opening 检查抽成共享 helper；P2 标题长度读取 rulepack；EPUB 保留段首全角缩进。
- `check:host` 改为遍历请求体 `tools[]`，不再用整段 JSON 子串把 persona 文本当成工具声明；CI 增加 Windows 测试、真实 host/preset job 与跨进程 SIGKILL gate。
- 新增 30 章真实引擎闭环、120 角色 cast、300 章读口、1000 行 journal amend 测试；`scripts/check-crash.mjs` 在真实子进程 SIGKILL 后验证 pending journal 恢复。状态 schema 仍为 v1，不新增工具/命令/运行时依赖。
- 第三轮全量复核修复：`PG-11` 真正约束 P5/P6 `novel_revise`，status 按下一步实际操作选择 revise/check 预算；`PG-06` 进入 `runCheck` 与 archive preflight；`archivePreflight` 复用同一 `GateInput` 评估全部归档门控（含 PG-05/PG-06/PG-12 的 content+integrity scope）；归档不再接受被收窄 scope 的 check。
- 修复 `assigned_ids` 篡改、chapters 不可读时绕过 next_seq floor、settings pack 绕过 locks/relationships/chapters 引用与 revision 冲突；export replay key 纳入活跃章 plan title，活跃章改名后不会返回旧文件。

## 0.1.2

- `novel_init` 显式传入的 `author`/`description` 必须是字符串；P1/P2 计划在服务边界做运行时窄化：世界计划数组/对象形状、章节标题 4–8 字、narrator、5–8 个节拍、opening/ending、target_words 全部校验，非法输入零写盘。
- P4 issue 的 `dimension` 必须是当前规则包的十五维之一，`location` 必须是本章实际段落；blocker 在 P4/P5 都不能 `waived`；P5 只能改 issue 的 `status`/`evidence`，不能改写问题定义或严重度。
- `novel_rollback` 只允许退回当前阶段或更早阶段；`P3 → P6` 这类前进跳过会被拒绝。
- plan/review/check 任一文件损坏时，`novel_status`/`novel_pipeline` 仍可读，返回 `state_errors` 与 `STATE_UNREADABLE` 阻塞，`next` 指向 `novel_rollback`；回退后可用既有阶段重建，不需要手改文件。P6 的 check 损坏优先于旧 revision 阻塞，`next` 直接给 `novel_check`。
- `novel_brief` 的 `fields`/`context` 暴露 `plan_error`/`review_error`/`check_error`；损坏状态会阻断需要该文档的写操作。schema 版本高于本引擎的 plan/review/check 不会被当作“可修复损坏”，而是 `ENGINE_SCHEMA_TOO_NEW`，绝不覆盖。
- `novel_archive` 对“review 存在但没有 `review_digest`”（或摘要已不匹配）的旧数据 fail-closed；status 返回 `REVIEW_DIGEST_MISSING`/`REVIEW_DIGEST_MISMATCH`，`next` 指向回退 P4 重新评审，不会让模型反复撞归档。
- 每个 brief 阶段有独立上下文预算（P1 6000 / P2 8000 / P3 16000 / P4-P5 24000 / P6 32000 / P8 12000）；正文、当前 plan/review/check、摘要等受保护内容不裁剪，截断项与省略数写入 `context_meta` 并参与 digest；预算计算把 `context_meta` 自身的增长算进去，不再用固定预留猜大小。
- 上下文按正文/计划提及、最近程度、稳定 key 选择角色/世界/锁定/伏笔/时间线/关系；同分按名称/ID 稳定排序，输入顺序变化不改变 brief；不引入 RAG、SQLite 或新依赖。
- 水词/爽点/感官窗口改为按非空白字符推进，空格、换行、全角空格不再改变窗口结果；全角标点仍按 DESIGN 计入 `nonWsChars`。
- `RESOURCE_MISMATCH` 同时核对角色、资源名、数量与正负方向；符号必须在金额附近，远处另一段的反向词不能替它开脱。
- `ready_to_archive` 的九相位条显示 P7 进行中，P8/P9 未完成，不再把尚未发生的 P7 标成已完成。
- `novel_check` 的 `scope` 真正生效：默认 `content + integrity`，允许只跑其中一类；空数组/未知值零写盘，scope 归一化为固定顺序后写入 check 文档并参与幂等 key。
- `check:host` 新增真实 headless 工具链：临时 profile 中通过本地 Messages peer 触发 `novel_init`，断言工具声明、工具结果、项目落盘与最终回答；Web 面板与 remove 链路保留。
- 文档同步 0.1.2 的契约、升级路径与已知限制；状态 schema 仍为 v1，不新增工具/命令/运行时依赖。

## 0.1.1

- `novel_brief` 现在把 `fields` 一并返回，P4 可直接读取 `score_exclusions` 与 `next_tool`；非当前活跃章的 brief 请求被拒绝。
- `next.tool` 现在按当前阶段与 brief 的真实 digest 计算：任何阶段 brief 缺失或过期都先返回 `novel_brief`；P5/P6 有阻塞且 brief 当前后返回 `novel_revise`；`ready_to_archive` 在 P8 brief 当前后返回 `novel_archive`，不再形成 brief/read 死循环。
- brief digest 纳入 `min_score`，并改为在写锁内计算；配置或上下文变化后旧 brief 立即失效。
- P6 四个语义项必须使用四条不同、至少 8 字、来自不同句子且互不重叠的正文引用；同一句的滑动子串不再通过。
- PG-09 的开头/中间/结尾边界改用正文实际段落号；middle 必须来自正文内部，提交的 `paragraph` 只保留 ±1 定位提示。
- 新埋设伏笔的 summary title 与最终 title 都必须出现在正文；新地点/能力/物品必须在正文与 summary 同时出现；未知 world kind 与 detail 覆盖保留字段被拒绝。
- `novel_status` 增加 `active_chapter`；`novel_state` 的 `review`/`check` 支持按历史章读取。
- `engines.dsh` 收紧为 `>=0.2.1-rc.2 <0.3.0-0`，不再放行 `0.3.0` 预发布。
- 非法 YAML（状态文档、章节/世界 plan、注册表）统一转为 `ENGINE_SCHEMA_INVALID`；损坏的 plan 会在 brief 中报告并可由 `novel_plan_chapter` 覆盖修复。
- 同 pid 的陈旧锁只在 nonce 仍由本进程持有时视为活锁；释放失败、pid 复用与容器 PID 1 不再造成永久写锁；锁回收改为 hard-link 比较，避免三进程窗口误删活锁。
- `..foo` 合法路径不再误判逃逸；重复 staging path 在写盘前拒绝；已提交事务遗留的 staging 会被安全清理。
- `next_seq` 落后于台账、重复 ID、resolved 伏笔再次 advance/resolve、planted key 撞已有 ID 都会拒绝，不再产生重复 ID 或复活已解决线索。
- `PG-11` 按 `review` / `revise` / `check` 各自计数；review 预算耗尽不再误伤同一章的 check；耗尽时 `next` 指向 `novel_rollback`，status/panel 显示 PG-11。
- `PG-05` 的 `opening` 增加 12 字下限；互斥扣分对 `第 01 段` 与 `第 1 段` 使用同一 canonical key。
- `PG-10` 不再被换行拆短的重复段落绕过；`PG-07` 在归档边界重新应用互斥扣分。
- 归档边界重新校验阅读证明；缺少 `archive_digest` 的手写章节索引不再走幂等重放；review 内容摘要写入 pipeline，手工改写 review 后归档会被拒绝。
- 读操作的 `chapter` 参数统一校验；主动 draft 可按章导出；注册表命令缺少 root 时返回 `ENGINE_SCHEMA_INVALID`。
- `novel_status` 显示轮次；工具错误保留 `blocking` 数组的 code/detail/hint；根目录省略时的解析顺序在工具描述与 README 中如实说明。
- `EngineService.dispose()` 由 `apply()` 的 `ctx.effect` 托管，卸载幂等。

## 0.1.0

- 新增 `EngineService` 单一写入口：22 个操作、revision、幂等重放、`KeyedMutex` + 文件锁。
- 新增 18 个 `novel_*` 工具、5 条 `/novel*` 命令与只读 HTTP 面板数据端点。
- 新增侧边栏「网文工坊」面板：项目头、九阶段进度、章节表、阻塞区。
- 新增内置 Agent 预设「网文工坊」：工具全开，无文件写权限。
- 新增规则包编译与五步检测流水线（格式、标点、语义、跨章、词表）。
- 新增 12 条门控与十五维评分算术校验。
- 新增事务化归档：staging → verify → backup → pending journal → rename → readback → committed journal；崩溃后可按 pending hash 自动恢复或拒绝半迁移。
- 新增 Markdown / 纯文本 / EPUB 3 导出与 SVG 封面、平台简介文件。
- 新增多项目注册表与设定包导入的引擎 API（预览 diff 后在单事务内应用），并通过 `/novel admin` 暴露注册表与导入操作。
- 新增入口技能 `novel-write-engine` 与 7 份阶段任务书（P1/P2/P3/P4/P5/P6/P8）。
- 归档改为强制 `state_delta` 逐实体核销，六类状态文档（角色/世界/锁定/关系/时间线/伏笔）在同一事务内落盘。
- 新增 V8 覆盖率分层门禁与 domain 逐文件 100% 检查。
- 面板 exact route 复用 connection 的 Host/Origin/认证闸门；没有阻塞的阶段显示下一步工具与原因。
- `FsStore` 对读、写、事务目标拒绝项目内 symlink 重定向。
- `/novel admin` 增加 `novel_registry_list/register/activate/forget` 与 `novel_import`，让多项目注册表和设定包导入有显式命令入口。
- 第四轮加固：跨进程归档幂等 replay、原子锁回收、持久化 staging pre-image、活跃项目解析（0.2.2 已由会话绑定取代）、修订不再重写评审 `content_hash`、低分评审可进入 P5、短对话不触发重复段阻塞、嵌套 schema 校验与稳定快照读取。
- 面板 UI/UX 改造：Hero + 四项统计、九阶段完成态、下一步中文动作、章节卡与评分进度、门控可视化、loading/empty/error/outdated 状态、响应式布局、键盘焦点与每 15 秒自动同步。
- 第五轮发布前加固：归档前逐文档 `narrow` 校验（非法 delta/handoff 不再写坏项目）、锁回收行不再遮蔽 pending 事务、修订 issue 状态校验、初始化不覆盖失落的 `novel.yaml` 状态、失败 root 不污染面板、长事务锁只按存活进程回收、draft/revision 备份使 `novel_diff` 有基线、journal 对全部历史 state 哈希对账、check 文档嵌套校验、面板单章完成态与全书完成态区分、工具警告回传、preset 补回 subagent 控制工具。
