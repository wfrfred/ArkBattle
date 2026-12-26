import { beforeReceive } from "../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import * as effects from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../../core/hook.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import {
    blockable,
    blocker,
    type Blocker,
    type Blockable,
} from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import {
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { innateImmunities, faceRouteOnEntry, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { baseUnit, type Enemy } from "../../common/unit.js";

const touchId = "enemy_1220_dzoms";
const mercifulTouchId = "enemy_1220_dzoms_2";
const giftId = "enemy_1221_dzomg";
const generousGiftId = "enemy_1221_dzomg_2";

type Bloodsucker = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<Bloodsucker>;

const mark: effects.Definition<object, Unit> = {
    id: "enemy_bloodsucker_mark",
    group: null,
    initialize: () => ({}),
};

function protection(reduction: number) {
    return Hooks.empty()
        .set(entered, {
            id: mark.id,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                const { state } = effects.install(battle, host, mark, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                });

                return { state, value: undefined };
            },
        })
        .set(beforeReceive, {
            id: "bloodline/resistance",
            priority: 0,
            invoke(battle, { basis, request }, pending) {
                return {
                    state: battle,
                    value:
                        pending.type === "NORMAL" &&
                        request.nature !== "LOSS" &&
                        (basis.type === "PHYSICAL" || basis.type === "ARTS")
                            ? { ...pending, amount: pending.amount * (1 - reduction) }
                            : pending,
                };
            },
        });
}

function extraCapacity(amount: number, limit: number) {
    const id = "bloodline/extra-capacity";

    function refresh(battle: BattleState, self: effects.StackEffect<object, Unit & Blocker>) {
        return update(
            battle,
            self.ref.host,
            blocker.setCapacityContribution({
                id: `@effect/${self.id}/capacity`,
                group: null,
                value: [{ type: "ADD", value: amount * effects.stacks(self) }],
            }),
        );
    }

    const capacity: effects.StackDefinition<object, Unit & Blocker> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: null,
            maxEffectiveCount: limit,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: refresh,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? refresh(battle, self) : battle,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                blocker.removeCapacityContribution(`@effect/${self.id}/capacity`),
            ),
    };

    return Hooks.empty().set(blockable.acquired, {
        id,
        priority: 0,
        invoke(battle, { host, relation }) {
            if (host.get(battle)?.blockable.relation !== relation) {
                return { state: battle, value: undefined };
            }

            const { state, value: stack } = effects.install(battle, relation.blocker, capacity, {
                stackCount: 1,
                source: relation.blocker,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            });
            if (stack === null) {
                return { state, value: undefined };
            }
            if (host.get(state)?.blockable.relation !== relation) {
                return { state: effects.decreaseStack(state, stack, 1), value: undefined };
            }

            return {
                state: update(
                    state,
                    host,
                    setHook(blockable.released, {
                        id,
                        priority: 0,
                        invoke(current, released) {
                            if (released.relation === relation) {
                                current = update(current, host, removeHook(blockable.released, id));
                                current = effects.decreaseStack(current, stack, 1);
                            }

                            return { state: current, value: undefined };
                        },
                    }),
                ),
                value: undefined,
            };
        },
    });
}

export function bloodsucker(data: EnemyData): Bloodsucker["definition"] {
    const id = readEnemyId(data.id, [touchId, mercifulTouchId, giftId, generousGiftId]);
    assertPrefab(data.fields, id);
    const parameters = readBaseParameters(data);
    const board = readTalentBlackboard(data);
    const amount = value(board, "buff_to_blocker.block_cnt");
    const limit = value(board, "buff_to_blocker.max_valid_stack_cnt");
    assertPositiveSafeInteger(amount, "bloodsucker capacity");
    assertPositiveSafeInteger(limit, "bloodsucker capacity limit");
    const timing =
        id === touchId || id === mercifulTouchId
            ? { durationTicks: 28, releaseTicks: 12 }
            : { durationTicks: 48, releaseTicks: 21 };
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", { ...timing, maxScale: 1 });
    const { attackSpeed, baseAttackTime } = readActionAttributes(data.attributes);

    return {
        ...baseUnit({ ...parameters, id }),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(protection(value(board, "dmg_res.damage_resistance")))
            .merge(extraCapacity(amount, limit)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(readWalkingSpeed(data)),
        shiftable: standardShiftable(readMassLevel(data.attributes)),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(attackSpeed, baseAttackTime),
            definitions: [attack],
        },
    };
}

// 全局入场监听先于单位的 entered，固有标记在两者间尚未安装。
export function hasBloodsuckerMark(battle: BattleState, unit: Unit) {
    return (
        [touchId, mercifulTouchId, giftId, generousGiftId].includes(unit.definition.id) ||
        hasEffectiveEffect(battle, ref(unit), mark)
    );
}
