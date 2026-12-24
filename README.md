# GTL 产线规划器 Forge 0.1.2

目标为 GTL 1.4.5.5、Minecraft 1.20.1、Forge 47.4.16，游戏运行于 Java 21。进入世界后按 Ctrl + P。

- [本版改动、测量方法和验收边界](docs/v0.1.2.md)
- [安装、使用和回档](docs/使用与注意事项.md)
- [源码位置、构建和测试](docs/工程说明.md)
- [历史测试记录](docs/测试记录.md)和[后续优化计划](docs/后续优化计划.md)

本目录是独立版本工程。src 存放原生画布、JEI、AE2 和计算桥接，core 存放配平算法及方案管理，resources/data 存放离线配方和样例，tests 存放测试脚本。修改 core 后重跑 npm run bundle。源码压缩包不含测试世界、游戏依赖和 JAR。每次发布使用独立工程和独立发布目录。

客户端只需 GTL-Planner-0.1.2-forge-1.20.1.jar。不要把 work 下的测试 JAR 放进日常实例。
