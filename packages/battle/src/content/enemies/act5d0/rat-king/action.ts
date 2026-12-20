import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import {
    living,
    resolveMaxHp,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import {
    create as createAttack,
    createPrepared,
    faceTarget,
} from "../../../common/actions/attack.js";
import { begin } from "../../../common/projectiles/arrival-pulse.js";
import { launch } from "../../../common/projectiles/event.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { createSand } from "./projectile.js";

export function createNormal(rangeRadius: number) {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 70,
            triggers: [{ type: "RELEASE", offsetTicks: 41 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]),
        output: trackingOutput(
            { id: "projectile_mousek", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
            "ARTS",
        ),
    });
}

export function spellTargets(battle: BattleState, source: Unit & Host) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));
}

function maximum(target: Unit & Vitality) {
    return resolveMaxHp(target.definition.vitality, target.vitality);
}

export function createSpell(parameters: Parameters, id: "DriftSand" | "SandStorm") {
    const storm = id === "SandStorm";
    const spell = storm ? parameters.sandStorm : parameters.driftSand;
    const definition = createSand(parameters, id);

    return createPrepared<object, { position: WorldPosition }, Host>({
        id,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: spell.cooldownTicks },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const candidates = spellTargets(battle, host.get(battle)!);
            const target = topK(candidates, 1, (a, b) =>
                storm ? maximum(a) - maximum(b) : maximum(b) - maximum(a),
            )[0];
            if (!target) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: [ref(target)],
                    hitType: null,
                    timing: {
                        type: "FIXED",
                        durationTicks: storm ? 40 : 70,
                        triggers: [{ type: "RELEASE", offsetTicks: storm ? 20 : 59 }],
                    },
                    data: { position: target.position },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;
            const target = round.targets[0].get(battle);
            const position =
                target && living(target) && isPresent(target)
                    ? target.position
                    : round.data.position;
            const created = projectiles.initialize(battle, {
                definition,
                position,
                side: source.side.value,
                state: { source, window: begin(battle.tick, secondsToTicks(storm ? 15 : 10)) },
            });

            return launch(created.state, created.value, host);
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
