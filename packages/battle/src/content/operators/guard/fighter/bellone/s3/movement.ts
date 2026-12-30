import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import { canRedeploy, redeploy } from "../../../../../../core/battle/deployment/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { remove as vacate } from "../../../../../../core/battlefield/unit.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { World, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import {
    all,
    entered,
    remove,
    removing,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import type {
    BeforeRedeployHook,
    PlacementRestriction,
} from "../../../../../../core/unit/capability/deployable/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { hatred } from "../../../../../common/targeting.js";
import { keepPlatform } from "../../../../../common/effects/platform.js";
import { operatorPlacement } from "../../../../common/unit.js";
import { operatorId, type Parameters, type S3 } from "../parameters.js";
import { spawn } from "../summons/bond/unit.js";
import type { Bellone } from "../unit.js";
import { pursuitResumed, returnedHome } from "./event.js";

export interface Journey {
    readonly first: Ref<Unit>;
    readonly origin: TilePosition;
    readonly bond: Ref<Unit & Occupancy> | null;
}

export interface Pursuit extends Journey {
    readonly flight: { readonly first: boolean; readonly tick: number } | null;
    readonly checkAt: number;
    readonly idle: number;
}

export interface ReturnTrip {
    readonly returning: { readonly journey: Journey; readonly at: number } | null;
}

function hasSettlement(
    unit: Unit,
): unit is Bellone & { readonly skill: skills.Skill<ReturnTrip, Pursuit> } {
    return (
        unit.definition.id === operatorId &&
        skills.hasSkill(unit) &&
        unit.skill.definition.id === "skchr_demetr_3"
    );
}

export function isPursuing(self: Bellone) {
    if (!hasSettlement(self)) {
        return false;
    }

    const { activation } = self.skill;

    return (
        activation?.lifecycle === "ACTIVE" &&
        activation.state.first !== self.ref &&
        !activation.state.flight
    );
}

export function settlementPlacement(position: Parameters["position"]): PlacementRestriction {
    const ordinary = operatorPlacement(position);

    return {
        allows(field, context) {
            const { redeployment, destination } = context;
            if (redeployment?.kind !== "SELF") {
                return ordinary.allows(field, context);
            }

            const tile = get(field.map, destination.tile)?.state;
            const { previous } = redeployment;
            const returning = hasSettlement(previous) ? previous.skill.state.returning : null;

            return (
                tile?.elevation === "LOWLAND" &&
                (tile.placement === "MELEE" || tile.placement === "ALL") &&
                ((returning !== null && Vec2.equal(returning.journey.origin, destination.tile)) ||
                    ordinary.allows(field, context))
            );
        },
    };
}

function validBond(battle: State, origin: TilePosition, bond: Journey["bond"]) {
    return bond?.get(battle)?.lifecycle === "ACTIVE" &&
        at(battle.battlefield, origin)?.occupant === bond
        ? bond
        : null;
}

export function select(battle: State, unit: Bellone, journey: Journey) {
    const { origin } = journey;
    const bond = validBond(battle, origin, journey.bond);
    const candidates = all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter((target) => {
            const tile = World.toTile(target.position);
            const [dx, dy] = Vec2.sub(tile, origin);
            if (Math.abs(dx) > 2 || Math.abs(dy) > 2 || Math.abs(dx) + Math.abs(dy) > 3) {
                return false;
            }

            const preview =
                bond && Vec2.equal(tile, origin)
                    ? { ...battle, battlefield: vacate(battle.battlefield, bond) }
                    : battle;

            return canRedeploy(preview, ref(unit), tile, null, "SELF");
        });
    const target = topK(candidates, 1, hatred(battle))[0];

    return target ? World.toTile(target.position) : null;
}

function dismiss(battle: State, bond: Journey["bond"]) {
    return bond?.get(battle)?.lifecycle === "ACTIVE"
        ? keepPlatform(battle, bond, (battle) => remove(battle, bond, { reason: "SCRIPT" }))
        : battle;
}

function defeat(battle: State, host: Ref<Bellone>, journey: Journey) {
    return remove(dismiss(battle, journey.bond), host, { reason: "DEATH", killer: null });
}

export function move(
    battle: State,
    host: Ref<Bellone>,
    journey: Journey,
    active: skills.Activation<Pursuit> | null,
) {
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const { origin } = journey;
    const bond = validBond(battle, origin, journey.bond);
    const returning = active === null;
    if (returning && !Vec2.equal(unit.occupancy.tile, origin) && !bond) {
        return defeat(battle, host, journey);
    }

    const destination = returning ? origin : (select(battle, unit, journey) ?? unit.occupancy.tile);
    const home = Vec2.equal(destination, origin);
    if (home) {
        battle = dismiss(battle, bond);
    }

    const current = host.get(battle);
    const latest = active && ref(active).get(battle);
    if (current?.lifecycle !== "ACTIVE" || (active && latest?.lifecycle !== "ACTIVE")) {
        return battle;
    }

    if (!canRedeploy(battle, host, destination, null, "SELF")) {
        if (!latest) {
            return defeat(battle, host, journey);
        }
        if (latest.state.flight?.first) {
            return skills.cancel(battle, ref(latest), "REDEPLOY_FAILED");
        }

        return skills.setActivationState(
            update(battle, host, actions.removeRestriction("bellone/flight")),
            ref(latest),
            { ...latest.state, flight: null },
        );
    }

    return keepPlatform(battle, host, (battle) => {
        const result = redeploy(battle, host, destination, null, "SELF");
        const next = result.value?.get(result.state);
        if (
            bond &&
            next?.lifecycle === "ACTIVE" &&
            hasSettlement(next) &&
            (next.skill.activation?.state.bond === bond ||
                next.skill.state.returning?.journey.bond === bond)
        ) {
            return result.state;
        }

        return dismiss(result.state, journey.bond);
    });
}

const releaseId = "bellone/release-bond";

function restore(battle: State, unit: Unit, resume: skills.ActivationResume<Pursuit> | null) {
    if (!hasSettlement(unit)) {
        return battle;
    }

    const host = ref(unit);
    if (!resume) {
        return host.get(battle)?.lifecycle === "ACTIVE"
            ? emitContentEvent(battle, returnedHome, { host })
            : battle;
    }

    const resumed = skills.resume(battle, ref(unit.skill), resume);
    const restored = host.get(resumed.state);

    return resumed.value && restored?.lifecycle === "ACTIVE" && isPursuing(restored)
        ? emitContentEvent(resumed.state, pursuitResumed, { host })
        : resumed.state;
}

export const transfer: BeforeRedeployHook = {
    id: "bellone/settlement",
    priority: 0,
    invoke(battle, { self, kind, destination }, hooks) {
        if (kind !== "SELF" || !hasSettlement(self)) {
            return { state: battle, value: hooks };
        }

        const {
            activation,
            state: { returning },
        } = self.skill;
        let resume: skills.ActivationResume<Pursuit> | null = null;
        if (
            activation?.lifecycle === "ACTIVE" &&
            activation.state.flight &&
            activation.duration.type === "TIME"
        ) {
            const { state } = activation;
            resume = {
                elapsedTicks: battle.tick - activation.startedAtTick,
                remainingTicks: activation.duration.endsAtTick - battle.tick,
                state: {
                    ...state,
                    bond: validBond(battle, state.origin, state.bond),
                    flight: null,
                    idle: 0,
                },
            };
            // The caller owns the bond until the replacement takes it over.
            battle = update(battle, ref(self), removeHook(removing, releaseId));
        } else if (!returning || !Vec2.equal(returning.journey.origin, destination.tile)) {
            return { state: battle, value: hooks };
        }

        return {
            state: battle,
            value: hooks.set(entered, {
                id: "bellone/settlement",
                priority: -1,
                invoke: (battle, unit) => ({
                    state: restore(battle, unit, resume),
                    value: undefined,
                }),
            }),
        };
    },
};

export function anchor(
    battle: State,
    host: Ref<Bellone>,
    active: skills.Activation<Pursuit>,
    skill: S3,
) {
    const unit = host.get(battle)!;
    let journey = active.state;
    let bond = validBond(battle, journey.origin, journey.bond);
    if (!bond && !Vec2.equal(journey.origin, unit.occupancy.tile)) {
        const created = spawn(battle, unit, journey, skill.bond);
        battle = created.state;
        const latest = ref(active).get(battle);
        if (latest?.lifecycle !== "ACTIVE") {
            return dismiss(battle, created.value);
        }

        journey = latest.state;
        bond = validBond(battle, journey.origin, created.value);
    }

    battle = skills.setActivationState(battle, ref(active), {
        ...journey,
        bond,
        checkAt: battle.tick + skill.interval,
    });

    return update(
        battle,
        host,
        setHook(removing, {
            id: releaseId,
            priority: 0,
            invoke(battle) {
                return { state: dismiss(battle, bond), value: undefined };
            },
        }),
    );
}
