import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { normalBehavior } from "../attack.js";
import { timing } from "./attack.js";
import type { Parameters, S2 } from "./parameters.js";
import { supply, withdraw } from "./summons/instinct.js";
import { attachment } from "./talent.js";
import type { Tragodia } from "./unit.js";

export function createS2(skill: S2, pulse: Parameters["pulse"], normalId: string) {
    const opening = startup.create("tragodia/s2-startup", 10);
    const attach = attachment({ ...pulse, radius: skill.radius });
    const action = createPrepared<object, object, Tragodia>({
        id: "tragodia/delirium",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: {} }),
        ...normalBehavior(timing(27), attach),
    });
    const definition: skills.Definition<
        object,
        { readonly card: Ref<cards.Card> | null },
        Tragodia
    > = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: { card: null }, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                const activation = ref(self);
                battle = resetAttack(battle, host, action);

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    actions.setSpeedContribution({
                        id: skill.id,
                        group: null,
                        value: [modifier({ addition: skill.speed })],
                    }),
                );
                const { deployment } = host.get(battle)!.ownership;
                if (deployment === null) {
                    return battle;
                }

                const created = supply(battle, deployment, host, skill);
                battle = skills.setActivationState(created.state, activation, {
                    card: cards.ref(created.value),
                });

                return cards.add(battle, created.value);
            },
            onEnd(battle, host, self) {
                if (self.state.card !== null) {
                    battle = withdraw(battle, self.state.card);
                }

                return resetAttack(
                    update(battle, host, actions.removeSpeedContribution(skill.id)),
                    host,
                    normalId,
                );
            },
        },
    };

    return { action, opening, skill: definition };
}
