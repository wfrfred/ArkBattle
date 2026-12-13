import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createPrepared, type ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as session from "../../../../common/actions/session.js";
import { configure, normalBehavior, prepare, slot, type Volley } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Greythroat } from "./unit.js";

const s2Timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    minScale: 0.1,
    maxScale: 1,
    triggers: [
        { type: "RELEASE", offsetTicks: 2 },
        { type: "OUTPUT", offsetTicks: 7 },
        { type: "OUTPUT", offsetTicks: 12 },
    ],
};

function createAttack() {
    const normal = normalBehavior<Volley>();

    return createPrepared<session.State, Volley, Greythroat>({
        ...slot,
        ...normal,
        prepare(battle, host, self) {
            const unit = host.get(battle)!;

            return unit.skill.activation === null
                ? normal.prepare(battle, host, self)
                : prepare(battle, unit, s2Timing, 1);
        },
    });
}

function reset(
    battle: BattleState,
    host: Ref<Greythroat>,
    attack: ReturnType<typeof createAttack>,
) {
    const current = host.get(battle)!;
    const normal = ref(current.action.actions.get(attack)!);
    battle = session.reset(battle, normal);

    return actions.clearCooldown(battle, normal);
}

function createSkill(
    s: Extract<Parameters["skill"], { type: "S2" }>,
    attack: ReturnType<typeof createAttack>,
) {
    return {
        id: s.id,
        sp: s.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    offense.setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier({ multiplier: s.attack })],
                    }),
                );
                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return reset(battle, host, attack);
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = update(battle, host, offense.removeAttackContribution(s.id));
                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return reset(battle, host, attack);
            },
        },
    } satisfies skills.Definition<object, object, Greythroat>;
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const attack = createAttack();

    return { action: configure(attack), skill: createSkill(skill, attack) };
}
