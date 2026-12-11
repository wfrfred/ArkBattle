# E1-A 已归档绑定的版本复核（2026-12-11）

仅复核 [E1-A](../enemy-e1-a-20261211/README.md) 所选的实际静态绑定与当前本机 manifest 是否一致，不重做机制或扩大选取范围。未运行客户端、未反编译，亦不证明线上 XLua 路径不变。

[comparison.json](comparison.json) 保留两个 manifest 的指纹和版本、逻辑选包键、对应条目、可用本地文件的指纹，以及按原 52 个 initialKeys 递归取到的完整 70 模板的一致性证明。选择方式与 [E2-B](../enemy-e2-b-20261211/README.md) 一致，使用其既有 holder reader，不另引解析实现。

- Base manifest `26-11-22-02-54-32-24526330`，当前 hot manifest `26-11-27-15-08-30-14016618`，均为 V080。选包以路径去掉内容哈希后缀为逻辑键（MonoScript .bin 以完整路径选取），各自唯一命中。
- E1-A 的五个 Prefab/Skill/Projectile/Token 包及 MonoScript 文件：当前 manifest 的 name/hash/md5/abSize 均与 base 相同；七个实际 base 文件（含 Holder）指纹均与归档来源相等。热更目录存在的 projectile、skill 包实物 SHA256 也与 base 相同。另外三个 Prefab/Token 包与 MonoScript 在热更目录没有独立文件，仅证实 manifest 同选，且归档 base 文件未变。不把下载体积 totalSize 的变化解释为对象差异；MonoScript manifest 的短 hash/md5 仅作条目标识。
- 当前 Holder 逻辑键 `config/buff_template_holder` 由 `53b453` 切换至 `cb7c54`，整体 bundle 及 Holder 对象 SHA256 均变化；同 CAB `CAB-7983df61b3ae63c96fb4e076fc3d80af`、PathID `6070581171229484677`。按原 52 initialKeys 对两者单独解析并递归展开：各 70 模板、缺失 0；归档 holder.json 与 base 重取全量相等，base/hot 所选 templates 列表全字段（含 templateIndex、原始 event 数、全部节点/动作）严格相等。两者规范化模板列表 SHA256 均为 `7bc850d4e9901f4f2132917339a68056189d916878d3f3725375f5ea42f645e7`。没有将整体 Holder 相等作为结论。

**影响：** E1-A 已选绑定及 70 模板没有版本差异，不改变 [Case109](../../cases/109-stronghold-enemy-mechanism-contracts.md) 已据此确定的事实。E1-A 的历史证据保留原 base 指纹；未闭合的消费／时序问题仍未闭合。本比较不涵盖其他 E1 批次。

## 复跑

仓库根目录执行；依赖 E1-A 已归档键、E2-B 已归档的 reader 及原记录中的本地客户端路径。客户端版本更换时不得套用旧指纹。

```sh
python docs/research/evidence/enemy-e1-version-audit-20261211/extract.py --out /tmp/e1-a-hot-audit.json
cmp /tmp/e1-a-hot-audit.json docs/research/evidence/enemy-e1-version-audit-20261211/comparison.json
python .agents/skills/arkbattle-native-research/scripts/archive.py --batch docs/research/evidence/enemy-e1-version-audit-20261211
```

脚本调用现有 holder reader 在临时目录重取两份完整模板，仅保存比较结果和所选键，不重复归档 70 模板。规范化 SHA256 对 `json.dumps(templates, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()` 计算。
