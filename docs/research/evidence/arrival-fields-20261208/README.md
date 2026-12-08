# 抵达活动窗口的命中、附着与施法占用（2026-12-08）

归档 2-C 的实际逻辑 Prefab 与固定原表选段。相关结论见 [Case 17](../../cases/17-projectile-stop-and-termination.md)；等待阶段的原生停止路径沿用 [2026-10-21 证据](../projectile-stop-20261021/README.md)，不重新保存旧指令。

## 证据与结论

[configuration.json](configuration.json) 的 Prefab 记录保留实际 Bundle 文件名、SerializedFile、PathID、层级、外部 MonoScript PPtr 和解出的类型身份；只投影相关字段，非整个对象 dump。原始缓存名与 SHA-256 记录在 provenance；归档时重新计算本机包指纹并对 25 个选择对象的字段及 MonoScript 身份逐一复查，和原缓存一致。原表固定 revision `9a71210244df6a1db918b9637a43418c4727a5fd`；表摘录保留精确路径与文件指纹。不将原表与二进制包假定为同次发布。

- **D：接触命中**。截云 S2 的 SimpleProjectile `-4022482673135318436` 保留命中历史 1s；MultiHitBehaviour `-1611150465618867620` 不限制抵达或停止后才检查，AdvancedMovement 的抵达延迟由内容黑板覆盖。结合原生命中路径，目标各自有再命中资格（I）。
- **D：统一脉冲**。承曦格雷伊 S2、Miss.Christine S2 分别使用 `-6297594645437317065`、`-1112745499180607790` 的 SelectorHitBehaviour，均为 hitPasserby=false、waitFirstPeriod=false、interval 黑板键。结合 Case 17 §5.2（I），抵达触发首次选择，后续统一周期重新选取，不是逐个目标的入场时钟。
- **D：接触附着**。锡人 S1/S2 采用 AuraHitBehaviour，onlyCheckHitWhenReachTarget=true；根 actionController 的 detachBuffsWhenTargetLeave、detachAllBuffsWhenStopped 均为 true，onlyAddBuffsToTargetOnce=false。自身 _buffs 为空不代表无附着：两个技能的实际发射能力 activeBuffs 含 `tinman_s_1[creator]`／`tinman_s_2[buff]`；前者在普通模式创建各目标的 `tinman_s_1[dot]`，后者本身有周期触发。相应 ON_BUFF_START/ON_BUFF_TRIGGER 链与周期字段已摘录。接触重新取得程序不同于统一周期脉冲（I）；AUTOCHESS 条件是模板真实分支，此处不外推该模式。
- **D：是否等待与场寿命分离**。截云、Miss.Christine 的 ProjectileToTileAbility 均 waitForProjectileInvalid=true、fireAttackFinishWhenProjectileInvalid=true，另有最短后摇；承曦格雷伊 RangedAttack 及锡人 S1/S2 两种发射能力则均不等待。上述逻辑对象根 stopWhenSourceInvalid=false、managedBySource=false。配置和已有停止语义支持活动场独立驻留（I），未穷尽取消、外部清弹或同帧结束时细节。
- **D：锡人 ALC-X**。ProjectileValidator `5375553344442643437` 仅核对同阵营、逻辑弹道、类型 1，onlySourceIsMe=false，且项目键过滤为空；同层 AddBuffViaProjectileAuraBehaviour `6102979240817243117` 实装恢复属性增益。S1/S2 逻辑根 projectileType=1。静态配置没有抵达限定，支持尚在飞行的合格炼金单元满足资格（I）；不声称已穷尽验证器的原生分支。

## Miss.Christine 麻痹震颤附着补证

[Case 19 §10](../../cases/19-effect-selection-and-immunity.md#10-麻痹震颤有效边沿) 的模板及有效旗标结论已有，不新增通用原生调查。此批附带实际天赋挂接：角色 Talents/1 的 AuraAbility `-211605380314858575` 带 `christ_t_1[damage]`，removeBuffWhenTargetLeave=true；TargetValidator `-4232068071321273423` 由该对象直接引用，目标为敌方。原表同名模板的 ON_ABNORMAL_FLAG_DIRTY 记录 isPalsyingCur/isPalsyingBef、检查 PALSYING 上升沿并结算元素输出。该配置是实际内容的见证（D），不新增对普通 flag dirty 派发的推断。

## 复查

[archive.json](archive.json) 登记保留文件与 Bundle 选择器。从仓库根目录执行，`game` 指原客户端安装根目录：

```sh
batch=docs/research/evidence/arrival-fields-20261208
python "$batch/replay_configuration.py" --game "$game" "$batch/configuration.json"
```

复查脚本复用已归档 [type tree 解码器](../targeting-pipeline-20261109/content/extract_content.py)，严格比较包指纹、CAB/PathID、字段投影和 MonoScript；原表逐文件核指纹并按原路径取值。它不依赖历史缓存文件，不覆盖历史证据。需要独立对象原始字节时，可用 skill 的 `assets.py "$bundle" --file "$serializedFile" --object "$pathId" --out /tmp/arrival-object`。两端技能等级的黑板样本只验证相关 binding，不代替完整技能数值表。未运行客户端或确认热修；项目用半开窗口、二维几何和 Tick 先后建模，不等于原生逐帧调度完全一致。
