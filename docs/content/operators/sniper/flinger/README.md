# 投掷手（Flinger）

## 分支特性与一级模组

- 基础（已实现）：锁定地面目标，主段与独立余震分别在各自输出时查询落点附近的地面敌人并结算物伤；余震威力为攻击力的一半。原表 `char_1027_greyy2.attack@append_atk_scale=0.5`；迷迭香 `char_391_rosmon` 另用 `attack@times=2` 表达总段数，维什戴尔 `char_1035_wisdel` 的 `attack@enable_third_attack=0` 表达第三段开关。泰拉大陆调查团 `char_4077_palico` 不占部署数量且再部署极长，是未接入的个体例外。
- BOM-X（已实现承曦格雷伊变体）：增加一个独立余震输出，而非提高原余震倍率或延长作用时间。迷迭香 `uniequip_002_rosmon` 用 `attack@times=3`，承曦格雷伊及维什戴尔 `uniequip_002_greyy2`／`uniequip_002_wisdel` 用 `attack@enable_third_attack=1`；其它实例尚未接入，具体余震间隔和能力路径须另核。

## 共享程序与边界

- [targeting.ts](../../../../../src/content/operators/sniper/flinger/targeting.ts) 的 `selectTargets`、`areaTargets` 分离普通地面锁定与落点地面范围搜索；后者可忽略迷彩，仍检查其他受选限制，原目标不保底。
- [aftershock.ts](../../../../../src/content/operators/sniper/flinger/aftershock.ts) 的 `resolveAftershocks`、`launcher` 表达余震倍率和次数、发射与终止结算，以及每笔输出的附加行为接口。当前解析支持第三击开关，不解析迷迭香的总段数；各笔即时读取来源 ATK，来源注销用发射缓存。现实现用半径 0.9、抵达后 0.15s 独立重查，X 的两个余震同次 Stop 发生；提前普通 Stop 补派命中、消除不输出。依据[承曦格雷伊](greyy-the-lightningbearer.md)实际三组 HitBehaviour 和 [Case 17](../../../../research/cases/17-projectile-stop-and-termination.md)。
- [attack.ts](../../../../../src/content/operators/sniper/flinger/attack.ts) 的 `createNormal` 组合普通攻击时序、上述选敌及附加行为；已核弹道配置不预设为所有未接入变体的数值配方，技能专属区域及周期输出依各自能力处理。

## 已接入干员

- [承曦格雷伊](greyy-the-lightningbearer.md)（X）。

## 分支验收

- [L3 · flinger.test.js](../../../../../test/content/operators/sniper/flinger/flinger.test.js)：地面范围名单重查、主段与余震时间差、X 增加同次余震且不伤空中目标。
