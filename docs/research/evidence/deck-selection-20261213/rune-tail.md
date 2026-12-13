# char_exclude 的筛选尾段

**N**　[native-rune-tail.json](native-rune-tail.json) 补 #87936 的普通静态分支。职业和部署位置通过后，仍有角色 ID 白／黑名单、#87941 群组、子职业排除等筛选。子职业排除表为空时从 0x180db1ff6 跳至 0x180db20ed，依次查 #87943 标签、#87944 阵营、#228324 玩家侧。#31766 未取得指定整数时跳过与角色 data +0x6c 的 UID 比较。最终在 0x180db21e3 调 #87942 检查高度并返回其结果。

**N／I**　#33522 构造器写 sideType=7、heightTypeMask=3，未写 playerSideMask。#87944 要求阵营位被包含，#228324 对零玩家侧掩码返回真。按 6-16 突袭原表未指定额外名单、空黑板及普通默认值推断，仍以该符文实际加载、普通角色入牌组且其余筛选通过为前提。未验证反序列化后全部取值、标签与高度检查的完整实现或实机编队。

复查使用项目技能的 native.py。先用 probe 对照 provenance.client，按 result 中 method.index 调 disasm，method 为 null 的两段用 disasm-at 0x180db1dfb 和 disasm-at 0x180db20ed。逐段比较 bytesSha256 和所列地址的指令，字段用 type Torappu.RuneData/Selector。哈希覆盖整个解码窗口，指令仅摘录所需分支。
