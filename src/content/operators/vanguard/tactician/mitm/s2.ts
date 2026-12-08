import type { State as BattleState } from "../../../../../core/battle/index.js";
import { dp } from "../../../../../core/battle/deployment/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { isLive, selfDestruct, type RallyPoint } from "../rally-point.js";
import { createNormal } from "./attack.js";
import type { Skill } from "./parameters.js";
import { defend } from "./summons/defense.js";
import { mainCar } from "./summons/query.js";
import type { Mitm } from "./unit.js";

interface State {
    readonly car: Ref<RallyPoint> | undefined;
    readonly nextDp: number;
}

export function createS2(
    skill: Extract<Skill, { type: "S2" }>,
    liveBlock: number,
    normal: { readonly id: string },
) {
    const attack = createNormal("mitm/s2-attack", 12);
    const opening = startup.create("mitm/s2-opening", 5);
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });

    function income(battle: BattleState, active: skills.Activation<State>) {
        let nextDp = active.state.nextDp;
        const deadline = Math.min(battle.tick, active.startedAtTick + skill.durationTicks);

        while (nextDp <= deadline) {
            battle = dp.modify(battle, skill.dp);
            nextDp += skill.intervalTicks;
        }

        return nextDp === active.state.nextDp
            ? battle
            : skills.setActivationState(battle, ref(active), { ...active.state, nextDp });
    }

    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: (battle) => ({
                state: { car: undefined, nextDp: battle.tick + skill.intervalTicks },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                const car = mainCar(battle, host);
                battle = skills.setActivationState(battle, ref(active), { ...active.state, car });
                battle = resetAttack(update(battle, host, bonus), host, attack);

                if (
                    car === undefined ||
                    !isLive(battle, car) ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                return defend(battle, car, skill.block - liveBlock, skill.defense);
            },
            onTick: (battle, _host, active) => income(battle, active),
            onEnd(battle, host, active, _skill, end) {
                if (end.type === "FINISHED") {
                    battle = income(battle, active);
                }

                battle = resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normal,
                );
                const car = active.state.car;

                return car !== undefined && host.get(battle)?.lifecycle === "ACTIVE"
                    ? selfDestruct(battle, car)
                    : battle;
            },
        },
    } satisfies skills.Definition<object, State, Mitm>;

    return { opening, attack, skill: definition };
}
