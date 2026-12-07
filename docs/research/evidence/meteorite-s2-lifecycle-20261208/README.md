# 陨星 S2 等待与施法清弹（2026-12-08）

使用当次安装客户端的逻辑 Prefab 与静态 native fallback。未运行游戏或核实活跃 XLua 替换。文件指纹见 [prefabs.json](prefabs.json)、[native.json](native.json)。

- `skchr_meteo_2` 的实际 RangedAttack（PathID `-788081856324227852`）引用 `projectile_meteo_s2`，waitForProjectileInvalid=1，notClearProjectileWhenCastEnd=0，waitForAnimEndWhenProjectileInvalid=0，fireAttackFinishWhenProjectileInvalid=0，minPostDelayWhenProjectileInvalid=0。
- `RangedAttack.<OnWaitForPostDelay>d__51.MoveNext` #93875 的普通分支首先等待持有弹道失效（`0x180f9cdf6`），再读取缓存动画预算并减去经过的固定时间（`0x180f9cc06..0x180f9cc41`）；等待余量的分支在 `0x180f9cc97` 判断严格为正，成立才于 `0x180f9cca9` 进入有限等待，非正值不附加完整的另一段动作。
- `RangedAttack.OnCastEnd` #93849 在 `0x180f9a132`、`0x180f9a13b` 检查上述两个清理开关，调用清理虚槽。ClearProjectile #93850 的普通分支 `0x180f9914a` 直接调用 Projectile.Interrupt #73391，后者尾调 StopMe #73428 (`0x18096e019`)；并非 TryEliminate。
- 逻辑弹道 SimpleProjectile（PathID `-8422301808871121913`）alwaysHitTraceTargetInTheEnd=1，alwaysReachInTheEnd=0；同一 GameObject 的 HitBehaviour（`8989121804386655239`）onlyCheckHitWhenReachTarget=1、onlyCheckHitWhenStop=0。因此普通清理未到达的弹道只尝试原目标保底，而不补派 Reached 或停止范围命中。StopMe 同步终结；OnProjectileStop #73416 在 `0x18096ee2b` 排除 eliminated，再按配置于 `0x18096ee62` 调 _DealHitTraceTarget #73430；其目标资格与一次尝试标志沿用[案例 17](../../cases/17-projectile-stop-and-termination.md)，成功时直接进入 DealHitTarget (`0x180971056`)。HitBehaviour.OnProjectileStop #89174 的 `0x180e09191..0x180e0919e` 检查被消除、停止命中开关。
- 根弹道寿命为 10 秒。Projectile.OnTick #73397 的 [普通续段](native-branches.json) 在 `0x18096f3c6` 检查达到寿命，普通可结束分支调用 StopMe 于 `0x18096f496`，故同样保留原目标保底。未推广到其他部分具有额外终结政策的弹道。
- S2 逻辑弹道运动组件（`-5069836470354420729`）配置速度 8、无抵达后延迟。同包普通逻辑炮弹（`8887406031595585558`）和 S1（`2377813011699168137`）运动组件配置同值。ArkBattle 保留二维运动模型，三者共享已核实速度，因为 S2 的飞行时间直接影响施法占位。

复查：从仓库根目录运行，`$game` 指向同版本客户端安装目录。

```sh
tools=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/meteorite-s2-lifecycle-20261208
out=.cache/native-research/meteorite-s2-lifecycle
mkdir -p "$out"
python "$batch/extract_prefabs.py" --game "$game" --out "$out/prefabs.json"
uv run --locked "$tools/native.py" --game "$game" --out "$out/native.json" disasm 73391 73416 73428 73430 73529 73531 89174 93849 93850 93875
uv run --locked "$tools/native.py" --game "$game" --out "$out/expiry-entry.json" disasm 73397
uv run --locked "$tools/native.py" --game "$game" --out "$out/expiry-branch.json" disasm-at 0x18096f228
uv run --locked "$tools/native.py" --game "$game" --out "$out/clear-branch.json" disasm-at 0x180f99097
uv run --locked "$tools/native.py" --game "$game" --out "$out/wait-start.json" disasm-at 0x180f9cd5a
uv run --locked "$tools/native.py" --game "$game" --out "$out/wait-budget.json" disasm-at 0x180f9cbf1
uv run --locked "$tools/native.py" --game "$game" --out "$out/wait-tail.json" disasm-at 0x180f9cc4e
```
