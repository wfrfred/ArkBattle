import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record } from "../../../../data/json.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readWalkingSpeed,
    readMassLevel,
    readActionAttributes,
    readTalentBlackboard,
    numeric,
} from "../../common/parameters.js";

export const enemyId = "enemy_10081_mpplai";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const layer = [...data.layers].reverse().find((entry) => entry.skills != null);
    const skills = denseArray(layer?.skills, "enemy skills");
    const names = ["ChangeToB", "ChangeToC", "ChangeToD"];
    if (
        skills.length !== names.length ||
        names.some((name, index) => {
            const skill = record(skills[index], name);

            return (
                skill.prefabKey !== name ||
                skill.spCost !== 0 ||
                skill.cooldown !== 0 ||
                skill.initCooldown !== 0
            );
        })
    ) {
        throw new TypeError("unsupported translation skills");
    }

    const board = readTalentBlackboard(data);
    const physicalHits = value(board, "Passive.phy_max_count");
    const artsHits = value(board, "Passive.magic_max_count");
    assertPositiveSafeInteger(physicalHits, "Passive.phy_max_count");
    assertPositiveSafeInteger(artsHits, "Passive.magic_max_count");

    function form(key: string) {
        return {
            maxHp: value(board, key + ".max_hp"),
            attack: value(board, key + ".atk"),
            defense: value(board, key + ".def"),
            resistance: value(board, key + ".magic_resistance"),
            speed: value(board, key + ".move_speed"),
            interval: value(board, key + ".base_attack_time"),
            mass: value(board, key + ".mass_level"),
        };
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        physicalHits,
        artsHits,
        rangeRadius: numeric(data.fields, "rangeRadius"),
        anger: value(board, "Mode_Fuchou_Anger.atk"),
        avenger: form("Mode_Fuchou_Passive"),
        ghost: form("Mode_Youling_Passive"),
        caster: form("Mode_Shushi_Passive"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
