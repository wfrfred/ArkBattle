import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { sort } from "../../../../../core/battle/deployment/deck/index.js";
import { install } from "../../../../../core/effect/index.js";
import { barrier } from "../../../../../core/effects/protection/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, update } from "../../../../../core/unit/index.js";
import * as paid from "../../../../common/actions/paid-cast.js";
import * as timed from "../../../../common/actions/timed.js";
import { recoverDp } from "../../dp.js";
import { changePrice, neighbor } from "./deck.js";
import type { Parameters } from "./parameters.js";
import { findEye } from "./summons/eye.js";
import type { SilverAsh } from "./unit.js";

const id = "silverash-the-reignfrost/s1-barrier";

function deploymentBarrier(amount: number): cards.UnitInitHook {
    const shield = barrier(amount);

    return {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (hasVitality(unit)) {
                battle = install(battle, ref(unit), shield, {
                    source: null,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    };
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const cast = timed.create<object, skills.ActivationRef, SilverAsh, "GRANT">({
        id: "silverash-the-reignfrost/s1",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 24 },
        scalePeriod: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle, host) => ({
            state: battle,
            value: {
                round: skills.ref(host.get(battle)!.skill.activation!),
                timing: {
                    type: "FIXED",
                    durationTicks: 30,
                    triggers: [{ type: "GRANT", offsetTicks: 14 }],
                },
            },
        }),
        onTrigger(battle, host, self) {
            if (self.state.round.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = recoverDp(battle, host, skill.dp);
            const anchor = findEye(battle, host);
            if (!anchor) {
                return battle;
            }

            const eye = cards.ref(anchor);
            const target = neighbor(battle, eye);
            if (!target) {
                return battle;
            }

            const source = host.get(battle)!;
            const amount =
                resolveMaxHp(source.definition.vitality, source.vitality) * skill.barrier;
            const card = cards.ref(target);
            battle = cards.setHook(battle, card, cards.unitInitHooks, deploymentBarrier(amount));
            battle = cards.setHook(battle, card, cards.beforeDeploy, {
                id,
                priority: 0,
                invoke(battle, { card }, input) {
                    battle = cards.removeHook(battle, card, cards.unitInitHooks, id);

                    return {
                        state: cards.removeHook(battle, card, cards.beforeDeploy, id),
                        value: input,
                    };
                },
            });

            battle = changePrice(battle, eye, card, { discount: skill.discount });

            return sort(battle, anchor.deployment);
        },
        onEnd: (battle, _host, self, _action, end) =>
            paid.endActivation(battle, self.state.round, end),
    });
    const definition: skills.Definition<object, object, SilverAsh> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter: (battle, host) =>
            update(
                battle,
                host,
                skills.removeRestriction("recoveryRestrictions", "@skill/active-recovery"),
            ),
        activation: {
            trigger: "AUTO",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host, self) =>
                paid.start(
                    actions.cancelForUnit(battle, host, "CAST"),
                    host,
                    skills.ref(self),
                    cast,
                    "CAST_FAILED",
                ),
            onEnd: (battle, host, self) =>
                paid.cancel(
                    battle,
                    host,
                    skills.ref(self),
                    cast,
                    (state) => state.round,
                    "CAST_ENDED",
                ),
        },
    };

    return { skill: definition, actions: [cast] };
}
