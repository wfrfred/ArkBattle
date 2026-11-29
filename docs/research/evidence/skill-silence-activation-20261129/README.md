# 干员普通技能发动与沉默

2026-11-29。补核此前干员普通技能发动是否受沉默限制，以及这一规则是否取决于 `BasicSkill._canSilenced`。当前客户端指纹与 [2026-11-17 技能调查](../skill-audit-20261117/lifecycle/README.md) 一致；原生文件身份及实际解码范围见各 JSON 的 provenance。

只核对普通 BasicSkill 静态 fallback；未执行客户端、未验证运行中的 XLua 覆盖或穷举专属强启入口。

| 文件 | 证据 |
| --- | --- |
| `owner-can-use-skill-entry.json`、`owner-can-use-skill-owner.json`、`owner-can-use-skill-policy.json` | BasicSkill.get_ownerCanUseSkill #73789 的连续 PE 区间；调用 ownerNotInAbnormalState，异常强启分支也明确拒绝 isSilenced |
| `owner-not-in-abnormal.json` | BasicSkill.get_ownerNotInAbnormalState，普通分支即 Entity.get_inAbnormalState 取反 |
| `in-abnormal-state.json` | Entity.get_inAbnormalState 普通分支读取有效异常 flag 0xc（SILENCED），命中返回真；其他异常判断不在本次扩大范围 |

关键区别：0x18099a8a5 调用 ownerNotInAbnormalState。0x180736887–0x1807368a3 读取 flag 12，命中即进入异常态返回真；0x18099a8eb–0x18099a983 的异常强启分支即使配置或宿主资格允许，仍要求非沉默。普通发动资格不读取 +0x26 的 `_canSilenced`，后者在既有 [BasicSkill.OnTick 与中断取证](../skill-start-presence-20261106/README.md) 中负责既有能力的中断检查。这不同于独立的 `SKILL_NOT_ACTIVATABLE`（静默）。

结论更新见 [Case 08](../../cases/08-action-eligibility-and-interruption.md#2-禁止启动与中断当前执行是两项规则)。

## 复跑

```sh
skill=.agents/skills/arkbattle-native-research
game='/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game'
work=.cache/native-research/skill-silence-activation-20261129
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --offline --locked "$skill/scripts/native.py" --game "$game" --out "$work/owner-can-use-skill-entry.json" disasm 73789
uv run --offline --locked "$skill/scripts/native.py" --game "$game" --out "$work/owner-can-use-skill-owner.json" disasm-at 0x18099a81f
uv run --offline --locked "$skill/scripts/native.py" --game "$game" --out "$work/owner-can-use-skill-policy.json" disasm-at 0x18099a8a0
uv run --offline --locked "$skill/scripts/native.py" --game "$game" --out "$work/owner-not-in-abnormal.json" disasm-at 0x18099aa70
uv run --offline --locked "$skill/scripts/native.py" --game "$game" --out "$work/in-abnormal-state.json" disasm-at 0x180736730
```
