import { blockerOf } from "../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { allows } from "../../../../../core/restriction.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type OutputCallback,
    type State,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import { isFriend } from "./summons/unit.js";
import type { Closure } from "./unit.js";

function candidates(battle: BattleState, source: Closure) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function skillTargets(
    battle: BattleState,
    source: Closure,
    count: number,
    borrowed: readonly ((target: Unit) => boolean)[],
) {
    const local = targeting.inRange(source.position, resolveRange(source));

    return topK(
        candidates(battle, source).filter((target) => {
            if (local(target) || borrowed.some((contains) => contains(target))) {
                return true;
            }

            const blocker = blockable.hasBlockable(target)
                ? blockerOf(battle, ref(target))?.get(battle)
                : undefined;

            return blocker !== undefined && isFriend(battle, ref(source), blocker);
        }),
        count,
        hatred(battle),
    ).map(ref);
}

export function trackingOutput(id: string): OutputCallback<object, State, Closure> {
    const launch = singleTarget.create<
        Closure,
        { readonly power: number; readonly attackHit: AttackHit }
    >(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const source = host.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: source === undefined ? null : host,
                    target,
                    attackHit: snapshot.attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power:
                                source === undefined
                                    ? snapshot.power
                                    : resolveAttack(battle, source),
                        },
                    },
                }),
            ).state;
        },
    );

    return (battle, host, self) => {
        const snapshot = {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit: roundHit(self.state.round),
        };

        for (const target of self.state.round.targets) {
            battle = launch(battle, host, target, snapshot);
        }

        return battle;
    };
}

export function createNormal() {
    function targets(battle: BattleState, source: Closure) {
        return candidates(battle, source).filter(
            targeting.inRange(source.position, resolveRange(source)),
        );
    }

    const attack = createPrepared<{ readonly inSession: boolean }, object, Closure>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: { inSession: false } }),
        prepare: (battle, host, self) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                data: {},
                targets: topK(targets(battle, host.get(battle)!), 1, hatred(battle)).map(ref),
                timing: {
                    type: "SCALED",
                    beginTicks: self.state.inSession ? 0 : 6,
                    durationTicks: 30,
                    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
                    minScale: 0,
                    maxScale: 1,
                },
            },
        }),
        onStart: (battle, host, self, action) =>
            faceTarget(actions.setState(battle, action, { inSession: true }), host, self),
        onEnd: (battle, _host, _self, action, end) =>
            end.type === "CANCELLED"
                ? actions.setState(battle, action, { inSession: false })
                : battle,
        output: trackingOutput("projectile_chr_closur"),
    });

    function select(battle: BattleState, self: Closure, replacement?: string) {
        const current = self.action.actions.get(attack)!;
        if (
            replacement === undefined &&
            targets(battle, self).some(() => true) &&
            allows(battle, { self, definition: attack }, self.action.restrictions)
        ) {
            return { state: battle, value: [attack.id] };
        }
        if (current.execution === null && current.state.inSession) {
            battle = actions.setState(battle, ref(current), { inSession: false });
        }

        return { state: battle, value: replacement === undefined ? [] : [replacement] };
    }

    return { attack, select };
}
