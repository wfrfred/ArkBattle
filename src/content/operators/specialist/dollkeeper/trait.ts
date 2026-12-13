import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import * as effects from "../../../../core/effect/index.js";
import {
    blockSkillActivation,
    blockSpRecovery,
    stunImmunity,
    frozenImmunity,
    sleepImmunity,
} from "../../../../core/effects/abnormal/index.js";
import {
    healFree,
    invincible,
    isUndead,
    undead,
} from "../../../../core/effects/protection/index.js";
import { allyUntargetable } from "../../../../core/effects/visibility.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { hasRange, setTiles, type Range } from "../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";

type Dollkeeper = Unit &
    vitality.Vitality &
    offense.Offense &
    Blocker &
    Range &
    actions.ActionCapability &
    skills.SkillCapability &
    Sided &
    Targetable;

export type Phase = "BODY" | "ENTERING" | "DOLL" | "RETURNING";

interface State {
    readonly phase: Phase;
    readonly since: number;
    readonly committed: boolean;
    readonly recovered: boolean;
    readonly released: boolean;
    readonly guard: Ref<effects.Effect> | null;
    readonly persistent: readonly Ref<effects.Effect>[];
    readonly transition: readonly Ref<effects.Effect>[];
}

type Manager = effects.Effect<State, Dollkeeper>;

type ManagerRef = Ref<Manager>;

const id = "dollkeeper/form";
const blocked = { id, group: null, value: { allows: () => false } };

function isManager(effect: effects.Effect): effect is Manager {
    return effect.definition.id === id;
}

export function phase(battle: BattleState, host: Ref<Unit>): Phase {
    return effects.forHost(battle, host).find(isManager)?.state.phase ?? "BODY";
}

interface Parameters {
    readonly durationTicks: number;
    readonly range: readonly TilePosition[];
    readonly attackBonus: number;
    readonly maxHpBonus: number;
    readonly onForm?: (
        battle: BattleState,
        host: Ref<Dollkeeper>,
        form: "DOLL" | "BODY",
    ) => BattleState;
    readonly enterTicks: number;
    readonly returnTicks: number;
    readonly appearance: {
        readonly offsetTicks: number;
        readonly release: (battle: BattleState, host: Ref<Dollkeeper>) => BattleState;
    } | null;
}

function installProtection(
    battle: BattleState,
    self: Manager,
    definitions: readonly effects.Definition<object, Dollkeeper>[],
    field: "persistent" | "transition",
): BattleState {
    const reference = effects.ref(self);

    for (const definition of definitions) {
        const current = reference.get(battle);
        if (current === undefined || self.ref.host.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        const result = effects.install(battle, self.ref.host, definition, {
            source: self.ref.host,
            scopes: [reference],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable: false,
            resistable: false,
        });
        battle = result.state;
        const latest = reference.get(battle);
        if (result.value !== null && latest !== undefined) {
            battle = effects.setState(battle, reference, {
                ...latest.state,
                [field]: [...latest.state[field], result.value],
            });
        }
    }

    return battle;
}

function clear(battle: BattleState, self: Manager): BattleState {
    const keep = [self.state.guard, ...self.state.persistent, ...self.state.transition];

    return effects.clear(battle, self.ref.host, (effect) => keep.includes(effects.ref(effect)));
}

function stop(battle: BattleState, reference: ManagerRef): BattleState {
    const self = reference.get(battle);
    if (self === undefined) {
        return battle;
    }

    const host = self.ref.host;
    battle = effects.setState(battle, reference, { ...self.state, committed: true });
    battle = installProtection(
        battle,
        self,
        [invincible, allyUntargetable, healFree, stunImmunity, frozenImmunity, sleepImmunity],
        "transition",
    );

    if (self.state.phase === "ENTERING") {
        battle = installProtection(
            battle,
            self,
            [blockSkillActivation, blockSpRecovery],
            "persistent",
        );
    }

    if (host.get(battle)?.lifecycle !== "ACTIVE" || reference.get(battle) === undefined) {
        return battle;
    }

    battle = update(
        battle,
        host,
        compose(
            actions.setRestriction(blocked),
            blocker.setCapacityContribution({ id, group: null, value: [{ type: "ZERO" }] }),
        ),
    );
    const prepared = reference.get(battle);
    if (prepared === undefined || host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = clear(battle, prepared);
    const current = host.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    if (current.skill.activation?.lifecycle === "ACTIVE") {
        battle = skills.cancel(battle, skills.ref(current.skill.activation), "MODE_CHANGED");
    }

    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const active = host.get(battle);
    if (active?.lifecycle !== "ACTIVE") {
        return battle;
    }

    if (skills.hasSp(active)) {
        battle = skills.modify(battle, host, -active.skill.sp.value, true).state;
    }

    return skills.resetRecovery(battle, host);
}

function begin(battle: BattleState, self: Manager, phase: "ENTERING" | "RETURNING"): BattleState {
    const reference = effects.ref(self);
    battle = effects.setState(battle, reference, {
        ...self.state,
        phase,
        since: battle.tick,
        committed: false,
        recovered: false,
        released: false,
    });

    // Only the HP clamp guard precedes the loss report; installing other effects may reconcile existing effects.
    const result = effects.install(battle, self.ref.host, undead, {
        source: self.ref.host,
        scopes: [reference],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    });
    const latest = reference.get(result.state);

    return latest === undefined
        ? result.state
        : effects.setState(result.state, reference, {
              ...latest.state,
              guard: result.value,
          });
}

export function enterDoll(battle: BattleState, host: Ref<Unit>): BattleState {
    const self = effects.forHost(battle, host).find(isManager);
    if (
        self?.lifecycle !== "ACTIVE" ||
        self.state.phase !== "BODY" ||
        host.get(battle)?.lifecycle !== "ACTIVE"
    ) {
        return battle;
    }

    const reference = effects.ref(self);
    battle = begin(battle, self, "ENTERING");

    return reference.get(battle)?.state.committed === false ? stop(battle, reference) : battle;
}

function recover(battle: BattleState, self: Manager): BattleState {
    const host = self.ref.host;
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = effects.setState(battle, effects.ref(self), { ...self.state, recovered: true });

    return vitality.increaseHp(
        battle,
        host,
        vitality.resolveMaxHp(unit.definition.vitality, unit.vitality) +
            unit.vitality.health.minusHp,
    ).state;
}

function complete(battle: BattleState, self: Manager, parameters: Parameters): BattleState {
    const host = self.ref.host;
    const reference = effects.ref(self);
    battle = clear(battle, self);
    const current = reference.get(battle);
    if (current === undefined || host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const doll = current.state.phase === "ENTERING";
    const removals = doll
        ? current.state.transition
        : [...current.state.transition, ...current.state.persistent];

    for (const protection of removals) {
        battle = effects.remove(battle, protection);
    }

    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = update(
        battle,
        host,
        compose(
            actions.removeRestriction(id),
            setTiles(doll ? parameters.range : unit.definition.range.tiles),
            doll
                ? offense.setAttackContribution({
                      id,
                      group: null,
                      value: [modifier({ multiplier: parameters.attackBonus })],
                  })
                : offense.removeAttackContribution(id),
            doll && parameters.maxHpBonus !== 0
                ? vitality.setMaxHpContribution({
                      id,
                      group: null,
                      value: [modifier({ multiplier: parameters.maxHpBonus })],
                  })
                : vitality.removeMaxHpContribution(id),
            doll
                ? blocker.setCapacityContribution({ id, group: null, value: [{ type: "ZERO" }] })
                : blocker.removeCapacityContribution(id),
        ),
    );

    for (const action of host.get(battle)?.action.actions.values() ?? []) {
        battle = actions.clearCooldown(battle, actions.ref(action));
    }

    if (!doll) {
        battle = skills.resetRecovery(battle, host);
    }

    const latest = reference.get(battle);
    if (latest === undefined || host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = effects.setState(battle, reference, {
        ...latest.state,
        phase: doll ? "DOLL" : "BODY",
        since: battle.tick,
        guard: null,
        transition: [],
        persistent: doll ? latest.state.persistent : [],
    });

    if (latest.state.guard !== null) {
        battle = effects.remove(battle, latest.state.guard);
    }

    const form = doll ? "DOLL" : "BODY";
    const ready = reference.get(battle);

    return ready?.lifecycle === "ACTIVE" &&
        ready.state.phase === form &&
        host.get(battle)?.lifecycle === "ACTIVE"
        ? (parameters.onForm?.(battle, host, form) ?? battle)
        : battle;
}

export function formHooks(parameters: Parameters): Hooks {
    const definition: effects.Definition<State, Dollkeeper> = {
        id,
        group: null,
        initialize: (battle) => ({
            phase: "BODY",
            since: battle.tick,
            committed: false,
            recovered: false,
            released: false,
            guard: null,
            persistent: [],
            transition: [],
        }),
        onEnable(battle, self) {
            const reference = effects.ref(self);

            return update(
                battle,
                self.ref.host,
                compose(
                    setHook(vitality.lossCommitting, {
                        id: `@effect/${self.id}/loss-committing`,
                        priority: -9999,
                        invoke(battle, { request }, pending) {
                            const current = reference.get(battle);
                            const unit = current?.ref.host.get(battle);
                            if (
                                current?.lifecycle !== "ACTIVE" ||
                                current.state.phase !== "BODY" ||
                                unit?.lifecycle !== "ACTIVE" ||
                                pending.hp > 0 ||
                                isUndead(battle, request.target)
                            ) {
                                return { state: battle, value: pending };
                            }

                            battle = begin(battle, current, "ENTERING");
                            const maxMinusHp = vitality.resolveMaxMinusHp(
                                unit.definition.vitality,
                                unit.vitality,
                            );

                            return {
                                state: battle,
                                value: {
                                    hp: 1,
                                    minusHp:
                                        maxMinusHp > 0
                                            ? Math.min(pending.minusHp, Math.max(0, maxMinusHp - 1))
                                            : pending.minusHp,
                                },
                            };
                        },
                    }),
                    setHook(vitality.lossCommitted, {
                        id: `@effect/${self.id}/loss-committed`,
                        priority: 0,
                        invoke(battle) {
                            const current = reference.get(battle);

                            return {
                                state:
                                    current?.lifecycle === "ACTIVE" &&
                                    current.state.phase === "ENTERING" &&
                                    !current.state.committed
                                        ? stop(battle, reference)
                                        : battle,
                                value: undefined,
                            };
                        },
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            return update(
                battle,
                self.ref.host,
                compose(
                    removeHook(vitality.lossCommitting, `@effect/${self.id}/loss-committing`),
                    removeHook(vitality.lossCommitted, `@effect/${self.id}/loss-committed`),
                ),
            );
        },
        onTick(battle, self) {
            const reference = effects.ref(self);
            const host = self.ref.host;
            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const elapsed = battle.tick - self.state.since;
            if (self.state.phase === "BODY") {
                return battle;
            }
            if (self.state.phase === "DOLL") {
                if (elapsed < parameters.durationTicks) {
                    return battle;
                }

                battle = begin(battle, self, "RETURNING");
                battle = stop(battle, reference);

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    reference.get(battle) === undefined
                ) {
                    return battle;
                }

                return update(
                    battle,
                    host,
                    compose(
                        offense.removeAttackContribution(id),
                        vitality.removeMaxHpContribution(id),
                    ),
                );
            }

            if (!self.state.committed) {
                return battle;
            }
            if (!self.state.recovered) {
                battle = recover(battle, self);
            }

            const latest = reference.get(battle);
            if (latest === undefined || host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const entering = latest.state.phase === "ENTERING";
            const appearance = parameters.appearance;
            if (
                entering &&
                appearance !== null &&
                elapsed >= appearance.offsetTicks &&
                !latest.state.released
            ) {
                battle = effects.setState(battle, reference, { ...latest.state, released: true });
                battle = appearance.release(battle, host);
            }

            const current = reference.get(battle);

            return elapsed >= (entering ? parameters.enterTicks : parameters.returnTicks) &&
                current !== undefined &&
                host.get(battle)?.lifecycle === "ACTIVE"
                ? complete(battle, current, parameters)
                : battle;
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (
                !vitality.hasVitality(unit) ||
                !offense.hasOffense(unit) ||
                !blocker.hasBlocker(unit) ||
                !hasRange(unit) ||
                !actions.hasAction(unit) ||
                !skills.hasSkill(unit) ||
                !hasSide(unit) ||
                !hasTargetable(unit)
            ) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);

            return {
                state: effects.install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state,
                value: undefined,
            };
        },
    });
}
