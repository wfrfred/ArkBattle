import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { sample } from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { hasProfession } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { create, createRelease, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as timed from "../../../common/actions/timed.js";
import { hatred } from "../../../common/targeting.js";
import { launch } from "../armor-missile/launch.js";
import type { Parameters } from "./parameters.js";
import { summon } from "./swarm.js";
import type { SimulatedArmor } from "./unit.js";

export function targets(battle: BattleState, source: SimulatedArmor, radius: number) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));
}

function timing(durationTicks: number, offsetTicks: number) {
    return {
        type: "SCALED",
        beginTicks: 0,
        minScale: 0.1,
        maxScale: 1,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks }],
    } as const;
}

export function attack(radius: number) {
    return create<SimulatedArmor>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: timing(63, 20),
        select: (battle, host) =>
            sample(battle, targets(battle, host.get(battle)!, radius).map(ref), 1),
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const power = resolveAttack(battle, host.get(battle)!);
            const request = damage.createRequest({
                source: host,
                target,
                attackHit: roundHit(round),
                applyWay: "RANGED",
                parameters: { type: "ARTS", attack: { power } },
            });

            return damage.deal(battle, request).state;
        },
    });
}

export function barrage({ barrage, radius, missile }: Parameters) {
    const action = createRelease<object, object, SimulatedArmor>({
        id: barrage.id,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: barrage.cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: { data: {}, hitType: null, timing: timing(70, 37) },
        }),
        output(battle, host) {
            const candidates = targets(battle, host.get(battle)!, radius)
                .filter(hasProfession)
                .filter(
                    ({ definition }) =>
                        definition.profession.base !== "TRAP" &&
                        definition.profession.base !== "TOKEN",
                )
                .filter(hasOffense);
            const fallback = hatred(battle);
            const [target] = topK(
                candidates,
                1,
                (a, b) => resolveAttack(battle, b) - resolveAttack(battle, a) || fallback(a, b),
            );

            return target ? launch(battle, host, ref(target), missile) : battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(action, "BLOCK_START");
}

type Cast = Parameters["swarm"] | NonNullable<Parameters["revive"]>;

export function cast(skill: Cast) {
    const timing =
        skill.id === "2"
            ? ({
                  type: "FIXED",
                  durationTicks: 115,
                  triggers: [{ type: "SUMMON", offsetTicks: 64 }],
              } as const)
            : ({
                  type: "FIXED",
                  durationTicks: 133,
                  triggers: [{ type: "END", offsetTicks: 133 }],
              } as const);
    const action = timed.create<object, object, SimulatedArmor, "SUMMON" | "END">({
        id: skill.id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: skill.cooldownTicks },
        scalePeriod: null,
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: { round: {}, timing } }),
        onStart: timed.reportStart,
        onTrigger: (battle, host) => (skill.id === "2" ? summon(battle, host, skill) : battle),
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(action, "BLOCK_START");
}
