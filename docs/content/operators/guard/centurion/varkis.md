# 摆渡人

## 支持范围

- `char_4166_varkis`，群攻近卫；两项技能、天赋及 Y 模组 `uniequip_002_varkis` 全部阶段、标准编队。普通攻击及 Y 高血物理减伤沿用分支机制。
- 验收：[摆渡人测试](../../../../../packages/battle/test/content/operators/guard/centurion/varkis.test.js)、[群攻近卫分支](../../../../../packages/battle/test/content/operators/guard/centurion/centurion.test.js)。

## 关键机制与依据

- **天赋·米诺斯增伤**：原生 `varkis_t1[minos_atk_up]` 绑定 ON_CALCULATE_DAMAGE。项目按同阵营、在场、具 Vitality 且带 `minos` GroupTag 的单位作用（原生米诺斯干员），逐笔伤害比较当前来源与目标的生命比例；目标不高于来源时乘攻击倍率。来源退场后清理，也覆盖后来成员。
- **S1 三连攻击**：普攻机会就绪且自身候选资格满足才发动，激活后按仇恨优先选择补足目标（普攻取原枚举顺序），再通知攻击开始；三段独立完整伤害，共用名单，不因失去目标而重新选择。Activation 随本轮执行结束，期间阻回。依据 MultiMeleeAttack 及[组件定位](../../../../research/evidence/operator-memo-bindings-20261208/varkis.md)。
- **S2 治疗与屏障**：每轮伤害前先且仅一次自疗，因此生命比例可能影响本轮天赋；技能内所有普通治疗的真实溢出（含自身及外来）转独立屏障，直接生命复原／自然回复不参与。屏障按当前 MaxHP 限额，技能外余额继续存在并衰减，再次开启沿用余额。依据 `varkis_s2[attack_add_hp]`、`varkis_s2[shield]`、`varkis_s2[shield_core]` 及 [PRTS](https://prts.wiki/w/摆渡人)，见[组件定位](../../../../research/evidence/operator-memo-bindings-20261208/varkis.md)。 10 Tick 未支付开场仍处于技能外模式，旧屏障继续衰减，不接受治疗溢出；实际施放成功后才改变屏障政策。见[开场补核](../../../../research/evidence/skill-begin-20261208/README.md)。

## 取舍与未核实项

- 原生通过临时 ES 向 BlockDamage 池转存；项目取实际 overflow（扣债务和已恢复 HP 后），使用标准 barrier，不另建 ES。溢出处理及屏障优先级 -1000。S2 独立普通及技能攻击 Action，根据 ACTIVE 激活选择；开启／结束取消旧执行并清除新模式的攻击冷却，保留开启预算。三段 S1 同 Tick 到期时依公共时序完整释放。
- Y 模组高血物理减伤由分支处理，原生 `varkis_e_002_trait` Holder 事件 10、优先级 0，见[接收配置](../../../../research/evidence/reception-stages-20261115/content/programs.json)。后续阶段独立替换天赋倍率。
