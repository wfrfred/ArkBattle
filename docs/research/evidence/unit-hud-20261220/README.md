# 单位 HUD 证据批次 · 2026-12-20

对应[案例 115](../../cases/115-unit-hud.md)。调查记录基线为 ArkBattle `a00550e8`，Windows 基础包 `26-11-22-02-54-32-24526330`，热更新清单 `26-11-27-15-08-30-14016618`。静态方法来自本次调查的缓存，布局及单位字段已从原包复读。未运行客户端或验证热修复。

[selectors.json](selectors.json) 保留 names.json 中 DLL、metadata 的大小和 SHA-256，以及方法 JSON 的名称、索引、入口地址与数字片段中的关键指令。指令前缀为片段内从零开始的序号，省略行不连续，不能据摘录重建完整控制流。[archive.json](archive.json) 为归档清单。

## 配置选择与字段摘录

[布局读取脚本](layout.py)按 GameObject 和 Transform 父链还原节点，读取选定组件的字段。基础包相对 `Arknights_Data/StreamingAssets/AB/Windows`，热更包相对 `Arknights_Data/PersistentData/Bundles`。

| 来源 | SHA-256 |
| --- | --- |
| 基础 `battle/[pack]common.16e387.ab` | `636d33dc89cdff3d768cff1a54f5c2011bd314a333b99a271129d728742afa8a` |
| 基础 `arts/ui/[uc]battlecommon.8942c7.ab` | `6c28f707fe5747223fad83b7d82d5a62e1fb023eeeead1841aae972d0343e5f8` |
| 基础 `battle/enm_pfb_3.dbefef.ab` | `28f384794413ed525b94ce761a77078a4b3bd1cae7d040e3ca7a46a1694d0c91` |
| 热更 `battle/enm_pfb_2.a3c685.ab` | `d44027bac2d5d05423db8db44d8cbfdfb80efbeb7c3508a50e362beeb802e88f` |

| 检查位置 | 复核字段及取值 |
| --- | --- |
| panel_hud | UI → orthogonal_root → panel_root_scaler → group_dynamic → panel_hud。CanvasScaler 的 m_UiScaleMode=1、m_ReferenceResolution=(1920,1080)、m_ScreenMatchMode=0、m_MatchWidthOrHeight=0 |
| hud_unit/plugins | GridLayoutGroup 的 m_ChildAlignment=4、m_CellSize=(125,7)、m_Spacing=(0,0)，四边 padding 为 0。ContentSizeFitter 的 m_VerticalFit=2。子项依次为 SliderGroupA、SliderGroupB、normalPlugin，末项 m_IgnoreLayout=1 |
| 各滑条子树 | 取 hp_slider、sp_slider、sp_cast_slider、bullet_bar 的 m_SizeDelta、m_AnchoredPosition 及前景 fill 的 m_Color。RGBA 每通道乘 255 后取整。弹药另查 _gapFactor 和 fill 锚点，拉伸节点的尺寸差需结合父级读取 |
| char_skill_mark_panel/manual_skill_ready | UITweenSize 的 _from._size=(47,47)、_to._size=(100,100)，UITweenColor 从 #FFD900FF 到 #FFD90000，均为 _duration=0.5、_loop=−1。图标尺寸取子节点 mark_skill_ready |
| char_ep_slider、enemy_ep_slider | ep_slider 的 m_SizeDelta=(1,1)，m_LocalScale=(1.2,1.2,1.2)。读 ep_back、ep_center_color、fill_area/fill。干员另读 ep_icon，敌人另读 fill_back。主填充分别为 #FFFFFFFF、#D5D5D5FF，m_FillMethod=4、m_FillOrigin=2、m_FillClockwise=1 |
| 单位根组件 | char_208_melan、char_311_mudrok、char_180_amgoat、char_151_myrtle、enemy_10087_hlchgr 均为 _uiMountPoint=(FileID 0, PathID 0)、_unitHudOffset=(0,0)、_hudPluginReplacePairs=[] |

四个干员样本取自基础包 `charpack/char_<编号_代号>.*.ab`。圣堂剑士 `enemy_10087_hlchgr` 和两个射手 `enemy_10088_hlsnip`、`enemy_10088_hlsnip_2` 的 `_alwaysShowHp`、`_showSpAsBulletMode` 均为 1，`_alwaysHideHp` 为 0，`_hideBulletSpModes` 为空。另见[圣堂剑士配置](../enemy-e6-a-20261211/config.json#L17514)。

## 截图抽样

在用户提供的 1140 × 731 截图上取扫描行 y、闭区间 x、宽度和采样 RGB。干员为 286／570–670／101／70b1df，474／131–229／99／77c0e5，598／588–686／99／6fb5d9。敌人为 264／470–551／82／d96f4e，605／120–202／83／c4664b。从各采样点向左右各扫至多 63 px，各通道与中心差值须小于 39。图标间距按中心位置估读。未附原图，以上读数只能作比例旁证。

## 复核与复跑

在仓库根目录将 `GAME_ROOT` 指向含 `Arknights_Data` 的同版安装目录。前两条 Python 命令分别输出布局字段和重建清单。最后一条仅供日后在指纹匹配时复查敌方弹药分支，本次未执行。移除方法筛选可复查整批选择器，输出需在批次外。

```sh
scripts=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/unit-hud-20261220
python -B "$batch/layout.py" "$GAME_ROOT"
python -B "$scripts/archive.py" --batch "$batch"
uv run "$scripts/replay.py" "$batch" --game "$GAME_ROOT" --method 107838 --out /tmp/unit-hud-replay
```
