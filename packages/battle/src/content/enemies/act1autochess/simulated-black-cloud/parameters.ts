import { assertPositiveNumber, assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { denseArray, record } from "../../../../data/json.js";
import {
    assertPrefab,
    numeric,
    readSpData,
    readSkillBlackboard,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readFlyingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_9009_acfort";

export const grabOffsetTicks = 19;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const skills = denseArray(
        [...data.layers].reverse().find((layer) => layer.skills != null)?.skills,
        "enemy skills",
    );
    const grab = record(skills[0], "KillOthers");
    const fire = record(skills[1], "FireWeapon");
    const sp = readSpData(data);
    if (
        skills.length !== 2 ||
        grab.prefabKey !== "KillOthers" ||
        grab.spCost !== 0 ||
        grab.priority !== 0 ||
        fire.prefabKey !== "FireWeapon" ||
        fire.spCost !== 1 ||
        fire.priority !== 1 ||
        sp.spType !== "INCREASE_WITH_TIME" ||
        sp.increment !== 0 ||
        sp.maxSp !== 3
    ) {
        throw new TypeError("unsupported black cloud skills");
    }

    const capture = readSkillBlackboard(grab);
    const barrage = readSkillBlackboard(fire);
    const captureRadiusScale = value(capture, "range_radius");
    assertPositiveNumber(captureRadiusScale, "range_radius");
    const durationTicks = secondsToTicks(value(capture, "duration"));
    if (durationTicks < grabOffsetTicks) {
        throw new RangeError("KillOthers duration ends before the grab");
    }

    const gain = value(capture, "sp");
    assertPositiveSafeInteger(gain, "sp");
    const scale = value(barrage, "atk_scale");
    assertPositiveNumber(scale, "atk_scale");

    return {
        captureRadiusScale,
        durationTicks,
        gain,
        scale,
        initial: numeric(sp, "initSp"),
        capacity: sp.maxSp,
        grabInitial: secondsToTicks(numeric(grab, "initCooldown")),
        grabCooldown: secondsToTicks(numeric(grab, "cooldown")),
        fireInitial: secondsToTicks(numeric(fire, "initCooldown")),
        fireCooldown: secondsToTicks(numeric(fire, "cooldown")),
        id,
        rangeRadius: numeric(data.fields, "rangeRadius"),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;
