import type { Result, State as BattleState } from "../state.js";
import type { TilePosition } from "../../geometry/coordinate.js";
import type { Direction } from "../../geometry/direction.js";
import { roundToEven } from "../../common/math.js";
import { Hooks, dispatch } from "../../hook.js";
import { ref, type Ref } from "../../ref.js";
import { entered, type EnteredHook } from "../../unit/hook.js";
import { initialize } from "../../unit/initialize.js";
import type { Initial } from "../../unit/capability/occupancy/capability.js";
import { enter, register, remove } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";
import {
    deploymentOf,
    hasOwnership,
    setOwnership,
} from "../../unit/capability/classification/ownership.js";
import type { Deployable } from "../../unit/capability/deployable/capability.js";
import {
    beforeRedeploy,
    type BeforeRedeployContext,
} from "../../unit/capability/deployable/hook.js";
import { acceptsPlacement } from "../../unit/capability/deployable/query.js";
import { hasSkill } from "../../unit/capability/skill/capability.js";
import * as sp from "../../unit/capability/skill/sp.js";
import { hasVitality, resolveMaxHp } from "../../unit/capability/vitality/capability.js";
import { hpRatio } from "../../unit/capability/vitality/query.js";
import { applyAdjustment } from "../resource/hp/adjustment/apply.js";
import { replace } from "./deck/operations.js";
import { resolveCost } from "./deck/card/dp/query.js";
import { registerFromCard, recycle } from "./deck/card/operations.js";
import { activeOwner } from "./deck/card/query.js";
import { occupy } from "./slot/operations.js";
import { placementInput } from "./placement.js";

type Kind = BeforeRedeployContext["kind"];

function permits(battle: BattleState, { self, destination, kind }: BeforeRedeployContext) {
    const source = self.deployable.card?.get(battle);
    const owner = activeOwner(battle, source?.owner ?? null);

    return acceptsPlacement(battle.battlefield, self.definition, {
        destination,
        owner: owner?.get(battle) ?? null,
        redeployment: { previous: self, kind },
    });
}

export function canRedeploy(
    battle: BattleState,
    reference: Ref<Unit & Deployable>,
    tilePosition: TilePosition,
    direction: Direction | null,
    kind: Kind,
): boolean {
    const self = reference.get(battle);

    return (
        self?.lifecycle === "ACTIVE" &&
        permits(battle, {
            self,
            destination: { tile: tilePosition, direction: direction ?? self.occupancy.direction },
            kind,
        })
    );
}

export function restoreHp(ratio: number): EnteredHook {
    return {
        id: "@deployment/restore-hp",
        priority: 0,
        invoke(battle, self) {
            const unit = ref(self).get(battle)!;
            if (hasVitality(unit)) {
                const host = ref(unit);
                const hp = ratio * resolveMaxHp(unit.definition.vitality, unit.vitality);
                battle = applyAdjustment(battle, {
                    source: host,
                    target: host,
                    killer: null,
                    delta: hp - unit.vitality.health.hp,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    };
}

function restoreSp(ratio: number): EnteredHook {
    return {
        id: "@deployment/restore-sp",
        priority: 0,
        invoke(battle, self) {
            const unit = ref(self).get(battle)!;
            if (hasSkill(unit) && sp.hasSp(unit)) {
                const amount = roundToEven(ratio * sp.resolveCapacity(battle, unit));
                battle = sp.modify(battle, ref(unit), amount - unit.skill.sp.value, true).state;
            }

            return { state: battle, value: undefined };
        },
    };
}

function inheritance(battle: BattleState, self: Unit, kind: Kind): Hooks {
    let hooks = Hooks.empty();
    if (hasSkill(self) && sp.hasSp(self)) {
        const capacity = sp.resolveCapacity(battle, self);
        const ratio = kind === "EXTERNAL" && capacity > 0 ? self.skill.sp.value / capacity : 0;
        hooks = hooks.set(entered, restoreSp(ratio));
    }
    if (hasVitality(self)) {
        hooks = hooks.set(entered, restoreHp(hpRatio(self)));
    }

    return hooks;
}

export function redeploy(
    battle: BattleState,
    reference: Ref<Unit & Deployable>,
    tilePosition: TilePosition,
    direction: Direction | null,
    kind: Kind,
): Result<Ref<Unit & Deployable> | null> {
    const self = reference.get(battle);
    if (self?.lifecycle !== "ACTIVE") {
        return { state: battle, value: null };
    }

    const destination = { tile: tilePosition, direction: direction ?? self.occupancy.direction };
    const prepared = dispatch(
        battle,
        { self, destination, kind },
        inheritance(battle, self, kind),
        {
            candidates: () => self.hooks.get(beforeRedeploy),
            find: (current, id) => reference.get(current)?.hooks.find(beforeRedeploy, id),
            stop: (current) => reference.get(current)?.lifecycle !== "ACTIVE",
        },
    );
    const previous = reference.get(prepared.state);
    if (previous?.lifecycle !== "ACTIVE") {
        return { state: prepared.state, value: null };
    }

    battle = remove(prepared.state, reference, {
        reason: kind === "SELF" ? "REDEPLOY_SELF" : "REDEPLOY_EXTERNAL",
    });

    if (reference.get(battle) !== undefined) {
        throw new Error(
            "redeploy requires completed removal; use lifetime.defer during settlement",
        );
    }

    const { card, slots } = previous.deployable;
    // 离场可能改变占格和地形。保留离场前的单位限制，用当前战场重新判定。
    if (!permits(battle, { self: previous, destination, kind })) {
        if (card !== null && kind === "SELF") {
            battle = replace(battle, recycle(card.get(battle)!));
        }

        return { state: battle, value: null };
    }

    const deployment = deploymentOf(previous);
    if (deployment !== null) {
        battle = occupy(battle, deployment, slots);
    }

    const registered = registerReplacement(battle, previous, destination, prepared.value);
    battle = registered.state;
    const next = registered.value;
    if (deployment !== null) {
        for (const associated of deployment.get(battle)!.deck.cards.values()) {
            if (associated.owner?.type === "UNIT" && associated.owner.reference === reference) {
                battle = replace(battle, {
                    ...associated,
                    owner: { type: "UNIT", reference: next },
                });
            }
        }
    }

    return { state: enter(battle, next), value: next };
}

function registerReplacement(
    battle: BattleState,
    previous: Unit & Deployable,
    destination: Initial,
    hooks: Hooks,
): Result<Ref<Unit & Deployable>> {
    const input = { ...placementInput(destination), hooks };
    const { card, slots, cost, refund } = previous.deployable;
    if (card !== null) {
        if (!hasOwnership(previous)) {
            throw new TypeError("card deployment requires ownership");
        }

        const source = card.get(battle)!;

        return registerFromCard(
            battle,
            source,
            { ...input, definition: previous.definition },
            resolveCost(battle, source),
            slots,
        );
    }

    const result = initialize(battle, { ...input, definition: previous.definition });
    const deployment = deploymentOf(previous);
    let unit = result.value;
    if (deployment !== null && hasOwnership(unit)) {
        unit = setOwnership(unit, deployment);
    }

    unit = { ...unit, deployable: { ...unit.deployable, slots, cost, refund } };

    return { state: register(result.state, unit), value: ref(unit) };
}
