import type { State as BattleState } from "../../../../../core/battle/index.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { forceDisarm } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../../core/unit/index.js";
import { create as attack } from "../../../../common/actions/attack.js";
import type { volley } from "../action.js";
import type { Angelina } from "./unit.js";

const beginTicks = 15;
const loopTicks = 14;
const releaseFrame = 7;
const idleMode: effects.Definition<object, units.Unit> = {
    id: "angelina/idle",
    group: null,
    initialize: () => ({}),
};
const idle = effects.composeEffect(idleMode, [forceDisarm]);

export function disarm(battle: BattleState, host: Ref<units.Unit>) {
    const current = host.get(battle);
    if (
        current?.lifecycle !== "ACTIVE" ||
        !skills.hasSkill(current) ||
        current.skill.activation?.lifecycle === "ACTIVE"
    ) {
        return battle;
    }

    return effects.install(battle, host, idle, {
        source: host,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

export const idleHooks = Hooks.empty().set(units.entered, {
    id: idle.id,
    priority: 0,
    invoke: (battle, self) => ({ state: disarm(battle, ref(self)), value: undefined }),
});

export function enterMode(
    battle: BattleState,
    host: Ref<Angelina>,
    activation: skills.ActivationRef,
    bonus: units.Change<Angelina>,
) {
    const previous = effects.forHost(battle, host).find((item) => item.definition === idle);
    if (previous !== undefined) {
        battle = effects.remove(battle, ref(previous));
    }

    return activation.get(battle)?.lifecycle === "ACTIVE"
        ? units.update(battle, host, bonus)
        : battle;
}

export function createLoop(id: string, { select, output }: ReturnType<typeof volley>) {
    const action = attack<Angelina>({
        id,
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing(battle, host) {
            const owner = host.get(battle)!;
            const elapsed = battle.tick - owner.skill.activation!.startedAtTick - beginTicks;
            const next =
                (releaseFrame - (elapsed % loopTicks) + loopTicks) % loopTicks || loopTicks;
            const durationTicks = Math.max(1, roundToEven(actions.resolveAttackPeriod(owner)));

            return {
                type: "FIXED",
                durationTicks,
                triggers: [{ type: "RELEASE", offsetTicks: Math.min(next, durationTicks) }],
            };
        },
        select,
        output,
    });

    return {
        definitions: [action],
        select(state: BattleState, self: Angelina) {
            const active = self.skill.activation;

            return {
                state,
                value:
                    active?.lifecycle === "ACTIVE" &&
                    state.tick >= active.startedAtTick + beginTicks
                        ? [action.id]
                        : [],
            };
        },
    };
}
