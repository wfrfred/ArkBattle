import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    hpRatio,
    hasVitality,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    update,
    setHook,
    removeHook,
    type Unit,
} from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type State =
    | { readonly type: "ATTACK" }
    | { readonly type: "SHELTER"; readonly effect: Ref<effects.Effect> | null };

export function bravery(talent: Parameters["bravery"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const id = "eunectes/bravery";
    const protection = shelter(talent.shelter);
    const definition: effects.Definition<State, Unit & Vitality> = {
        id,
        group: null,
        initialize: () => ({ type: "ATTACK" }),
        onEnable(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(sourceFormula, {
                    id,
                    priority: 0,
                    accepts(battle, { request }) {
                        const active = reference.get(battle);

                        return (
                            active?.lifecycle === "ACTIVE" &&
                            active.state.type === "ATTACK" &&
                            request.nature !== "LOSS"
                        );
                    },
                    invoke: (battle, _context, parameters) => ({
                        state: battle,
                        value: {
                            ...parameters,
                            attack: {
                                ...parameters.attack,
                                multiplier: parameters.attack.multiplier * talent.scale,
                            },
                        },
                    }),
                }),
            );
        },
        onTick(battle, self) {
            const host = self.ref.host;
            const reference = ref(self);
            const previous = self.state.type === "SHELTER" ? self.state.effect : null;
            if (hpRatio(host.get(battle)!) > talent.threshold) {
                if (self.state.type === "ATTACK") {
                    return battle;
                }

                battle = effects.setState(battle, reference, { type: "ATTACK" });

                return previous === null ? battle : effects.remove(battle, previous);
            }

            if (previous?.get(battle) !== undefined) {
                return battle;
            }

            if (self.state.type === "ATTACK") {
                battle = effects.setState(battle, reference, { type: "SHELTER", effect: null });
            }

            const installed = effects.install(battle, host, protection, {
                source: host,
                scopes: [reference],
                resistable: false,
                durable: false,
                enabled: true,
                expiration: { type: "INFINITE" },
            });
            if (installed.value === null) {
                return installed.state;
            }

            return reference.get(installed.state)?.lifecycle === "ACTIVE"
                ? effects.setState(installed.state, reference, {
                      type: "SHELTER",
                      effect: installed.value,
                  })
                : effects.remove(installed.state, installed.value);
        },
        onDisable(battle, self) {
            battle = update(battle, self.ref.host, removeHook(sourceFormula, id));
            const previous = self.state.type === "SHELTER" ? self.state.effect : null;
            battle = effects.setState(battle, ref(self), { type: "ATTACK" });

            return previous === null ? battle : effects.remove(battle, previous);
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (hasVitality(self)) {
                battle = effects.install(battle, ref(self), definition, {
                    source: ref(self),
                    scopes: [],
                    resistable: false,
                    durable: false,
                    enabled: true,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export function recovery(speed: number) {
    if (speed === 0) {
        return Hooks.empty();
    }

    const id = "eunectes/recovery";
    const bonus = skills.setSpContribution("recoverySpeed", {
        id,
        group: null,
        value: [modifier({ addition: speed })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: skills.hasSkill(self) ? update(battle, ref(self), bonus) : battle,
            value: undefined,
        }),
    });
}
