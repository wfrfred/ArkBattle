import { dp } from "../../../../../core/battle/deployment/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setState, type Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Poncirus } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart: (battle) => dp.modify(battle, skill.dp),
        },
    } satisfies Definition;
}

interface State {
    readonly used: boolean;
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: string,
    special: string,
) {
    const bonus = (attack: number, defense: number) =>
        compose(
            offense.setAttackContribution({
                id: skill.id,
                group: null,
                value: [modifier({ multiplier: attack })],
            }),
            vitality.setContribution("defense", {
                id: skill.id,
                group: null,
                value: [modifier({ multiplier: defense })],
            }),
        );
    const clear = compose(
        offense.removeAttackContribution(skill.id),
        vitality.removeContribution("defense", skill.id),
    );

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: { used: false } }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: (_battle, _host, self) => ({
                state: {},
                duration: self.state.used
                    ? { type: "INFINITE" }
                    : { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self, reference) {
                const permanent = self.duration.type === "INFINITE";
                battle = setState(battle, reference, { used: true });
                battle = dp.modify(battle, skill.dp);
                battle = update(
                    battle,
                    host,
                    permanent
                        ? bonus(skill.permanentAttack, skill.permanentDefense)
                        : bonus(skill.attack, skill.defense),
                );

                return resetAttack(battle, host, special);
            },
            onTick(battle, _host, self) {
                const elapsed = battle.tick - self.startedAtTick;

                return self.duration.type === "INFINITE" &&
                    elapsed > 0 &&
                    elapsed % skill.intervalTicks === 0
                    ? dp.modify(battle, skill.additionalDp)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies Definition<State, object, Poncirus>;
}
