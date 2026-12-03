import type { State } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, update, type Unit } from "../../../../../core/unit/index.js";
import { damageCandidates } from "../../common/targeting.js";
import { slow } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Earthspirit } from "./unit.js";

interface Timers {
    readonly next: ReadonlyMap<Ref<Unit>, number>;
}

export function create(p: Parameters) {
    const s = p.skill;
    const base = { id: s.id, sp: s.sp, initialize: (state: State) => ({ state, value: {} }) };
    const activation = {
        trigger: "MANUAL" as const,
        cost: s.cost,
        requirement: s.cost,
        ignoreRestrictions: [],
    };
    if (s.type === "ATTACK_UP") {
        return {
            ...base,
            activation: {
                ...activation,
                initialize: () => ({
                    state: {},
                    duration: { type: "TIME", durationTicks: s.durationTicks },
                }),
                onStart: (battle, host) =>
                    update(
                        battle,
                        host,
                        setAttackContribution({
                            id: s.id,
                            group: null,
                            value: [modifier.create({ multiplier: s.attackBonus })],
                        }),
                    ),
                onEnd: (battle, host) => update(battle, host, removeAttackContribution(s.id)),
            },
        } satisfies skills.Definition<object, object, Earthspirit>;
    }

    const pulse: skills.ActivationCallback<object, Timers, Earthspirit> = (
        battle,
        host,
        active,
    ) => {
        const self = host.get(battle)!;

        const current = new Map<Ref<Unit>, number>();
        const due: Ref<Unit>[] = [];

        for (const unit of damageCandidates(battle, self)) {
            const target = ref(unit);
            const next = active.state.next.get(target) ?? battle.tick;
            if (battle.tick >= next) {
                due.push(target);
            }

            current.set(target, battle.tick >= next ? battle.tick + s.interval : next);
        }

        battle = skills.setActivationState(battle, ref(active), { next: current });

        for (const target of due) {
            if (
                host.get(battle)?.lifecycle !== "ACTIVE" ||
                ref(active).get(battle)?.lifecycle !== "ACTIVE"
            ) {
                break;
            }
            if (target.get(battle)?.lifecycle === "ACTIVE") {
                battle = slow(battle, host, target, {
                    type: "DURATION",
                    duration: p.slowTicks,
                    remaining: p.slowTicks,
                    rate: 1,
                });
            }
        }

        return battle;
    };

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: { next: new Map() },
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active, skill) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                const current = ref(active).get(battle);

                return current?.lifecycle === "ACTIVE" && host.get(battle)?.lifecycle === "ACTIVE"
                    ? pulse(battle, host, current, skill)
                    : battle;
            },
            onTick: pulse,
        },
    } satisfies skills.Definition<object, Timers, Earthspirit>;
}
