# 斯卡蒂

## 支持范围

- `char_263_skadi`，支持合法养成、双天赋、S1–3、无模组及 DRE-X「往日残梦」`uniequip_003_skadi`、DRE-Y「潮湿的剑袋」`uniequip_002_skadi` 一至三级。
- [个人验收](../../../../../packages/battle/test/content/operators/guard/dreadnought/skadi.test.js) · [分支模组与攻击会话](README.md#分支验收)

## 关键机制与依据

- **深海掠食者**（天赋 1）由 [createRosterEffects](../../../../../packages/battle/src/content/operators/guard/dreadnought/skadi/talent.ts) 随编队安装，覆盖本账户有卡的己方 `abyssal` 干员，包含自己。通过 [Card 初始化](../../../../architecture/deployment.md#初始化快照) 同时作用于场下采样、已在场者及后加入的牌。斯卡蒂撤退后继续覆盖新部署者。Y2/3 同时提高攻击与生命，潜能 5 只提高攻击。[编队装配](../../../../architecture/content.md#具体单位的写法) · [斯卡蒂资料](https://prts.wiki/w/斯卡蒂)
- **迅捷出击**（天赋 2）把解锁后的 `respawn_time` 加到已含潜能的卡片冷却。X2/3 替换该值，潜能 3 配 X3 时为 36 秒。[部署](../../../../architecture/deployment.md)
- **迅捷打击·γ型**（`skcom_quickattack[3]`）手动开启，限时加攻和攻速，沿用普通攻击会话。
- **跃浪击**（`skchr_skadi_2`）入场被动加攻，读黑板 `duration` 定时，专三 30 秒。到期恢复普通形态，继续留场。
- **涌潮悲歌**（`skchr_skadi_3`）手动开启，限时增加攻防和生命上限。开始和结束保持生命比例，编队生命加成与技能相加，再应用 Y 的最终倍率。[生命上限](../../../../architecture/vitality.md)
- 普通、S2、S3 均绑定 MeleeAttack 与 ThreePartOneshotAnimation。首次起手 5 帧，正文 45 帧，第 26 帧输出。S2 和 S3 进出形态各重开会话。Y 在优先级 −3000 竞争。[Case 07](../../../../research/cases/07-action-timing-and-animation.md) · [Case 61](../../../../research/cases/61-dreadnought-block-and-sword.md)

## 取舍与未核实项

- 普通卡与编队效果分别装配，单独创建无卡单位不附带编队增益。攻击按项目固定 Tick 和会话缩放策略处理，收尾动画不额外占用行动时间。
