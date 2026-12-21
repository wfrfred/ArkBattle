import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import { pay } from "../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create, faceTarget } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlocker } from "../../common/targeting.js";
import { arenaSide, isOperator } from "../arena.js";
import { flood } from "../swarm-machine/summon.js";
import type { Parameters } from "./parameters.js";
import { bounce } from "./projectile.js";
import type { SimulatedMachine } from "./unit.js";

function opponents(battle: BattleState, owner: SimulatedMachine) {
    return all(battle)
        .filter(targeting.damage(owner)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));
}

export function normal({ enhanced }: Parameters) {
    const projectile = {
        id: "projectile_enemy_acfnc",
        speedPerSecond: 4,
        lifetimeTicks: secondsToTicks(10),
    };

    return create<SimulatedMachine>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 100,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 22 }],
        },
        onStart: faceTarget,
        select(battle, host) {
            const owner = host.get(battle)!;
            const targets = owner.blockable.relation
                ? selectBlocker(battle, owner)
                : topK(opponents(battle, owner), 1, hatred(battle)).map(ref);

            return { state: battle, value: targets };
        },
        output: enhanced ? bounce(enhanced) : trackingOutput(projectile, "PHYSICAL"),
    });
}

function capacity(unit: Unit) {
    return blocker.hasBlocker(unit)
        ? blocker.resolveCapacity(unit.definition.blocker, unit.blocker)
        : 0;
}

export function hasSquadTarget(battle: BattleState, owner: SimulatedMachine) {
    return opponents(battle, owner).some(
        (target) => isOperator(target) && arenaSide(battle, target.position) !== null,
    );
}

function squadTargets(battle: BattleState, owner: SimulatedMachine) {
    const candidates = opponents(battle, owner).filter(isOperator).toArray();
    const tie = hatred(battle);

    return (["LEFT", "RIGHT"] as const).flatMap((side) =>
        topK(
            candidates.filter((target) => arenaSide(battle, target.position) === side),
            1,
            (a, b) => capacity(b) - capacity(a) || tie(a, b),
        ).map(ref),
    );
}

export function endSkill(
    battle: BattleState,
    host: Ref<SimulatedMachine>,
    _self: actions.Execution,
    ability: Ref<actions.Action>,
) {
    const owner = host.get(battle);
    if (owner?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = actions.resetCooldown(battle, ability);

    return actions.resetCooldown(battle, ref(owner.action.actions.get("normal-attack")!));
}

export function squad({ cost, cooldownTicks }: Parameters["squad"]) {
    return create<SimulatedMachine>({
        id: "SommonSquad",
        normalAttack: false,
        applyWay: "NONE",
        hitType: null,
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 104,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 60 }],
        },
        onStart: faceTarget,
        select(battle, host) {
            const targets = squadTargets(battle, host.get(battle)!);
            if (!targets.length || !cost) {
                return { state: battle, value: targets };
            }

            const paid = pay(battle, host, cost);

            return { state: paid.state, value: paid.value.type === "APPLIED" ? targets : [] };
        },
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                const owner = host.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const unit = target.get(battle);
                if (unit && living(unit)) {
                    battle = flood(battle, owner, unit.position);
                }
            }

            return battle;
        },
        onEnd: endSkill,
    });
}
