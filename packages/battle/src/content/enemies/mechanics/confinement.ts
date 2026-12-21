import type { State as BattleState } from "../../../core/battle/index.js";
import { assertNonnegativeNumber, assertPositiveSafeInteger } from "../../../core/common/assert.js";
import { create as modifier } from "../../../core/common/modifier.js";
import type { Ref } from "../../../core/common/ref.js";
import {
    forHost,
    install,
    remove,
    removeMatching,
    setState,
    type Definition,
} from "../../../core/effect/index.js";
import { isParalyzed } from "../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../core/hook.js";
import * as action from "../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    setAttackContribution,
    type Offense,
} from "../../../core/unit/capability/offense/index.js";
import { living, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../core/unit/index.js";
import { value, type Blackboard } from "../../../data/blackboard.js";
import { createBlockerAttack, type Attack, type MeleeTiming } from "../common/attack.js";

const id = "enemy/confinement";

type Prisoner = Unit & Sided & action.ActionCapability & Offense & Vitality;

export function readConfinement(board: Blackboard) {
    const attacks = value(board, "confinement.times");
    const speed = value(board, "confinement.attack_speed");
    const attackBonus = value(board, "liberty.atk");
    assertPositiveSafeInteger(attacks, "confinement.times");
    assertNonnegativeNumber(attackBonus, "liberty.atk");

    return { attacks, speed, attackBonus };
}

interface Confinement {
    readonly remaining: number;
}

export function confinementPhase(battle: BattleState, self: Unit) {
    const effect = forHost(battle, ref(self)).find(
        (entry) => entry.definition.id === id && entry.lifecycle === "ACTIVE",
    );

    if (!effect) {
        return "LIBERATED";
    }

    return (effect.state as Confinement).remaining === 1 ? "WARNING" : "CONFINED";
}

export function createPrisonerAttack(timing: MeleeTiming): Attack {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", timing);

    return {
        ...attack,
        prepare(battle, host, self) {
            const result = attack.prepare(battle, host, self);
            if (!result.value) {
                return result;
            }

            const variant = confinementPhase(result.state, host.get(result.state)!);

            return {
                state: result.state,
                value: { ...result.value, round: { ...result.value.round, variant } },
            };
        },
    };
}

export function liberate(battle: BattleState, host: Ref<Unit>): BattleState {
    return removeMatching(
        battle,
        host,
        (effect) => effect.definition.id === id && effect.lifecycle === "ACTIVE",
        "LIBERATED",
    );
}

export function libertyAttack(bonus: number) {
    return setAttackContribution({
        id: "enemy/liberty",
        group: null,
        value: [modifier({ multiplier: bonus })],
    });
}

export function confinement(
    { attacks, speed }: ReturnType<typeof readConfinement>,
    onLiberated: (battle: BattleState, host: Ref<Prisoner>) => BattleState,
): Hooks {
    const definition: Definition<Confinement, Prisoner> = {
        id,
        group: null,
        initialize: () => ({ remaining: attacks }),
        onEnable(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                compose(
                    action.setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ addition: speed })],
                    }),
                    setHook(action.beforeRelease, {
                        id,
                        priority: 0,
                        invoke(current, { source }) {
                            const { remaining } = reference.get(current)!.state;
                            // The warning listener (Holder 415) replaces the PALSY-gated counter.
                            if (remaining === 1) {
                                current = remove(current, reference, "LIBERATED");
                            } else if (!isParalyzed(current, source)) {
                                current = setState(current, reference, {
                                    remaining: remaining - 1,
                                });
                            }

                            return { state: current, value: undefined };
                        },
                    }),
                ),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(action.removeSpeedContribution(id), removeHook(action.beforeRelease, id)),
            ),
        onEnd: (battle, self, reason) =>
            reason === "LIBERATED" && self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                ? onLiberated(battle, self.ref.host)
                : battle,
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (living(self) && hasSide(self) && action.hasAction(self) && hasOffense(self)) {
                const host = ref(self);
                battle = install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
