import * as effects from "../../../../core/effect/index.js";
import { blockFree, selfBind } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { innateImmunities } from "../../common/hook.js";
import { kinematicShiftable, standardLocomotion } from "../../common/movement.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal, createSuicide } from "./action.js";
import { advance, advanced } from "./advance.js";
import { createEquip } from "./equip.js";
import type { Parameters } from "./parameters.js";
import { canStore, createStore } from "./store.js";

export type Alistair = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    SkillCapability<Alistair> &
    actions.ActionCapability<Alistair>;

export type Definition = Alistair["definition"];

const stationary = effects.composeEffect(selfBind, [blockFree]);

export function create(parameters: Parameters): Definition {
    const { modes, sp, suicide, rangeRadius } = parameters;
    const attack = createNormal(rangeRadius);
    const end = createSuicide(suicide);
    const hooks = Hooks.empty().set(entered, {
        id: "alistair/unmove",
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            if (actions.hasAction(self)) {
                battle = actions.setCooldown(battle, ref(self.action.actions.get(end.id)!), {
                    periodTicks: suicide.initialTicks,
                    readyAtTick: battle.tick + suicide.initialTicks,
                });
            }

            battle = effects.install(battle, host, stationary, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;

            return { state: battle, value: undefined };
        },
    });

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities).merge(hooks).merge(advance(parameters)),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "BOX", offset: [0, 1], halfExtents: [2.475, 1.475] } },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        skill: {
            definition: {
                id: "alistair/equip",
                sp,
                activation: null,
                initialize: (state) => ({ state, value: {} }),
            },
        },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [
                attack,
                end,
                ...modes.flatMap(({ equip, store }) => [
                    createEquip(equip, parameters),
                    createStore(store, rangeRadius),
                ]),
            ],
            select(battle, self) {
                const host = ref(self);
                if (actions.hasExecution(battle, host, null)) {
                    return { state: battle, value: [] };
                }

                const ready = (id: string) =>
                    actions.canStart(battle, ref(self.action.actions.get(id)!));
                if (ready(end.id)) {
                    return { state: battle, value: [end.id] };
                }

                const { equip, store } = modes[advanced(battle, host) ? 1 : 0];
                const inRange =
                    selectRangedTarget(battle, self, rangeRadius, ["GROUND", "AIR"]).length > 0;
                if (inRange && self.skill.sp!.value >= equip.cost && ready(equip.id)) {
                    return { state: battle, value: [equip.id] };
                }

                return {
                    state: battle,
                    value: [ready(store.id) && canStore(battle, inRange) ? store.id : attack.id],
                };
            },
        },
    };
}
