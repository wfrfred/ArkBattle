"""Replay selected standard abnormal identity and effect-provider excerpts."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys


MIRROR = Path("assets/arknights-game-data")
REVISION = "9a71210244df6a1db918b9637a43418c4727a5fd"
SELECTIONS = {
    "buff_table.json": (
        "silence", "disarmed_combat", "sleep", "sluggish", "sluggish[inf]",
        "fear", "palsy[stack]", "palsying", "palsy_trigger",
    ),
    "excel/crisis_v2_table.json": (
        "recalRuneData/seasons/recalRune_season_1/stages/level_recalrune_01-01/runes/enemy_patrt_5",
    ),
    "battle/buff_template_data.json": (
        "disarmed_combat/eventToActions/ON_BUFF_START",
        "fear_buff/eventToActions",
        "abnormal_buff[attracted]/eventToActions",
        "abnormal_buff[creator]/eventToActions/ON_BUFF_START/6/_succeedNodes/0/_buff",
        "glacus_s_2[normal]/eventToActions/ON_BUFF_FINISH/2/_buff",
        "palsy[stack]/eventToActions/ON_BUFF_TRIGGER",
        "palsy[stack]/eventToActions/ON_ABILITY_START",
        "palsy[stack]/eventToActions/ON_ABILITY_FINISH",
        "palsy_delay_trigger/eventToActions",
        "ep_break_sanity_enemy/eventToActions/ON_BUFF_START",
        "immune_common/eventToActions/ON_BUFF_START/0/_buff",
        "immune_by_respawn_cnt/eventToActions/ON_BUFF_START/0/_succeedNodes/1/_succeedNodes/10",
        "immune_by_respawn_cnt/eventToActions/ON_BUFF_START/0/_succeedNodes/1/_succeedNodes/12",
        "immune_by_respawn_cnt/eventToActions/ON_BUFF_START/0/_succeedNodes/1/_succeedNodes/20",
        "enemy_tjgly_dive/eventToActions/ON_BUFF_FINISH/0/_buff",
        "enemy_stmkgt_t[reborn_bomb]/eventToActions/ON_BUFF_TRIGGER/1/_buff",
    ),
}
def select(document, path):
    for part in path.split("/"):
        document = document[int(part)] if isinstance(document, list) else document[part]
    return document


def main():
    if len(sys.argv) != 2:
        raise SystemExit("usage: extract.py OUTPUT_JSON")
    revision = subprocess.check_output(["git", "-C", str(MIRROR), "rev-parse", "HEAD"], text=True).strip()
    if revision != REVISION:
        raise SystemExit(f"expected mirror revision {REVISION}, got {revision}")
    files = []
    for filename, selectors in SELECTIONS.items():
        source = MIRROR / "zh_CN/gamedata" / filename
        raw = source.read_bytes()
        data = json.loads(raw)
        files.append({
            "source": {
                "path": str(source),
                "sourceUrl": f"https://github.com/Kengxxiao/ArknightsGameData/blob/{revision}/zh_CN/gamedata/{filename}",
                "bytes": len(raw),
                "sha256": hashlib.sha256(raw).hexdigest(),
            },
            "result": {"/" + pointer: select(data, pointer) for pointer in selectors},
        })
    Path(sys.argv[1]).write_text(json.dumps({
        "provenance": {
            "scope": "Selected excerpts from repository-pinned third-party mirror, not installed Holder.",
            "revision": revision,
            "collectedOn": "2026-12-05",
        },
        "files": files,
    }, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
