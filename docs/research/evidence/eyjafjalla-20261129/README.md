# 艾雅法拉取证批次

行为结论见[案例 40](../../cases/40-eyjafjalla.md)。本批检查原版术师的默认形态、普通战斗、三项技能及 CCR-X、CCR-Y 两套模组。干员表镜像固定为子模块提交 `17759cc8cdf37388414145d16262a3a06f3ab25e`；Windows 客户端以各项原件指纹为准。该批次是静态取证，未运行游戏或验证服务器热更新脚本。

- [攻击、二重咏唱与火山](actions/README.md)记录行动、动画事件、随机选敌和弹道运动的调用路径。
- [点燃](ignition/README.md)记录充能消耗、主目标减抗、范围伤害，以及弹道提前结束时的结算顺序。
- [炎息、乱火与模组](talents/README.md)记录天赋的接收对象、部署抽取和精英目标的技力回复。

[operator.json](operator.json) 保存角色根 GameObject 上的 Character、Transform 和 CircleCollider2D。共用同一个 GameObject 的三个对象给出部署与返费参数、本地缩放、碰撞原点及半径。可在仓库根目录提取对应序列化原件：

```sh
game='/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game'
bundle="$game/Arknights_Data/StreamingAssets/AB/Windows/charpack/char_180_amgoat.ab"
python3 .agents/skills/arkbattle-native-research/scripts/assets.py "$bundle" \
  --file CAB-7cd3804e89a63bd92d6250fce66a5d34 \
  --object=-9088785073334467613 --object=-1092176730563427357 --object=2614804307676939235 \
  --out .cache/native-research/eyjafjalla/character
```

养成复核以 `character_table.json` 的 `/char_180_amgoat` 为入口，沿 `skills[].skillId` 与各阶段 `rangeId` 查询技能、范围表。模组从 `uniequip_table.json` 的 `charEquip.char_180_amgoat` 定位，再查 `battle_equip_table.json` 的逐阶段特性与天赋覆写。`uniequip_001_amgoat` 是证章，两种战斗模组分别是 `uniequip_002_amgoat` 和 `uniequip_003_amgoat`。两种模组同为精二 60 级解锁，升到二、三级另需达到对应信赖门槛。当时测试使用同版表的[定向摘录](../operator-table-bindings-20261121/main-mode-units.json)；当前内容测试读取固定原表。
