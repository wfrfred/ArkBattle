import type { State } from "../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { isUndead, undead } from "../../../../../core/effects/protection/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    lossCommitting,
    resolveMaxMinusHp,
} from "../../../../../core/unit/capability/vitality/index.js";
import { update, setHook, removeHook, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Target } from "../action.js";
import { friendlyAura, permanent, sanctuary } from "./aura.js";
import type { Parameters } from "./parameters.js";
import { enter } from "./talent.js";
import type { Silence } from "./unit.js";

const key = Symbol("silence-the-paradigmatic/activations");

export interface CardState {
    readonly [key]: number;
}

export function limited(
    base: cards.Definition<object, "UNIQUE">,
): cards.Definition<CardState, "UNIQUE"> {
    return { ...base, initialize: (state) => ({ state, value: { [key]: 0 } }) };
}

function paired(card: cards.Card): card is cards.Card<CardState, "UNIQUE"> {
    return key in card.state;
}
function usageCard(battle: State, host: Ref<Unit>) {
    const card = cardForUnit(battle, host)?.get(battle);

    return card && paired(card) ? card : null;
}

interface Rescue {
    readonly available: boolean;
}

function rescue(
    active: Ref<skills.Activation<Rescue>>,
    ticks: number,
): effects.Definition<object, Target> {
    return {
        id: "silence-the-paradigmatic/rescue",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const target = self.ref.host;

            return update(
                battle,
                target,
                setHook(lossCommitting, {
                    id: `@effect/${self.id}/rescue`,
                    priority: -1000,
                    invoke(battle, _context, pending) {
                        const activation = active.get(battle),
                            unit = target.get(battle);
                        if (
                            pending.hp > 0 ||
                            activation?.lifecycle !== "ACTIVE" ||
                            !activation.state.available ||
                            unit?.lifecycle !== "ACTIVE" ||
                            isUndead(battle, target)
                        ) {
                            return { state: battle, value: pending };
                        }

                        const maxDebt = resolveMaxMinusHp(unit.definition.vitality, unit.vitality);
                        battle = skills.setActivationState(battle, active, { available: false });
                        battle = effects.install(battle, target, undead, {
                            ...permanent,
                            source: active.host,
                            scopes: [],
                            expiration: effects.duration(ticks),
                        }).state;

                        // The new undead hook cannot join the ongoing loss commit.
                        return {
                            state: battle,
                            value: {
                                hp: 1,
                                minusHp:
                                    maxDebt > 0
                                        ? Math.min(pending.minusHp, Math.max(0, maxDebt - 1))
                                        : pending.minusHp,
                            },
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(lossCommitting, `@effect/${self.id}/rescue`)),
    };
}

export function createS3(
    p: Parameters,
    s: Extract<Parameters["skill"], { type: "S3" }>,
    startup: string,
): skills.Definition<{ uses: number }, Rescue, Silence> {
    return {
        id: s.id,
        sp: s.sp,
        onEnter: enter(p),
        initialize: (state) => ({ state, value: { uses: 0 } }),
        activation: {
            trigger: "MANUAL",
            startup,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            accepts: (battle, host, skill) =>
                (usageCard(battle, host)?.state[key] ?? skill.state.uses) < s.uses,
            initialize: () => ({
                state: { available: true },
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            operations: { STOP: (battle, _host, active) => skills.finish(battle, ref(active)) },
            onStart(battle, host, active, skill) {
                const card = usageCard(battle, host);
                battle = card
                    ? cards.setState(battle, ref(card), { [key]: card.state[key] + 1 })
                    : skills.setState(battle, skill, { uses: skill.get(battle)!.state.uses + 1 });
                battle = resetAttack(battle, host, "normal-heal");

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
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
                battle = sanctuary(battle, host, p.shelter!, s.scale);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return effects.install(
                    battle,
                    host,
                    friendlyAura(
                        "silence-the-paradigmatic/protocol",
                        rescue(ref(active), s.undeadTicks),
                        true,
                    ),
                    { ...permanent, source: host, scopes: [ref(active)] },
                ).state;
            },
            onEnd(battle, host) {
                battle = update(battle, host, offense.removeAttackContribution(s.id));
                battle = sanctuary(battle, host, p.shelter!, 1);

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };
}
