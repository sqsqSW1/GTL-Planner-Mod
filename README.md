# GTL 产线规划器 · 原生客户端模组

**0.1.1 本地测试版** · GTL 1.4.5.5 · Minecraft 1.20.1 · Forge 47.4.16 · 游戏使用 Java 21

本机工程根目录为 `F:\Items\GTL-Planner-Mod`。打开 `00_项目导航` 可以查看 Word 和 PDF 交接说明，并通过快捷方式进入常用目录。快捷方式使用本机绝对路径，移动工程或从源码包解压后请按下表定位。命令均在含 `build.py` 的根目录执行。

## 从这里开始

| 要做的事 | 打开这里 |
|---|---|
| 安装、查按键、写样板、备份规划库 | [使用与注意事项](docs/使用与注意事项.md) |
| 找画布、配平、JEI 代码或重新编译 | [工程说明](docs/工程说明.md) |
| 查实机截图、数值对照和验证边界 | [测试记录](docs/测试记录.md) · [两个加号同屏](docs/JEI验证/transfer-pattern.png) |
| 继续开发、决定下个版本改什么 | [后续优化计划与验收标准](docs/后续优化计划.md) |

**安装**　退出游戏，仅复制 `dist/GTL-Planner-0.1.1-forge-1.20.1.jar` 到目标实例的 `mods`。保留 JEI。进世界按 Ctrl + P。「规划库 → + 新建产线」建立空白方案。青绿色加号加入画布，工作台或样板终端的白色加号负责转移配方。

## 文件按用途管理

| 用途 | 相对工程根目录的位置 | 维护方式 |
|---|---|---|
| 发布 | `dist/` | 正式构建 JAR、源码 ZIP、独立说明和 SHA256SUMS.txt。源码包需构建后才有 JAR |
| 原生界面 | [src/](src/) | BoardScreen 负责画布，JeiLink 负责 JEI，Ae2OrderBridge 负责假合成书下单，MultiblockThumb 负责 3D 成型多方块图，Session 负责队列和存档 |
| 计算与状态 | [core/](core/) | engine 处理机器/配平/内联 Simplex/仓室与线圈，store 管理方案，entry.ts 对接 Java |
| 配方和许可 | [resources/data/](resources/data/) · [notices/](resources/notices/) | 更新数据需记录目标整合包版本。保留 GTCB 和依赖许可 |
| 验证 | [tests/](tests/) · [docs/](docs/) | 前者放可重跑脚本，后者保存筛选过的日志、截图与结论 |
| 构建依赖 | `node_modules/`、`runtime/`、`resources/runtime/` | 由工具生成。修改 TypeScript 后重新打包，勿直接修改 planner.js |
| 引用代码 | `upstream/` | 本机 GTCB 2.4.4 检出，源包不携带该目录，提交号见工程说明 |
| 本机测试 | `work/isolated/`、`work/gtlplanner-test.jar` | 测试世界和自动化入口，严禁把测试 JAR 放进日常客户端 |
| 历史材料 | `work/归档_0.1.0/` | 整理前的说明和源包、一次性脚本、历史日志、排查记录、旧重建副本。仅供追溯 |

## 区分三个位置

- 本机原网页和桌面工程位于 `F:\Items\GTL产线规划器\01_主项目\gtl-planner`，用单方案 JSON 交换。模组开发在这里的独立副本完成。
- 本机日常实例位于 `F:\PCL 正式版 2.10.0\.minecraft\versions\GTL 1.4.5.5`。安装目录为实例下的 `mods`。实际方案在使用后生成的 `gtl-planner/plans.json`，同一实例的所有世界共用。
- 本机测试实例位于工程的 `work/isolated`。测试图和日志只说明该环境下的结果。保留 `work/before.json` 供 `python prepare.py --check` 校验原项目。无参数运行 prepare.py 会重新拷贝源文件，可能覆盖模组适配。

0.1.1 已完成速率单位统一、折线全段拾取、长跨距防漏、上下游与物料路径高亮、零流量显示模式、启动/求解/序列化/画布索引性能优化，以及视角保持与自动保存增强、多方块能源/激光/维护仓与 17 种线圈实时效率配置、ME 样板编码终端「GTL订单」假合成书一键下单、LDLib+GTCEu 真 3D 成型多方块卡片缩略图。下一阶段（0.2.0）重点为配方库差异核对、特殊机型实机对照与多人联机兼容。每次发版继续保留 JEI 转移、样板编码和存档恢复回归。
