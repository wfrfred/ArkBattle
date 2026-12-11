# E4-C · 主题敌人池 B 第29–40家族（2026-12-11）

范围 `act3autochess/V3_1_1`，18个题定ID：1385、1388 各两型，1389_2、1401_2、1403 两型、1404、1406、1409_2、1422 两型、1428、1429 两型、1431 两型。原表 revision `9a71210244df6a1db918b9637a43418c4727a5fd`。均为静态配置与所选原生普通路径证据，未运行游戏、未核 XLua。

- [tables.json](tables.json)：18 ID 的图鉴/DB、实际活动池与随队关系、1404 两项追加敌悬赏；59个非教学顶层关卡 + 1个 lookup + 36个子关卡。1422 普通型实际见47顶层关，275个 SPAWN action（主波与分支），均 level0/no override；其余17 ID 动态来源。活动公共 `/autoChessData/constData/enemyDataLevelId` 指向 lookup，不等于单独关卡出生；`1409_2` 与 `1429/_2` 在其中实际覆写 skill。未见原供暖器、掩体、源石污染地块的相关字符串引用；不能因此否定其他敌方私有标记生产者。1431_2 特殊敌权重0、仍有主题池及随队配置；不宣称每局都能生成。保存来源指纹与选择器。
- [config.json](config.json)：当前 manifest `26-11-27-15-08-30-14016618` 对应 Enemy 包 15/16（base）、projectiles c4ef20 与 Holder cb7c54（hot），329个选择组件，22实际模板依赖（其中3视觉模板只留链接、不保存事件动作）；字段类型解码保持 byte enum 数值。对象定位使用实际 Bundle、CAB/pathId、GameObject 层级、MonoScript、对象 SHA256。派生弹体涵盖 winbom/wingnt/winbab/gunsho/msnip/bdguad/lrwzrd 常规弹及四向光束、lrmzrd 旋转弹；无题定外敌主动召唤证据。
- **喷射罐/喷爆罐死亡寒冷**：BslimeTalent_1 真实绑定 e2c_cold 与 projectile_on_killed，Holder290 检查 SILENCED 后生成实际 winbom 半径1.55 地面 AoE 法伤；e2c_cold DB 别名（-30 ASPD、freeze=10）/Holder978 读真实 cold 或 freeze 且非 FROZEN 免疫时创建 e2c_freeze 并结束 cold；e2c_freeze 无法术抗性减益。此为 #20 的敌方冻结构成生产关联，不是灵知清洗消费者，已有 for-ally 状态组合处理主要行为。Holder3427→3426 供暖器熄灭需实际装置标记；本模式未见供暖器。
- **聚焦/棱镜魂灵残迹**：实际 LrwzrdRangedAttack -534714623900450752 / 2468017927891556628，四个方向 projectile key，_useOwnerDirection=0；配置不足以区分任意方向直线与四向束。定向 [native-types.json](native-types.json)、[native-methods.json](native-methods.json)、[native-tail.json](native-tail.json)：#93621 `DoCastOnTargets` 0x180f7d345..d3f8 取目标/自身 mapPosition；0x180f7d408..d4bc 按两轴绝对差决定离散方向（相等取横轴），0x180f7d4bc 仅 _useOwnerDirection(+0x2d0) 真才改取 faceDirection，d4e2..d4ff 四分支。方向键字段 +0x2b0/right、+0x2b8/left、+0x2c0/up、+0x2c8/down；例右向 0x180f7d731 读 Map.width，d763..d76a 取 width-1，d7e5..d7f5 保存自身另轴坐标构造端点；d93a 共用一次 _CreateProjectile。不是任意方向向目标连线，也不是双向同时产生。四个实际 LaserHitBehaviour 宽 .65，SimpleProjectile lifeTime 8、keepAlreadyHitTime 1。沿 existing axis BOX/range + 内容私有 Tick 命中账，不另计 #24。静态结论仅限此普通分支；近同点阈值常量不影响 Core 判定。
- **魂灵拾取/旋转**：1428 mark 与 1429/1431 的 AuraAbility + FilterBuffTargetValidator（同阵营地面、marker），Holder3564/3567：保有层数>=3 时退出，不吃涡流；否则增加一层并直接 InstantKill（skipReborn）；不是 ordinary HP 伤害。Holder3566 以输入魂数设 max_atk=atk_ladder×层数、每秒累积 atk_step 到 cap、更新 ATK（结束重置）；3565 清全部层数。这是私人 ATK Contribution，不是鼓舞排名。1431 Holder3563 每次实际放法术扣1魂、3562 记独立弹数并达3锁技能，旋转弹 activeBuff 为 Holder3561 命中后在源上减其弹数并解锁；实际 RotateAroundMovement+圆命中 .45、maxHit1、source invalid stop。已有 Projectile.onTick/update/remove、源 Ref 及内容计数可表达，不把 orbital class 变 Core。具体相位分布不追。
- 其他锚点：wingnt 两 mode、ON_SPELL_END 成功标记→ON_CAST_END Holder3416 切 melee；横纵两个 Box(3×1,1×3)；winbab 隐匿 raw9 被阻挡关闭；1403/1404/1409 CrossTileRange，直击弹由各自 FarthestPointMovement、SelectorHitBehaviour/BoomerHitBehaviour+实际过滤器，1404 active stun 别名；1406 Holder2554 event0/37 mark 及 PowerHit ON_SPELL_ON 清除，event2–3 期间 ATK+0.8；1409 Holder119 ON_TAKE_DAMAGE PHYSICAL_AND_MAGICAL one-minus 0.4、未阻挡 toggle；1422 Holder3583/3584 每0.5s查三污染 mark 切两种 combat 伤害类型，不能由主题标签推出隐匿或死亡污染弹。

## 复跑

从仓库根目录执行；更新客户端先重定位，禁止沿用本次 index/VA。

```sh
python docs/research/evidence/enemy-e4-c-20261211/extract.py --out /tmp/e4c-config-replay
export PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId"
export PYTHONDONTWRITEBYTECODE=1
python docs/research/evidence/enemy-e4-c-20261211/extract-native.py /tmp/e4c-native-replay
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e4-c-20261211
```

原生 entry .pdata 截断正常分支故另存 ordinary body 0x180f7d292..d951；直接调用别名 >100 个只保存计数/规范化 SHA256，指令与地址保留。读取配置使用 E1-B 已归档 helper 与 targeting-pipeline byte-preserving decoder；未改任何 gameplay 实现。
