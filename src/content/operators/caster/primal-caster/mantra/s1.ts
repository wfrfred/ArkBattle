import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { selectTargets, releaseArts } from "../attack.js";
import { timing, projectile, neuralHit, type Shot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Mantra } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const release = releaseArts<Mantra>(projectile);
    const launch = singleTarget.create<Mantra, Shot>(
        { ...projectile, id: "projectile_chr_mantra_s1", speedPerSecond: 10 },
        (battle, host, target, shot) => neuralHit(battle, host, target, shot, skill.scale, skill),
    );
    const prepare: replacement.ReplacementBehavior<object, object, Mantra>["prepare"] = (
        battle,
        host,
    ) => ({
        state: battle,
        value: {
            targets: selectTargets(battle, host.get(battle)!, 1),
            timing,
            data: {},
            hitType: "ARTS",
        },
    });

    return replacement.create<object, object, Mantra>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: {} }),
        skill,
        normal: {
            prepare,
            onStart: faceTarget,
            output: (battle, host, { state: { round } }) =>
                release(battle, host, round.targets[0], roundHit(round)),
        },
        enhanced: {
            prepare,
            onStart: faceTarget,
            hasTarget: (battle, source) => selectTargets(battle, source, 1).length > 0,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output: (battle, host, { state: { round } }) =>
                launch(battle, host, round.targets[0], {
                    power: resolveAttack(battle, host.get(battle)!),
                    attackHit: roundHit(round),
                }),
        },
    });
}
