import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { allows } from "../../../../../core/restriction.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type AttackDefinition,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import type { Vigil } from "./unit.js";

function candidates(battle: BattleState, host: Vigil) {
    return all(battle)
        .filter(targeting.damage(host)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(host.position, resolveRange(host)));
}

interface Snapshot {
    readonly power: number;
    readonly attackHit: AttackHit;
}

export function targets(battle: BattleState, host: Ref<Vigil>) {
    return topK(candidates(battle, host.get(battle)!), 1, hatred(battle)).map(ref);
}

export function createShots(
    projectiles: readonly string[],
    beforeHit?: (
        battle: BattleState,
        source: Ref<Vigil>,
        target: Ref<Unit & Vitality>,
        attackHit: AttackHit,
    ) => BattleState,
): AttackDefinition<Vigil>["output"] {
    const launches = projectiles.map((key) =>
        singleTarget.create<Vigil, Snapshot>(
            { id: key, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
            (battle, host, target, snapshot) => {
                if (beforeHit) {
                    battle = beforeHit(battle, host, target, snapshot.attackHit);

                    if (!canReceiveHp(battle, target)) {
                        return battle;
                    }
                }

                const owner = host.get(battle);
                const request = damage.createRequest({
                    attackHit: snapshot.attackHit,
                    source: owner ? host : null,
                    target,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: owner ? resolveAttack(battle, owner) : snapshot.power },
                    },
                });

                return damage.deal(battle, request).state;
            },
        ),
    );

    return (battle, host, self) => {
        const snapshot = {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit: roundHit(self.state.round),
        };

        for (const launch of launches) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }

            battle = launch(battle, host, self.state.round.targets[0], snapshot);
        }

        return battle;
    };
}

export function createNormal() {
    const attack = createPrepared<{ readonly inSession: boolean }, object, Vigil>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { inSession: false } }),
        prepare(battle, host, self) {
            return {
                state: battle,
                value: {
                    targets: targets(battle, host),
                    data: {},
                    hitType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: self.state.inSession ? 0 : 1,
                        durationTicks: 30,
                        minScale: 0,
                        maxScale: null,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                    },
                },
            };
        },
        onStart(battle, host, self, action) {
            battle = actions.setState(battle, action, { inSession: true });

            return faceTarget(battle, host, self);
        },
        output: createShots(["projectile_chr_vigil"]),
        onEnd: (battle, _host, _self, action, end) =>
            end.type === "CANCELLED"
                ? actions.setState(battle, action, { inSession: false })
                : battle,
    });

    function select(battle: BattleState, self: Vigil, alternate: readonly string[] | null) {
        if (
            alternate === null &&
            allows(battle, { self, definition: attack }, self.action.restrictions) &&
            candidates(battle, self).some(() => true)
        ) {
            return { state: battle, value: [attack.id] };
        }

        const current = self.action.actions.get(attack)!;
        if (current.execution === null && current.state.inSession) {
            battle = actions.setState(battle, ref(current), { inSession: false });
        }

        return { state: battle, value: alternate ?? [] };
    }

    return { attack, select };
}
