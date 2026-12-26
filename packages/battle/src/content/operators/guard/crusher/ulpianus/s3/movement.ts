import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import { redeploy, slot } from "../../../../../../core/battle/deployment/index.js";
import {
    supply,
    type DeployRequest,
} from "../../../../../../core/battle/deployment/deck/card/index.js";
import { applyAdjustment } from "../../../../../../core/battle/resource/hp/adjustment/index.js";
import {
    receiving,
    type ReceivingHook,
} from "../../../../../../core/battle/resource/hp/decrease.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import { allows } from "../../../../../../core/restriction.js";
import {
    add,
    compose,
    remove,
    removing,
    removeHook,
    setHook,
    update,
} from "../../../../../../core/unit/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { keepPlatform } from "../../../../../common/effects/platform.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import type { S3 } from "../parameters.js";
import { initialize as initializeMarker } from "../summons/direction/unit.js";
import type { Bloodline } from "../talent.js";
import type { Ulpianus } from "../unit.js";
import { returnedHome, voyageResumed } from "./event.js";
import { journeyCard, pending, record, type Journey, type Voyage } from "./card.js";

export type Transit =
    | { readonly type: "RETURN"; readonly journey: Journey; readonly at: number }
    | { readonly type: "BACK" | "BORN"; readonly at: number }
    | null;

export interface Mode {
    readonly transit: Transit;
}

export function isBackHome(skill: skills.Skill) {
    return (skill.state as Mode).transit?.type === "BACK";
}

export function isOnVoyage(skill: skills.Skill) {
    const { activation } = skill as skills.Skill<Mode, Voyage>;

    return activation?.lifecycle === "ACTIVE" && activation.state.journey != null;
}

export const lock = "ulpianus/transit";

export const hold = actions.setRestriction({
    id: lock,
    group: null,
    value: { allows: () => false },
});

function permits(battle: State, unit: Ulpianus, destination: TilePosition, home: boolean) {
    const card = unit.deployable.card!;
    const self = card.get(battle)!;
    const request: DeployRequest = {
        card,
        tilePosition: destination,
        direction: unit.occupancy.direction,
        quote: { dp: null, stock: 0, slots: self.definition.slot },
    };
    const state = get(battle.battlefield.map, destination)?.state;
    const occupant = at(battle.battlefield, destination)?.occupant;
    const limit = slot.resolveLimit(battle, self.deployment);
    const { used } = self.deployment.get(battle)!.slot;
    const activeLimit = supply.resolveActiveLimit(self);

    return (
        state?.elevation === "LOWLAND" &&
        (state.placement === "MELEE" || state.placement === "ALL") &&
        (occupant == null || occupant === ref(unit)) &&
        (home || self.definition.acceptsUnitPlacement(battle, request)) &&
        (limit === null || used - unit.deployable.slots + self.definition.slot <= limit) &&
        (activeLimit === null || self.units.length <= activeLimit) &&
        allows(battle, { self, purpose: "IN_HAND" as const }, self.selectionRestrictions) &&
        allows(battle, { request }, self.deploymentRestrictions)
    );
}

function dismiss(battle: State, marker: Journey["marker"]) {
    return marker?.get(battle)?.lifecycle === "ACTIVE"
        ? keepPlatform(battle, marker, (battle) => remove(battle, marker, { reason: "SCRIPT" }))
        : battle;
}

export function mark(
    battle: State,
    host: Ref<Ulpianus>,
    active: skills.Activation<Voyage>,
    skill: S3,
) {
    const unit = host.get(battle)!;
    const { origin } = active.state.journey!;
    if (Vec2.equal(origin, unit.occupancy.tile)) {
        return battle;
    }

    const created = initializeMarker(
        battle,
        unit.deployable.card!,
        ref(active),
        origin,
        skill.marker,
    );
    if (!created.value) {
        return created.state;
    }

    const marker = ref(created.value);
    battle = skills.setActivationState(created.state, ref(active), { journey: { origin, marker } });
    battle = update(
        battle,
        host,
        setHook(removing, {
            id: "ulpianus/release-direction",
            priority: 0,
            invoke: (battle) => ({ state: dismiss(battle, marker), value: undefined }),
        }),
    );

    return add(battle, inheritOwnership(created.value, unit));
}

function move(
    battle: State,
    unit: Ulpianus,
    destination: TilePosition,
    resume: skills.ActivationResume<Voyage> | null,
    bloodline: Bloodline,
) {
    const host = ref(unit);
    const card = journeyCard(battle, unit.deployable.card!);
    const transfer = {
        destination,
        ratio: vitality.hpRatio(unit),
        count: bloodline.count(battle, host),
        resume,
    };
    battle = record(battle, card, transfer);
    battle = keepPlatform(
        battle,
        host,
        (battle) => redeploy(battle, host, destination, null, "SELF").state,
    );
    const current = ref(card).get(battle)!;

    return pending(current) === transfer ? record(battle, current, null) : battle;
}

export function outbound(
    battle: State,
    host: Ref<Ulpianus>,
    activation: skills.ActivationRef,
    landing: TilePosition,
    bloodline: Bloodline,
) {
    const active = activation.get(battle);
    const unit = host.get(battle);
    if (
        unit?.lifecycle !== "ACTIVE" ||
        active?.lifecycle !== "ACTIVE" ||
        active.duration.type !== "TIME" ||
        active.duration.endsAtTick <= battle.tick
    ) {
        return battle;
    }

    const { tile: origin, direction } = unit.occupancy;
    const candidates =
        direction === null || Vec2.equal(origin, landing)
            ? [origin]
            : [landing, Vec2.sub(landing, Direction.vector(direction)), origin];
    const destination = candidates.find((tile) =>
        permits(battle, unit, tile, Vec2.equal(tile, origin)),
    );
    if (!destination) {
        return skills.cancel(battle, activation, "REDEPLOY_FAILED");
    }

    return move(
        battle,
        unit,
        destination,
        {
            elapsedTicks: battle.tick - active.startedAtTick,
            remainingTicks: active.duration.endsAtTick - battle.tick,
            state: { journey: { origin, marker: null } },
        },
        bloodline,
    );
}

export function returnHome(
    battle: State,
    host: Ref<Ulpianus>,
    { origin, marker }: Journey,
    bloodline: Bloodline,
) {
    const home = Vec2.equal(host.get(battle)!.occupancy.tile, origin);
    const valid =
        home ||
        (marker?.get(battle)?.lifecycle === "ACTIVE" &&
            at(battle.battlefield, origin)?.occupant === marker);
    battle = dismiss(battle, marker);
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return valid && permits(battle, unit, origin, true)
        ? move(battle, unit, origin, null, bloodline)
        : remove(battle, host, { reason: "DEATH", killer: null });
}

export function restore(
    battle: State,
    host: Ref<Ulpianus>,
    self: skills.Skill<Mode, Voyage>,
    bloodline: Bloodline,
    healing: ReceivingHook,
) {
    const reference = host.get(battle)!.deployable.card;
    if (!reference) {
        return battle;
    }

    const card = journeyCard(battle, reference);
    const saved = pending(card);
    if (!saved) {
        return battle;
    }

    battle = record(battle, card, null);
    battle = skills.setState(battle, ref(self), {
        transit: saved.resume
            ? { type: "BORN", at: battle.tick + 3 }
            : { type: "BACK", at: battle.tick + 25 },
    });
    battle = update(
        battle,
        host,
        saved.resume ? hold : compose(hold, removeHook(receiving, healing.id)),
    );
    battle = bloodline.restore(battle, host, saved.count);
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = skills.modify(battle, host, -unit.skill.sp!.value, true).state;

    const current = host.get(battle);
    if (current?.lifecycle === "ACTIVE" && saved.ratio > 0) {
        const hp =
            saved.ratio * vitality.resolveMaxHp(current.definition.vitality, current.vitality);
        battle = applyAdjustment(battle, {
            source: host,
            target: host,
            killer: null,
            delta: hp - current.vitality.health.hp,
        }).state;
    }

    if (saved.resume) {
        battle = skills.resume(battle, ref(self), saved.resume).state;
    }

    const restored = host.get(battle);
    if (restored?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (isBackHome(restored.skill)) {
        return emitContentEvent(battle, returnedHome, { host });
    }

    return isOnVoyage(restored.skill) ? emitContentEvent(battle, voyageResumed, { host }) : battle;
}
