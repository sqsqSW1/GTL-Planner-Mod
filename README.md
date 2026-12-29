# GTL 产线规划器

在 Minecraft 游戏内搭建产线图，按目标产量反推机器台数，或从已建设备计算最大产能。可用 JEI 添加配方，查看瓶颈、扩产方案和 AE2 建造清单。

**[下载 v0.10.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.10.1/GTL-Planner-0.10.1-forge-1.20.1.jar)** · [全部发布版本](https://github.com/sqsqSW1/GTL-Planner-Mod/releases) · [操作说明](docs/使用与注意事项.md) · [最新改动](docs/v0.10.1.md)

**自动优化机器配置**  先锁定末端机器满载，右键要优化的上游机器，输入指定台数或上限。规划器核对整线产量，按平均耗电推荐能源仓和并行仓。确认后应用，Ctrl + Z 可撤销。

**整线优化**  锁定末端机器后按 O，优先让每道工序用 1 台机器，同台数优先省电。可限制各工序耗电不升、保留电梯动力模块。

**框选与整组移动**  空白处左键向右框选完整卡片，向左框选相交卡片。Ctrl 或 Shift 点选增减，拖动标题整组移动。Ctrl + A 全选，Ctrl + Z 撤销，中键或空格加左键平移。

**烧炼选机**  选择烧炼配方后可手动选进阶熔炉。白铜线圈默认满料 256 份，右键进入专用参数可限制本批份数。

## 安装和使用

适配 GTL 1.4.5.5、Minecraft 1.20.1、Forge 47.4.16、Java 21。使用包含 GTCEu、JEI 和 AE2 的对应整合包客户端。这里仅发布规划器。

1. 退出游戏，备份实例目录下的 `gtl-planner`。将旧规划器移出 `mods`，放入表中的一个正式 JAR。
2. 进入世界，按 **Ctrl + P** 打开规划器。在「规划库」新建方案或载入示例。右键机器调整电压、并行、仓室和线圈。
3. 右键产物设置目标产量。机器卡右上角的 ×N 表示建议台数，单机并行表示每台一次能处理的配方份数。
4. 点击配平依据查看利用率和瓶颈。按 **E** 预览扩产，按 **B** 查看建造清单。
5. 按 **D** 查看产线图表。配方有多种可用原料时，添加前可搜索并选定原料，添加后可右键输入端口替换。

## 回退到指定版本

先把当前方案另存备份。退出游戏，换回下表对应的 JAR，并按需恢复同期的 `gtl-planner` 目录。旧版可能忽略新版字段。建议保留不同版本的方案副本。

也可以下载本仓库的主分支，在根目录用 PowerShell 运行下列命令。脚本仅下载到新目录并核对 SHA-256，不修改游戏目录。

```powershell
.\Get-PlannerRelease.ps1 -Version v0.10.1
.\Get-PlannerRelease.ps1 -Version v0.10.0 -IncludeSource
```

> **v0.1.0 仅供历史参考**。旧清单记录的 JAR 哈希以 76d035b1 开头，现存 JAR 以 865e2a54 开头。两者不同，旧清单对应的 JAR 未找到。本仓库标记的是现存文件的实测哈希。该版源码 ZIP 与旧清单一致。

| 版本与发布说明 | 主要变化 | 文件 |
|---|---|---|
| [v0.10.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.10.1) | 烧炼选机、耗电与并行修复 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.10.1/GTL-Planner-0.10.1-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.10.1/GTL-Planner-0.10.1-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.10.1/SHA256SUMS.txt) |
| [v0.10.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.10.0) | 画布框选、多选与整组移动 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.10.0/GTL-Planner-0.10.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.10.0/GTL-Planner-0.10.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.10.0/SHA256SUMS.txt) |
| [v0.9.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.9.0) | 整线优化、单台优先与工序耗电约束 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.9.0/GTL-Planner-0.9.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.9.0/GTL-Planner-0.9.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.9.0/SHA256SUMS.txt) |
| [v0.8.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.8.0) | 指定工序台数，自动推荐节电配仓 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.8.0/GTL-Planner-0.8.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.8.0/GTL-Planner-0.8.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.8.0/SHA256SUMS.txt) |
| [v0.7.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.7.1) | 方块转换、太空电梯模块与配平交互修复 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.7.1/GTL-Planner-0.7.1-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.7.1/GTL-Planner-0.7.1-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.7.1/SHA256SUMS.txt) |
| [v0.7.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.7.0) | 产线数据看板与可替代原料选择 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.7.0/GTL-Planner-0.7.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.7.0/GTL-Planner-0.7.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.7.0/SHA256SUMS.txt) |
| [v0.6.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.6.0) | 产能图表与多列菜单 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.6.0/GTL-Planner-0.6.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.6.0/GTL-Planner-0.6.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.6.0/SHA256SUMS.txt) |
| [v0.5.3](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.5.3) | 配置弹窗原地刷新 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.3/GTL-Planner-0.5.3-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.3/GTL-Planner-0.5.3-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.3/SHA256SUMS.txt) |
| [v0.5.2](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.5.2) | 双仓混装与维护耗时 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.2/GTL-Planner-0.5.2-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.2/GTL-Planner-0.5.2-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.2/SHA256SUMS.txt) |
| [v0.5.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.5.1) | 物料主干和局部聚焦 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.1/GTL-Planner-0.5.1-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.1/GTL-Planner-0.5.1-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.1/SHA256SUMS.txt) |
| [v0.5.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.5.0) | 结构配仓与直角走线 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.0/GTL-Planner-0.5.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.0/GTL-Planner-0.5.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.5.0/SHA256SUMS.txt) |
| [v0.4.2](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.4.2) | 当前世界配方同步 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.2/GTL-Planner-0.4.2-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.2/GTL-Planner-0.4.2-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.2/SHA256SUMS.txt) |
| [v0.4.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.4.1) | 扩产提速与订单检查 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.1/GTL-Planner-0.4.1-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.1/GTL-Planner-0.4.1-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.1/SHA256SUMS.txt) |
| [v0.4.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.4.0) | 既有产线智能扩产 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.0/GTL-Planner-0.4.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.0/GTL-Planner-0.4.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.4.0/SHA256SUMS.txt) |
| [v0.3.2](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.3.2) | 完整配方与界面缩放 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.2/GTL-Planner-0.3.2-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.2/GTL-Planner-0.3.2-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.2/SHA256SUMS.txt) |
| [v0.3.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.3.1) | 搜索分页和类别浏览 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.1/GTL-Planner-0.3.1-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.1/GTL-Planner-0.3.1-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.1/SHA256SUMS.txt) |
| [v0.3.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.3.0) | JEI风格配方与属性卡片 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.0/GTL-Planner-0.3.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.0/GTL-Planner-0.3.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.3.0/SHA256SUMS.txt) |
| [v0.2.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.2.1) | 主机方块图标 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.2.1/GTL-Planner-0.2.1-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.2.1/GTL-Planner-0.2.1-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.2.1/SHA256SUMS.txt) |
| [v0.2.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.2.0) | 配平依据与已建产能 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.2.0/GTL-Planner-0.2.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.2.0/GTL-Planner-0.2.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.2.0/SHA256SUMS.txt) |
| [v0.1.3](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.1.3) | 拉多X回流和机器计算 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.3/GTL-Planner-0.1.3-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.3/GTL-Planner-0.1.3-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.3/SHA256SUMS.txt) |
| [v0.1.2](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.1.2) | 大图配平与保存恢复 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.2/GTL-Planner-0.1.2-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.2/GTL-Planner-0.1.2-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.2/SHA256SUMS.txt) |
| [v0.1.1](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.1.1) | 仓室、线圈与AE2订单 | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.1/GTL-Planner-0.1.1-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.1/GTL-Planner-0.1.1-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.1/SHA256SUMS.txt) |
| [v0.1.0](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/tag/v0.1.0) | 初版历史归档（原始校验存在差异） | [JAR](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.0/GTL-Planner-0.1.0-forge-1.20.1.jar) · [源码 ZIP](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.0/GTL-Planner-0.1.0-source.zip) · [SHA-256](https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/v0.1.0/SHA256SUMS.txt) |

## 源码和版本管理

### 每次更新的发布流程

1. 每次更新（含补丁版）使用新版本号。完成测试、独立重建和本地归档，保留全部历史源码与发布包。
2. 将对应源码提交到本公开仓库，推送新的 `vX.Y.Z` 标签，更新主分支说明和下载索引。创建同名 GitHub Release，上传正式 JAR、原始源码 ZIP 和 `SHA256SUMS.txt`，附上测试结果及回退入口。
3. 重新拉取标签对照源码，检查公开下载并核验附件大小和 SHA-256。保留历史标签和附件，禁止覆盖旧版。
4. 测试和远端核验通过后，清理旧版可重建缓存与隔离测试副本，记录释放空间和保留文件的校验结果。保留各版源码、发布包、测试记录和最新版环境。核验未通过时暂停清理。

### 获取历史源码

本仓库按发行顺序，从 19 份已校验的历史源码 ZIP 导入逐版快照。每个版本对应同名 Git 标签，主分支额外维护下载索引与说明。保留原版文件名的 ZIP 在 Release 附件中，GitHub 自动生成的 Source code 压缩包具有不同打包元数据。

```bash
git clone https://github.com/sqsqSW1/GTL-Planner-Mod.git
cd GTL-Planner-Mod
git diff --stat v0.10.0 v0.10.1
git switch -c fix-0.10.0 v0.10.0
```

- 构建时设置 `GTL_INSTANCE` 指向本机整合包版本目录。请按[工程说明](docs/工程说明.md)准备 JDK、Node.js、Python、游戏依赖和运行库。构建脚本中的本机路径为历史示例。
- [下载校验索引](release-index.json)记录原始归档的字节数和 SHA-256。后续发行应增加新标签和 Release，保留旧附件与旧校验记录。
- 游戏本体、整合包、玩家存档、隔离测试世界和本地构建缓存需自行准备或生成。涉及第三方组件的声明见 [THIRD-PARTY.txt](resources/notices/THIRD-PARTY.txt) 和 [notices](resources/notices)。
