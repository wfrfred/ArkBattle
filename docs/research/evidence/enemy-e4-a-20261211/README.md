# E4-A · 隐匿、冰冻与折射（2026-12-11）

卫戍协议 act3autochess/V3_1_1，非教学。范围固定 14 家族 / 22 ID：enemy_10031_cnvsld、enemy_10034_cnvsax、enemy_10042_prtrop/_2、enemy_10043_sailor、enemy_1009_lurker、enemy_1019_jshoot/_2、enemy_1043_zomsbr、enemy_1064_snsbr、enemy_1067_snslime/_2、enemy_1165_duhond/_2、enemy_1166_dusbr/_2、enemy_1168_dumage/_2、enemy_1169_duphlx/_2、enemy_1170_dushld/_2。另有实际关联盐坨子炮（非派生题定敌）。

- [tables.json](tables.json)：固定镜像 revision 9a71210244df6a1db918b9637a43418c4727a5fd。22 ID 图鉴、DB 和非教学活动引用（19 ID 主题池、8 ID 词条追加、19 ID 特殊敌/随队，去重21 ID）；基础冰爆源石虫仅 h07_07/h07_07_s 实际静态 SPAWN，level0/no overwrite，动作数分别4+4和5。扫描60份关卡 JSON（含 lookup）；对应模式 inactiveEnemyKey 无命中。保留盐坨子炮实际预定义、技能/天赋、关卡 rune、其它旧地图机制字符串负命中及两个 e2c 冷冻 DB aliases。
- [config.json](config.json)：当前 manifest 26-11-27-15-08-30-14016618 实际选择敌包 0/1/3/4/5/8/base_0、token包2、Projectile c4ef20、Holder cb7c54；267 个选区相关组件，20 个实际安装模板（含直接及派生），读取/解析错误0。保留对象 CAB+PathID/原始 SHA256/层级/脚本绑定；纯视觉省略，未绑定/技能条件保留用于判定实际模式。byte-preserving decoder 防止 common:928 enum 布尔化。Holder 复查按 templateIndex。附带同场炮选客及 release 标记证据，非把全装置实现纳入本批。未验证 XLua 或实机动态等级。
- 10031/10034：实际 Toggleable raw [9,15] 及 Holder1779 ON_ABNORMAL_FLAG_DIRTY。仍存父根时 INVISIBLE 免疫致真实派生 ALLY_TARGET_FREE 免疫；否则结束，不把失去隐匿（如阻挡切换）通通当免疫。10034 Holder1776 按有效 INVISIBLE 切模式；fire RangedAttack 669616586877178344 与 Lasso -6234265524198280136，keep target=true、split=true、maxHitTimes=-1、linkDuration3600/BB interval.5；参照已核 [E3-C 共同原生分支](../enemy-e3-c-20261211/README.md)，正 hit count 才建 splitter；CD Holder1807 按停用/结束显式结束/中断及恢复，不能仅凭技能表认固定持续。旧地图标记与狂欢环境未见卫戍实际生产者。普通隐形弩手两型、潜伏者、船工的阻挡破隐开关沿 [Case33](../../cases/33-targeting-and-targetable-pipeline.md)；宿主士兵仅 DB 恢复80，寻险水手自身无隐匿。
- 1067/_2：BslimeTalent_1 -358147770939111991 / 2521404118072984039；Holder290 ON_OWNER_KILLED 明示非沉默后发 projectile_snslime，5747726383600337030 可死亡后命中，CircleCollider1.65，HitBehaviour 8832362748152479878 地面敌对/ignoreCamouflage。2×ATK 物理 SPLASH、NONE applyWay，e2c_cold DB alias 10s（Holder978 非冻结免疫才由已有冷/冻转 e2c_freeze）；沿 [Case19](../../cases/19-effect-selection-and-immunity.md) 的真身份与同侧 e2c 转换。雪怪小队 1064 实绑 5227675782262411260、Holder142 event14 查询 TARGET 有效 FROZEN 后 atk_scale=1.5，非仅不可行动。
- 10042/_2：Holder3681 需 tile_sandrope/tile_sandrope_2 与前方 mode0，逐格动态改写 Holder3666、3665，撤除3661/3680；60关无相应地块，不把外模式桥强行接入。10043 Holder3698 周期.3s 读标记后移速 FINAL_SCALER2/EXTEND 1s。m10 有10条实际 trap_196_cnnon level1/skillIndex0 预定义（5种 branch BB，非运行时同时数量），DurbusAbility 1713350954125455844、Selector 4542108042165514724、Validator 7746202822822031844；同侧地面重量≤3/名额1，branch release，_buffsToReleasedPassenger 真正装 cnnon_t[release]、cnnon_projectile_arrive。10043 消耗 release 标记，该关联不等于派生敌出生；沿 [Case31](../../cases/31-route-operations-and-state.md) 的 Durbus 释放/路线重分配与现有 presence。 
- 1165/66/68/69/70 两级均为可沉默 enemy_refracting、+70 RES 普通属性项；方阵两级同 duphlx_mask +200 DEF 独立来源光环，不受沉默，不按级别单独分组。现有 silenceable、contactAura 和 attribute 贡献表达。没有实际新增 Core 契约；已知 #9/#20 生产/读取关联，不是独立缺口消费者。

## 复跑

从仓库根执行（本机相同镜像、manifest 版本；其他版本先重做定位，不沿用 PathID）。
```sh
python docs/research/evidence/enemy-e4-a-20261211/extract.py --out /tmp/e4a-config-replay
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e4-a-20261211
```
