# Fit Layout Studio v0.3.0 — Try the dimensions before buying

想买一张新沙发、一个柜子，最怕到家才发现挡住门口，或者离别的家具只剩一点距离。尺寸试装台让你先把家具变成真实比例的二维矩形，看看放进房间会发生什么。

输入房间、家具尺寸与门口保留区，拖动试放、旋转 90° 或精确输入位置。毫米级整数几何分别检查实体相交、房间出界、门口净空与测量余量。没有云服务，也不需要注册；你可以保存多个场景快照，备份为 JSON，换一种摆法后再恢复比较。

试用时先载入虚构客厅，把沙发拖到门口，再拖回来；也可以将书柜稍微移离墙面，消除余量警告。欢迎反馈你觉得最难摆放的真实场景类型，但请只使用虚构或脱敏尺寸提供复现。

**Try the dimensions before you buy the furniture.**

Fit Layout Studio is a lightweight local-first planning tool: enter rectangular room and furniture dimensions in centimetres with millimetre precision, drag furniture onto a proportionate plan, rotate by 90°, define door clearance zones and enter per-item measurement allowances. A static geometric checker distinguishes actual overlaps and outside boundaries from measurement-margin warnings. Named-by-scene snapshots can be saved, restored, exported and merged without overwriting conflicting IDs. All computation runs locally. The ordinary JSON backup is unencrypted, so keep real layouts private.

Start with the fictional living room: drag the sofa over the yellow entrance clearance, see the warning, then clear it. Move the shelf slightly away from the right wall to resolve its margin warning. The 38 unit tests and multiple offline Chromium dashboard regressions passed; manual native Chrome/Edge toolbar installation is not yet verified. This is a developer preview, not a professional CAD, moving-route or building-code assessment.

**Important / 提醒：** the model uses only two-dimensional rectangles. It cannot determine whether real furniture can move through a door, turn a corner, fit in an elevator, swing clear of a door, comply with structural/fire/accessibility rules, or be installed safely. Verify on site with real measurements and qualified advice where needed. 请现场确认尺寸、包装、搬运路线及安全规范。无冲突不代表一定能搬进或安全安装。

**v0.2.0 · Compare before committing / 买之前先比较：** 新增立柱、暖气等不可用固定障碍，不再假设房间是完全空矩形；已有家具和拟购买候选可用实线/虚线区分，复制候选试放不同尺寸。保存两种摆法后，以相同物理比例的缩略图对照实体/余量冲突、门口静态净空占用与各类对象的几何面积合计。比较不会覆盖任何方案。旧 v0.1 JSON 仍可读取。

Place fixed rectangular obstructions such as columns or radiators, distinguish existing pieces from candidates, and duplicate a candidate to explore variants. Compare two saved plans (or one saved plan and the current work) in same-scale miniature diagrams, with counts of actual/allowance conflicts, affected door zones, and summed rectangle areas. Area sums do not establish free passage or installation feasibility. Legacy v0.1 archives are migrated without replacing conflicting IDs.

**v0.3.0 · Take the plan to the room / 带着规划去现场：** 直接查两件物体的水平、垂直边缘间距，以及家具离四面墙的有符号距离，复核现场实测清单并记录时间。修改测量相关字段，原确认即过期；恢复数值仍要再次核实。报告预览默认将自定义名称替换为通用编号并省略复核时间，允许手工选择披露。下载 TXT 或打印/保存 PDF；虚构演示一页 A4 实测，但复杂场景可能多页，纸面没有物理比例校准。

Check horizontal/vertical rectangle-edge gaps and signed wall clearances, then manually mark measurements you actually verified. Relevant measurement edits expire previous confirmations, which must be explicitly rechecked. Preview a planning report with relative-scale diagram, measurement checklist and conflict summary; generic labels and no timestamps by default, opt into names/times if needed. Download TXT or print/save PDF (a synthetic example fits one A4 page, longer layouts may not). Actual layout and dimensions remain potentially sensitive; the app does not guarantee moving routes, professional measurement accuracy, construction safety or print scale.
