import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    finish,
    resetCooldown,
    setState,
    type Definition,
} from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { launch } from "../../../common/projectiles/event.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { crossProjectile } from "./projectile.js";
import { reborn } from "./talent.js";
import type { Free } from "./unit.js";

export function createNormal(radius: number) {
    const fire = trackingOutput(
        { id: "projectile_enemy_xi", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        "ARTS",
    );
    const select = selectBlockerOrRangedTarget(radius, ["GROUND"]);

    return createPrepared<object, object, Free>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const targets = select(battle, host);

            return {
                state: targets.state,
                value: {
                    targets: targets.value,
                    hitType: "ARTS",
                    data: {},
                    variant: reborn(targets.state, host) ? "SECOND_PHASE" : "FIRST_PHASE",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 30,
                        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                },
            };
        },
        output(battle, host, self, action, index) {
            const double = reborn(battle, host);
            battle = fire(battle, host, self, action, index);

            return double && ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? fire(battle, host, self, action, index)
                : battle;
        },
    });
}

export function spellTargets(battle: BattleState, source: Free) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));
}

export function createMark({
    id,
    cooldownTicks,
}: Parameters["mark"]): Definition<{ readonly used: boolean }, object, Free> {
    return {
        id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: { used: false } }),
        prepare(state, host, action) {
            const ready =
                !action.state.used && spellTargets(state, host.get(state)!).some(() => true);

            return { state, value: ready ? {} : null };
        },
        onStart(battle, _host, self, action) {
            battle = setState(battle, action, { used: true });

            return finish(battle, ref(self));
        },
        onTick: (battle) => battle,
        onEnd: (battle, host) =>
            resetCooldown(battle, ref(host.get(battle)!.action.actions.get("normal-attack")!)),
    };
}

export function createCross({ cooldownTicks, multiplier }: Parameters["cross"]) {
    const definition = crossProjectile(multiplier);

    return createPrepared<object, readonly WorldPosition[], Free>({
        id: "CrossAttack",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const sorted = sort(spellTargets(battle, source), targeting.distance(source.position));
            const near = sorted[0];
            if (!near) {
                return { state: battle, value: null };
            }

            const second = reborn(battle, host);
            const targets =
                second && sorted.length > 1 ? [sorted[sorted.length - 1]!, near] : [near];

            return {
                state: battle,
                value: {
                    targets: targets.map(ref),
                    variant: second ? "SECOND_PHASE" : "FIRST_PHASE",
                    data: targets.map((target) => target.position),
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 40,
                        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const launcher = host.get(battle)!;
            const { round } = self.state;
            const state = {
                launcher,
                power: resolveAttack(battle, launcher),
                attackHit: roundHit(round),
            };

            for (const [index, reference] of round.targets.entries()) {
                const target = reference.get(battle);
                const position =
                    target && living(target) && isPresent(target)
                        ? target.position
                        : round.data[index]!;
                const created = projectiles.initialize(battle, {
                    definition,
                    position,
                    side: launcher.side.value,
                    state,
                });
                battle = launch(created.state, created.value, host);
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
