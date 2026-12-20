import type { State as BattleState } from "../../../core/battle/index.js";
import { applyAdjustment } from "../../../core/battle/resource/hp/adjustment/index.js";
import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
    assertPositiveSafeInteger,
} from "../../../core/common/assert.js";
import { create as modifier } from "../../../core/common/modifier.js";
import type { Ref } from "../../../core/common/ref.js";
import { expired } from "../../../core/effect/expiration.js";
import * as effects from "../../../core/effect/index.js";
import { blockFree } from "../../../core/effects/abnormal/index.js";
import { invincible, isUndead, unbalanceImmunity } from "../../../core/effects/protection/index.js";
import { Hooks } from "../../../core/hook.js";
import { secondsToTicks } from "../../../core/tick.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import { blockable, type Blockable } from "../../../core/unit/capability/blocking/index.js";
import { hasSide, type Sided } from "../../../core/unit/capability/classification/index.js";
import { hasLayer, type Layer } from "../../../core/unit/capability/layer/index.js";
import * as locomotion from "../../../core/unit/capability/locomotion/index.js";
import { shiftable, type Shiftable } from "../../../core/unit/capability/shifting/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../core/unit/capability/vitality/index.js";
import { compose, ref, removeHook, setHook, update, type Unit } from "../../../core/unit/index.js";
import { value } from "../../../data/blackboard.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import { hitCount } from "../../common/effects/hit-count.js";
import { readSingleSkill, readTalentBlackboard } from "../common/parameters.js";

export type Host = Unit &
    vitality.Vitality &
    actions.ActionCapability &
    Blockable &
    locomotion.Locomotion &
    Shiftable &
    Targetable &
    Layer &
    Sided;

type Transition = (battle: BattleState, host: Ref<Host>) => BattleState;

const id = "enemy/rebirth";
const noAction = { id, group: null, value: { allows: () => false } };

function fakeDeath(
    battle: BattleState,
    host: Ref<Host>,
    retain?: (effect: effects.Effect) => boolean,
) {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

    if (host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = blockable.release(battle, host);

    return effects.clear(battle, host, retain);
}

function intercept(
    start: Transition,
    retain?: (effect: effects.Effect) => boolean,
): vitality.LossCommittingHook {
    return {
        id,
        priority: 0,
        invoke(battle, { request, received }, pending) {
            const self = request.target.get(battle);
            if (
                pending.hp > 0 ||
                self?.lifecycle !== "ACTIVE" ||
                isUndead(battle, request.target) ||
                !actions.hasAction(self) ||
                !blockable.hasBlockable(self) ||
                !locomotion.hasLocomotion(self) ||
                !shiftable.hasShiftable(self) ||
                !hasTargetable(self) ||
                !hasLayer(self) ||
                !hasSide(self)
            ) {
                return { state: battle, value: pending };
            }

            const host = ref(self);
            // 先消费当前形态的复生资格。换上限与恢复须等这笔实损报告固定。
            battle = update(
                battle,
                host,
                compose(
                    removeHook(vitality.lossCommitting, id),
                    setHook(vitality.lossCommitted, {
                        id,
                        priority: 0,
                        accepts: (_state, context) =>
                            context.request === request && context.received === received,
                        invoke(state) {
                            state = update(state, host, removeHook(vitality.lossCommitted, id));
                            state = fakeDeath(state, host, retain);

                            return {
                                state:
                                    host.get(state)?.lifecycle === "ACTIVE"
                                        ? start(state, host)
                                        : state,
                                value: undefined,
                            };
                        },
                    }),
                ),
            );

            return { state: battle, value: { ...pending, hp: 1 } };
        },
    };
}

function recover(battle: BattleState, host: Ref<Host>, ratio: number) {
    const owner = host.get(battle);
    if (owner?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const hp = vitality.resolveMaxHp(owner.definition.vitality, owner.vitality) * ratio;
    const delta = hp - owner.vitality.health.hp;
    // 插值和最终恢复都写绝对生命，期间的额外回复不抬高目标值。
    if (delta < 0) {
        return applyAdjustment(battle, { source: host, target: host, killer: null, delta }).state;
    }

    return delta > 0 ? vitality.increaseHp(battle, host, delta).state : battle;
}

function resetActions(battle: BattleState, host: Ref<Host>) {
    const owner = host.get(battle);
    if (owner?.lifecycle === "ACTIVE") {
        for (const action of owner.action.actions.values()) {
            battle = actions.clearCooldown(battle, ref(action));
        }
    }

    return battle;
}

export function installPhase(
    battle: BattleState,
    host: Ref<Host>,
    definition: effects.Definition<object, Host>,
    ticks: number,
) {
    return effects.install(battle, host, definition, {
        source: host,
        scopes: [],
        expiration: { type: "DEADLINE", tick: battle.tick + ticks },
        enabled: true,
        durable: true,
        resistable: false,
    });
}

const stopMovement: effects.Definition<object, Host> = {
    id: "enemy/rebirth/stop-movement",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            locomotion.setRestriction({
                id: self.definition.id,
                group: null,
                value: { allows: () => false },
            }),
        ),
    onDisable: (battle, self) =>
        update(battle, self.ref.host, locomotion.removeRestriction(self.definition.id)),
};

const protection = [invincible, blockFree, unbalanceImmunity, stopMovement] as const;

interface Rebirth {
    readonly ticks: number;
    readonly ratio: number;
    readonly rechargeRatio: number;
    readonly onStart?: (
        battle: BattleState,
        host: Ref<Host>,
        scope: Ref<effects.Effect>,
    ) => BattleState;
    readonly retain?: (effect: effects.Effect) => boolean;
    readonly onReturn?: Transition;
}

export function rebirth({ ticks, ratio, rechargeRatio, retain, onStart, onReturn }: Rebirth) {
    assertNonnegativeSafeInteger(ticks, "rebirth duration");
    assertPositiveNumber(ratio, "rebirth health ratio");
    assertNonnegativeNumber(rechargeRatio, "rebirth recharge ratio");

    if (ratio > 1 || rechargeRatio > 1) {
        throw new RangeError("rebirth ratios must not exceed one");
    }

    const rechargeTicks = ticks * rechargeRatio;
    const hook = intercept((battle, host) => {
        const end = battle.tick + ticks;

        function finish(state: BattleState) {
            state = recover(state, host, ratio);
            state = resetActions(state, host);

            return host.get(state)?.lifecycle === "ACTIVE"
                ? (onReturn?.(state, host) ?? state)
                : state;
        }

        if (ticks === 0) {
            return finish(battle);
        }

        const waiting: effects.Definition<object, Host> = {
            id,
            group: null,
            initialize: () => ({}),
            onEnable: (state) => update(state, host, actions.setRestriction(noAction)),
            onDisable: (state) => update(state, host, actions.removeRestriction(id)),
            onTick(state) {
                const remaining = end - state.tick;
                if (remaining >= rechargeTicks) {
                    return state;
                }

                return recover(state, host, ratio * (1 - remaining / rechargeTicks));
            },
            onEnd: (state, _self, reason) =>
                reason === "EXPIRED" && host.get(state)?.lifecycle === "ACTIVE"
                    ? finish(state)
                    : state,
        };

        const { state, value: scope } = installPhase(
            battle,
            host,
            effects.composeEffect(waiting, protection),
            ticks,
        );

        return onStart && scope?.get(state)?.lifecycle === "ACTIVE"
            ? onStart(state, host, scope)
            : state;
    }, retain);

    return Hooks.empty().set(vitality.lossCommitting, hook);
}

export function readProp(data: EnemyData) {
    readSingleSkill(data, "BornAnim");
    const board = readTalentBlackboard(data);
    const hits = value(board, "Revive[Trigger].prop_max_hp");
    const ticks = secondsToTicks(value(board, "Revive[Trigger].interval"));
    assertPositiveSafeInteger(hits, "prop_max_hp");
    assertPositiveSafeInteger(ticks, "Revive[Trigger].interval");

    return { hits, ticks };
}

const propId = "enemy/rebirth/prop";

export function isProp(battle: BattleState, self: Unit) {
    return effects
        .forHost(battle, ref(self))
        .some((entry) => entry.definition.id === propId && entry.lifecycle === "ACTIVE");
}

const born: effects.Definition<object, Host> = {
    id: "enemy/rebirth/born",
    group: null,
    initialize: () => ({}),
};

interface Prop extends ReturnType<typeof readProp> {
    readonly bornTicks: number;
    readonly ratio: number;
    readonly onBorn: (
        battle: BattleState,
        host: Ref<Host>,
        scope: Ref<effects.Effect>,
    ) => BattleState;
}

export function propRebirth({ hits, ticks, bornTicks, ratio, onBorn }: Prop) {
    const prop: effects.Definition<object, Host> = {
        id: propId,
        group: null,
        initialize: () => ({}),
        // 到期帧先在次数生命仍生效时解除阻挡和清洗，回调可能同步造成伤害。
        onTick: (battle, self) =>
            expired(self.expiration, battle.tick) ? fakeDeath(battle, self.ref.host) : battle,
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            if (reason !== "EXPIRED" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = update(battle, host, vitality.removeMaxHpContribution(propId));
            battle = recover(battle, host, ratio);
            battle = resetActions(battle, host);

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return update(
                battle,
                host,
                compose(actions.removeRestriction(id), setHook(vitality.lossCommitting, trigger)),
            );
        },
    };
    const counted = effects.composeEffect(prop, [hitCount]);
    const transition = effects.composeEffect(born, protection);
    const trigger = intercept((battle, host) => {
        const owner = host.get(battle)!;
        const addition = hits - owner.definition.vitality.maxHp.default;
        battle = update(
            battle,
            host,
            compose(
                actions.setRestriction(noAction),
                vitality.setMaxHpContribution({
                    id: propId,
                    group: null,
                    value: [modifier({ addition })],
                }),
            ),
        );
        battle = recover(battle, host, 1);

        if (host.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const result = installPhase(battle, host, counted, ticks);
        if (result.value === null || host.get(result.state)?.lifecycle !== "ACTIVE") {
            return result.state;
        }

        battle = installPhase(result.state, host, transition, bornTicks).state;

        return result.value.get(battle)?.lifecycle === "ACTIVE"
            ? onBorn(battle, host, result.value)
            : battle;
    });

    return Hooks.empty().set(vitality.lossCommitting, trigger);
}
