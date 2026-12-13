import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Change } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import type { Parameters } from "./parameters.js";
import type { Yu } from "./unit.js";

export const openingTicks = 48;

type Mode = Exclude<Parameters["skill"], { type: "S1" }>;

type Transition = (battle: BattleState, host: Ref<Yu>, active: skills.ActivationRef) => BattleState;

export function createMode<E extends object>(
    skill: Mode,
    normal: string,
    attack: string,
    options: {
        opening: actions.Definition<object, E, Yu>;
        activationOf: (state: E) => skills.ActivationRef;
        bonus: Change<Yu>;
        clear: Change<Yu>;
        onEnter?: Transition;
        onLeave?: Transition;
    },
) {
    const { id, sp, cost } = skill;
    const { opening, activationOf } = options;
    const start = compose(
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.maxHp })],
        }),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        options.bonus,
    );
    const end = compose(
        vitality.removeMaxHpContribution(id),
        offense.removeAttackContribution(id),
        options.clear,
    );

    // Both sequences continue after an interrupted opening. Only the mode spends the table duration.
    function enter(
        battle: BattleState,
        host: Ref<Yu>,
        active: skills.ActivationRef,
        elapsed: number,
    ) {
        if (
            active.get(battle)?.lifecycle !== "ACTIVE" ||
            host.get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        battle = skills.extendTime(battle, active, elapsed - openingTicks);

        return options.onEnter?.(battle, host, active) ?? battle;
    }

    const cast: actions.Definition<object, E, Yu> = {
        ...opening,
        onEnd: (battle, host, self) =>
            enter(battle, host, activationOf(self.state), battle.tick - self.startedAtTick),
    };
    const definition: skills.Definition<object, object, Yu> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks + openingTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = resetAttack(battle, host, attack);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(battle, host, start);
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE" || active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const started = actions.start(battle, ref(source.action.actions.get(cast)!));

                return started.value === null
                    ? enter(started.state, host, active, 0)
                    : started.state;
            },
            onEnd(battle, host, self) {
                const active = ref(self);
                battle = paidCast.cancel(battle, host, active, cast, activationOf, "MODE_CHANGED");
                battle = options.onLeave?.(battle, host, active) ?? battle;

                return resetAttack(update(battle, host, end), host, normal);
            },
        },
    };

    return { opening: cast, skill: definition };
}
