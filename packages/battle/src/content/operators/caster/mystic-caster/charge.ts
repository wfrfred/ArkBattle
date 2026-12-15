import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import {
    createRelease,
    type SingleAttackTiming,
    type ReleaseCallbacks,
    type ReleaseState,
} from "../../../common/actions/attack.js";
import type { Operator } from "../../common/unit.js";

export interface Charge {
    readonly energy: number;
}

export interface ChargeStorage<H extends object, P extends Charge> extends Pick<
    ReleaseCallbacks<P, ReleaseState, H>,
    "onStart" | "afterOutput"
> {
    readonly initial: P;
    readonly gain: (unit: H, current: P) => P;
}

export const ordinaryStorage = {
    initial: { energy: 0 },
    gain: (_unit: Operator, { energy }: Charge) => ({ energy: energy + 1 }),
};

export function chargeAction<
    H extends Operator & actions.ActionCapability,
    P extends Charge = Charge,
>(
    id: string,
    maxEnergy: number,
    hasTarget: (battle: BattleState, host: H) => boolean,
    chargeTiming: (host: H) => SingleAttackTiming,
    storage: ChargeStorage<H, P>,
) {
    const { initial, gain, ...callbacks } = storage;

    return createRelease<P, object, H>({
        ...callbacks,
        id,
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: initial }),
        prepare(battle, host, action) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value:
                    action.state.energy >= maxEnergy || hasTarget(battle, unit)
                        ? null
                        : { hitType: null, timing: chargeTiming(unit), data: {} },
            };
        },
        output(battle, host, _self, action) {
            return actions.setState(
                battle,
                action,
                gain(host.get(battle)!, action.get(battle)!.state),
            );
        },
    });
}

export function selectPair(
    battle: BattleState,
    unit: actions.ActionCapability,
    attack: string,
    charge: string,
) {
    // An interrupted windup still spends the shared attack interval.
    const busy = unit.action.actions
        .values()
        .some((a) => a.execution !== null || a.cooldown.readyAtTick > battle.tick);

    return { state: battle, value: busy ? [] : [attack, charge] };
}

export function modePair(normal: string, active: string, charge: string) {
    return (battle: BattleState, unit: actions.ActionCapability & SkillCapability) =>
        selectPair(
            battle,
            unit,
            unit.skill.activation?.lifecycle === "ACTIVE" ? active : normal,
            charge,
        );
}

export function resetPair(battle: BattleState, host: Ref<Operator & actions.ActionCapability>) {
    battle = actions.cancelForUnit(
        battle,
        host,
        "MODE_CHANGED",
        (_battle, { definition }) => definition.normalAttack,
    );
    const unit = host.get(battle);
    if (unit !== undefined) {
        for (const action of unit.action.actions.values()) {
            if (action.definition.normalAttack) {
                battle = actions.clearCooldown(battle, ref(action));
            }
        }
    }

    return battle;
}
