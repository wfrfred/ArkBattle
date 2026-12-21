import type { State as BattleState } from "../../../../core/battle/index.js";
import { beforeReceive } from "../../../../core/battle/resource/hp/damage/index.js";
import { cancel } from "../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import {
    blockFree,
    palsying,
    silenceableAction,
    stunImmunity,
} from "../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { perSecondToPerTick, TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import { setSpeedContribution } from "../../../../core/unit/capability/locomotion/index.js";
import { setAttackContribution } from "../../../../core/unit/capability/offense/index.js";
import { appear, disappear, isPresent } from "../../../../core/unit/capability/presence/index.js";
import { shiftable } from "../../../../core/unit/capability/shifting/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import type { Parameters } from "./parameters.js";
import type { TranslationSubstrate } from "./unit.js";

type Form = "AVENGER" | "GHOST" | "CASTER";

interface State {
    readonly physical: number;
    readonly arts: number;
    readonly form: Form | null;
    readonly next: Form | null;
}

const id = "translation-substrate/form";
const translationId = "translate";

export function currentForm(self: action.ActionCapability) {
    return (self.action.actions.get(translationId)!.state as State).form;
}

function addition(value: number) {
    return { id, group: null, value: [modifier({ addition: value })] };
}

export function transformation(parameters: Parameters) {
    const forms = {
        AVENGER: parameters.avenger,
        GHOST: parameters.ghost,
        CASTER: parameters.caster,
    };
    const change: action.Definition<State, { form: Form }, TranslationSubstrate> = {
        id: translationId,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: { physical: 0, arts: 0, form: null, next: null } }),
        prepare: (state, _host, self) => ({
            state,
            value: self.state.next === null ? null : { form: self.state.next },
        }),
        onStart(battle, host, self) {
            battle = reportAction(battle, self, 1, self.state.form);
            const options = {
                source: host,
                scopes: [ref(self)],
                enabled: true,
                resistable: false,
                durable: false,
            };
            battle = effects.install(battle, host, stunImmunity, {
                ...options,
                expiration: { type: "INFINITE" },
            }).state;

            return effects.install(battle, host, invincible, {
                ...options,
                expiration: effects.duration(150),
            }).state;
        },
        onTick: (battle, _host, self) =>
            battle.tick - self.startedAtTick >= 60 ? action.finish(battle, ref(self)) : battle,
        onEnd(battle, host, self, skill, end) {
            const unit = host.get(battle);
            if (unit?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const form = end.type === "FINISHED" ? self.state.form : null;
            battle = action.setState(battle, skill, {
                ...skill.get(battle)!.state,
                form,
                next: null,
            });

            if (form === null) {
                return battle;
            }

            const stats = forms[form];
            // The initial passive drops contact on detach even when B or D wins before blocking.
            battle = update(battle, host, disappear());

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = update(
                battle,
                host,
                compose(
                    appear(unit.position),
                    shiftable.removeRestriction(id),
                    vitality.setMaxHpContribution(addition(stats.maxHp)),
                    vitality.setContribution("defense", addition(stats.defense)),
                    vitality.setContribution("resistance", addition(stats.resistance)),
                    setAttackContribution(addition(stats.attack)),
                    setSpeedContribution(addition(perSecondToPerTick(stats.speed))),
                    action.setIntervalContribution(addition(stats.interval * TICKS_PER_SECOND)),
                    shiftable.setMassLevelContribution(addition(stats.mass)),
                ),
            );

            if (form === "GHOST") {
                return effects.install(battle, host, blockFree, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }
            if (form === "AVENGER") {
                return update(
                    battle,
                    host,
                    setAttackContribution({
                        id: "translation-substrate/anger",
                        group: null,
                        value: (_battle, self) =>
                            vitality.living(self) && vitality.hpRatio(self) <= 0.5
                                ? [modifier({ multiplier: parameters.anger })]
                                : [],
                    }),
                );
            }

            return battle;
        },
    };

    return silenceableAction(change, "BLOCK_START");
}

export function triggers(
    { physicalHits, artsHits }: Parameters,
    change: ReturnType<typeof transformation>,
) {
    function trigger(battle: BattleState, unit: Unit & action.ActionCapability, form: Form) {
        const ability = unit.action.actions.get(change)!;
        const skill = ref(ability);
        if (ability.state.form !== null || ability.state.next !== null) {
            return battle;
        }

        battle = action.setState(battle, skill, { ...ability.state, next: form });
        battle = effects.removeMatching(
            battle,
            ref(unit),
            (e) => e.definition.id === palsying.id,
            "TRIGGERED",
        );
        const started = action.start(battle, skill);
        if (started.value !== null) {
            return action.advance(started.state, started.value);
        }

        return skill.get(started.state) === undefined
            ? started.state
            : action.setState(started.state, skill, ability.state);
    }

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                return {
                    state: shiftable.hasShiftable(self)
                        ? update(
                              battle,
                              ref(self),
                              shiftable.setRestriction({
                                  id,
                                  group: null,
                                  value: { allows: () => false },
                              }),
                          )
                        : battle,
                    value: undefined,
                };
            },
        })
        .set(blockable.acquired, {
            id,
            priority: 0,
            invoke(battle, { host }) {
                const unit = host.get(battle);
                if (
                    unit !== undefined &&
                    unit.blockable.relation !== null &&
                    isPresent(unit) &&
                    action.hasAction(unit)
                ) {
                    battle = trigger(battle, unit, "GHOST");
                }

                return { state: battle, value: undefined };
            },
        })
        .set(beforeReceive, {
            id,
            priority: 0,
            invoke(battle, { request, basis, forbidden }, pending) {
                const unit = request.target.get(battle);
                if (unit === undefined || !action.hasAction(unit) || request.nature === "LOSS") {
                    return { state: battle, value: pending };
                }

                const ability = unit.action.actions.get(change)!;
                const current = ability.state;
                if (current.form !== null) {
                    return { state: battle, value: pending };
                }

                const value = cancel(pending, "UNHURTABLE", forbidden);
                if (current.next === null && (basis.type === "PHYSICAL" || basis.type === "ARTS")) {
                    const physical = basis.type === "PHYSICAL";
                    const key = physical ? "physical" : "arts";
                    const count = current[key] + 1;
                    battle = action.setState(battle, ref(ability), { ...current, [key]: count });

                    if (count >= (physical ? physicalHits : artsHits)) {
                        battle = trigger(
                            battle,
                            ref(unit).get(battle)!,
                            physical ? "AVENGER" : "CASTER",
                        );
                    }
                }

                return { state: battle, value };
            },
        });
}
