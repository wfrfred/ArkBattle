import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import { redeploy, slot } from "../../../../../../core/battle/deployment/index.js";
import {
    supply,
    type DeployRequest,
} from "../../../../../../core/battle/deployment/deck/card/index.js";
import { applyAdjustment } from "../../../../../../core/battle/resource/hp/adjustment/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { World, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { allows } from "../../../../../../core/restriction.js";
import { all, remove, removing, setHook, update } from "../../../../../../core/unit/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { hatred } from "../../../../../common/targeting.js";
import { keepPlatform } from "../../../../../common/effects/platform.js";
import { pending, record, type Journey, type Pursuit } from "../card.js";
import type { S3 } from "../parameters.js";
import { spawn } from "../summons/bond/unit.js";
import type { Bellone } from "../unit.js";
import { pursuitResumed, returnedHome } from "./event.js";

export function isPursuing(self: Bellone) {
    const { activation } = self.skill as skills.Skill<object, Pursuit>;

    return (
        self.skill.definition.id === "skchr_demetr_3" &&
        activation?.lifecycle === "ACTIVE" &&
        activation.state.first !== self.ref &&
        !activation.state.flight
    );
}

function permits(battle: State, unit: Bellone, tile: TilePosition, returning: boolean) {
    const card = unit.deployable.card!;
    const self = card.get(battle)!;
    const request: DeployRequest = {
        card,
        tilePosition: tile,
        direction: unit.occupancy.direction,
        quote: { dp: null, stock: 0, slots: self.definition.slot },
    };
    const state = get(battle.battlefield.map, tile)?.state;
    const limit = slot.resolveLimit(battle, self.deployment);
    const { used } = self.deployment.get(battle)!.slot;
    const activeLimit = supply.resolveActiveLimit(self);

    return (
        state?.elevation === "LOWLAND" &&
        (state.placement === "MELEE" || state.placement === "ALL") &&
        (returning || self.definition.acceptsUnitPlacement(battle, request)) &&
        (limit === null || used - unit.deployable.slots + self.definition.slot <= limit) &&
        (activeLimit === null || self.units.length <= activeLimit) &&
        allows(battle, { self, purpose: "IN_HAND" as const }, self.selectionRestrictions) &&
        allows(battle, { request }, self.deploymentRestrictions)
    );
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

            const occupant = at(battle.battlefield, tile)?.occupant;

            return (
                (occupant == null || occupant === ref(unit) || occupant === bond) &&
                permits(battle, unit, tile, false)
            );
        });
    const target = topK(candidates, 1, hatred(battle))[0];

    return target ? World.toTile(target.position) : null;
}

function dismiss(battle: State, bond: Journey["bond"]) {
    return bond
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

    const occupied = at(battle.battlefield, destination)?.occupant;
    if (
        (occupied != null && occupied !== host) ||
        !permits(battle, current, destination, returning)
    ) {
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

    const card = current.deployable.card!;
    const resume =
        latest?.duration.type === "TIME"
            ? {
                  elapsedTicks: battle.tick - latest.startedAtTick,
                  remainingTicks: latest.duration.endsAtTick - battle.tick,
                  state: { ...latest.state, bond: home ? null : bond, flight: null, idle: 0 },
              }
            : null;
    const saved = record(battle, card, {
        from: host,
        ratio: vitality.hpRatio(current),
        destination,
        resume,
    });
    battle = saved.state;

    if (!saved.value) {
        return defeat(battle, host, journey);
    }

    battle = keepPlatform(
        battle,
        host,
        (battle) => redeploy(battle, host, destination, null, "SELF").state,
    );

    if (saved.value.get(battle)) {
        battle = effects.remove(battle, saved.value);
        battle = dismiss(battle, bond);
    }

    return battle;
}

export function restore(battle: State, host: Ref<Bellone>, self: skills.Skill<object, Pursuit>) {
    const card = host.get(battle)!.deployable.card;
    if (!card) {
        return battle;
    }

    const marker = pending(battle, card);
    const saved = marker?.state.transfer;
    if (!marker || !saved) {
        return battle;
    }

    battle = effects.remove(battle, ref(marker));
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return saved.resume ? dismiss(battle, saved.resume.state.bond) : battle;
    }

    battle = skills.modify(battle, host, -unit.skill.sp!.value, true).state;
    const current = host.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return saved.resume ? dismiss(battle, saved.resume.state.bond) : battle;
    }
    if (saved.ratio > 0) {
        const hp =
            saved.ratio * vitality.resolveMaxHp(current.definition.vitality, current.vitality);
        battle = applyAdjustment(battle, {
            source: host,
            target: host,
            killer: null,
            delta: hp - current.vitality.health.hp,
        }).state;
    }

    if (!saved.resume) {
        return host.get(battle)?.lifecycle === "ACTIVE"
            ? emitContentEvent(battle, returnedHome, { host })
            : battle;
    }

    const resumed = skills.resume(battle, ref(self), saved.resume);
    if (!resumed.value) {
        return dismiss(resumed.state, saved.resume.state.bond);
    }

    const restored = host.get(resumed.state);

    return restored?.lifecycle === "ACTIVE" && isPursuing(restored)
        ? emitContentEvent(resumed.state, pursuitResumed, { host })
        : resumed.state;
}

export function anchor(
    battle: State,
    host: Ref<Bellone>,
    active: skills.Activation<Pursuit>,
    skill: S3,
) {
    const unit = host.get(battle)!;
    const card = unit.deployable.card!;
    let journey = active.state;
    let bond = validBond(battle, journey.origin, journey.bond);
    if (!bond && !Vec2.equal(journey.origin, unit.occupancy.tile)) {
        const created = spawn(battle, card, journey, skill.bond);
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
            id: "bellone/release-bond",
            priority: 0,
            invoke(battle, departure) {
                const moving =
                    departure.reason === "REDEPLOY_SELF" &&
                    pending(battle, card)?.state.transfer?.from === host;

                return { state: moving ? battle : dismiss(battle, bond), value: undefined };
            },
        }),
    );
}
