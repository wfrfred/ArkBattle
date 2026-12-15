import { create as modifier } from "../../../../../core/common/modifier.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { compose } from "../../../../../core/unit/index.js";
import { createAttack } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Blaze } from "./unit.js";

export function createNormal() {
    return createAttack<Blaze>({
        id: "normal-attack",
        maxTargets: 1,
        projectile: {
            id: "projectile_chr_blaze2",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });
}

export function attackMode(skill: Extract<Parameters["skill"], { type: "S2" | "S3" }>) {
    const { id } = skill;

    return {
        enter: compose(
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: skill.attack })],
            }),
            actions.setIntervalContribution({
                id,
                group: null,
                value: [modifier({ addition: skill.intervalTicks })],
            }),
            setTiles(skill.range),
        ),
        leave: (unit: Blaze) =>
            compose(
                offense.removeAttackContribution(id),
                actions.removeIntervalContribution(id),
                setTiles(unit.definition.range.tiles),
            ),
    };
}
