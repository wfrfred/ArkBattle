import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { stunImmunity } from "../../../../core/effects/abnormal/index.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { sweep } from "../../../../core/geometry/intersection.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    removeSpeedContribution,
    setSpeedContribution,
} from "../../../../core/unit/capability/locomotion/index.js";
import * as route from "../../../../core/unit/capability/route/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import type { Parameters } from "./parameters.js";

type Host = route.Route & Sided;

function rushRoute(self: Unit & Host) {
    const context = route.ordinaryContext(self);
    if (context.ref !== route.activeContext(self).ref) {
        return null;
    }

    return context.plan.checkpoints.some((cp) => cp.type === "GOTO") ? null : context;
}

function select(battle: BattleState, self: Unit & Host, radius: number) {
    const context = rushRoute(self);
    if (context === null) {
        return null;
    }

    const movement = route.movementTarget(battle, ref(self));
    if (movement === null) {
        return null;
    }

    // Navigation smooths straight runs, including tiles between the cursor and its next node.
    const candidates = all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .filter(
            (target) =>
                sweep(
                    { type: "CIRCLE", offset: [0, 0], radius: 0 },
                    self.position,
                    movement.nextPoint,
                    { type: "BOX", offset: [0, 0], halfExtents: [0.5, 0.5] },
                    World.toTile(target.position),
                ) !== null,
        );

    const target = topK(candidates, 1, targeting.distance(self.position))[0];

    return target ? { target: ref(target), context: ref(context) } : null;
}

function insert(context: route.Context, position: TilePosition) {
    const { plan, index } = context;
    const checkpoints = [...plan.checkpoints];
    checkpoints.splice(index, 0, {
        type: "MOVE",
        position,
        offset: [0, 0],
        randomizeOffset: false,
    });

    return route.reassign(route.ref(context), { ...plan, checkpoints }, index);
}

const actionId = "Rush";

export function isReborn(self: actions.ActionCapability) {
    const state = self.action.actions.get(actionId)!.state;

    return "reborn" in state && state.reborn === true;
}

const rushId = "the-avenger/rush";

export function isRushing(battle: BattleState, self: Unit) {
    return effects
        .forHost(battle, ref(self))
        .some((effect) => effect.definition.id === rushId && effect.lifecycle === "ACTIVE");
}

function rushing(
    speedBonus: number,
): effects.Definition<object, Unit & route.Route & actions.ActionCapability> {
    return {
        id: rushId,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setSpeedContribution({
                    id: `@effect/${self.id}/rush`,
                    group: null,
                    value: [modifier({ multiplier: speedBonus })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeSpeedContribution(`@effect/${self.id}/rush`)),
        onEnd(battle, self) {
            const owner = self.ref.host.get(battle);

            return owner?.lifecycle === "ACTIVE"
                ? actions.resetCooldown(battle, ref(owner.action.actions.get(actionId)!))
                : battle;
        },
    };
}

export function createRush({
    radius,
    cooldownTicks,
    rushTicks,
    speedBonus,
}: Parameters): actions.Definition<
    { readonly reborn: boolean },
    { readonly target: Ref<Unit>; readonly context: Ref<route.Context> },
    Host
> {
    const mode = rushing(speedBonus);

    return {
        id: actionId,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: { reborn: false } }),
        prepare(state, host) {
            if (effects.forHost(state, host).some((effect) => effect.definition === mode)) {
                return { state, value: null };
            }

            return { state, value: select(state, host.get(state)!, radius) };
        },
        onStart(battle, host, self, action) {
            const { reborn } = action.get(battle)!.state;
            battle = reportAction(battle, self, 1, reborn ? "STUN_IMMUNE" : null);

            if (!reborn) {
                return battle;
            }

            return effects.install(battle, host, stunImmunity, {
                source: host,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        },
        onTick: (battle, _host, self) =>
            battle.tick - self.startedAtTick >= 17 ? actions.finish(battle, ref(self)) : battle,
        onEnd(battle, host, self, ability, end) {
            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (end.type !== "FINISHED") {
                return actions.resetCooldown(battle, ability);
            }

            const target = self.state.target.get(battle);
            const context = rushRoute(owner);
            if (target && living(target) && context?.ref === self.state.context) {
                battle = update(battle, host, insert(context, World.toTile(target.position)));
            }
            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return effects.install(battle, host, mode, {
                source: host,
                scopes: [],
                expiration: effects.duration(rushTicks),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    };
}
