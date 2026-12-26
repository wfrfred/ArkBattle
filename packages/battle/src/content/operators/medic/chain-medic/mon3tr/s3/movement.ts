import { redeploy, slot } from "../../../../../../core/battle/deployment/index.js";
import {
    supply,
    type DeployRequest,
} from "../../../../../../core/battle/deployment/deck/card/index.js";
import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import { applyAdjustment } from "../../../../../../core/battle/resource/hp/adjustment/index.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { undead } from "../../../../../../core/effects/protection/index.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { allows } from "../../../../../../core/restriction.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { hpRatio, resolveMaxHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { add, remove, removing, setHook, update } from "../../../../../../core/unit/index.js";
import { keepPlatform } from "../../../../../common/effects/platform.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import type { Parameters } from "../parameters.js";
import { checkRange } from "../summons/card.js";
import { initializeMarker } from "../summons/unit.js";
import type { Mon3tr } from "../unit.js";
import { journeyCard, pending, record, validTile, type Journey, type Meltdown } from "./card.js";
import { assaultResumed, returnedHome } from "./event.js";

export function isAssaulting(skill: skills.Skill) {
    const { activation } = skill as skills.Skill<object, Meltdown>;

    return activation?.lifecycle === "ACTIVE" && activation.state.journey != null;
}

function permits(battle: State, unit: Mon3tr, destination: TilePosition, home: boolean) {
    const card = unit.deployable.card!;
    const self = card.get(battle)!;
    const request: DeployRequest = {
        card,
        tilePosition: destination,
        direction: unit.occupancy.direction,
        quote: { dp: null, stock: 0, slots: self.definition.slot },
    };
    const occupant = at(battle.battlefield, destination)?.occupant;
    const limit = slot.resolveLimit(battle, self.deployment);
    const { used } = self.deployment.get(battle)!.slot;
    const activeLimit = supply.resolveActiveLimit(self);

    return (
        validTile(battle, destination, home) &&
        (occupant == null || occupant === ref(unit)) &&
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
    host: Ref<Mon3tr>,
    active: skills.Activation<Meltdown>,
    token: Parameters["reconstruction"],
) {
    const { origin } = active.state.journey!;
    const unit = host.get(battle)!;
    if (Vec2.equal(unit.occupancy.tile, origin)) {
        return battle;
    }

    const created = initializeMarker(battle, origin, token);
    if (!created.value) {
        return created.state;
    }

    const marker = ref(created.value);
    battle = skills.setActivationState(created.state, ref(active), {
        ...active.state,
        journey: { origin, marker },
    });
    battle = update(
        battle,
        host,
        setHook(removing, {
            id: "mon3tr/dismiss-marker",
            priority: 0,
            invoke: (battle) => ({ state: dismiss(battle, marker), value: undefined }),
        }),
    );

    return add(battle, inheritOwnership(created.value, unit));
}

function move(
    battle: State,
    unit: Mon3tr,
    destination: TilePosition,
    ratio: number,
    resume: skills.ActivationResume<Meltdown> | null,
) {
    const card = journeyCard(battle, unit.deployable.card!);
    const host = ref(unit);
    const transfer = { destination, ratio, resume };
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
    host: Ref<Mon3tr>,
    activation: skills.ActivationRef,
    landing: TilePosition,
) {
    const unit = host.get(battle);
    const active = activation.get(battle);
    if (
        unit?.lifecycle !== "ACTIVE" ||
        active?.lifecycle !== "ACTIVE" ||
        active.duration.type !== "TIME" ||
        active.duration.endsAtTick <= battle.tick
    ) {
        return battle;
    }
    if (!permits(battle, unit, landing, false)) {
        return skills.cancel(battle, activation, "REDEPLOY_FAILED");
    }

    return move(battle, unit, landing, hpRatio(unit), {
        elapsedTicks: battle.tick - active.startedAtTick,
        remainingTicks: active.duration.endsAtTick - battle.tick,
        state: { journey: { origin: unit.occupancy.tile, marker: null }, lethalRatio: null },
    });
}

export function returnHome(
    battle: State,
    host: Ref<Mon3tr>,
    { origin, marker }: Journey,
    ratio: number,
) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const valid =
        Vec2.equal(source.occupancy.tile, origin) ||
        (marker?.get(battle)?.lifecycle === "ACTIVE" &&
            at(battle.battlefield, origin)?.occupant === marker);
    battle = dismiss(battle, marker);
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return valid && permits(battle, unit, origin, true)
        ? move(battle, unit, origin, ratio, null)
        : remove(battle, host, { reason: "DEATH", killer: null });
}

export function restore(battle: State, host: Ref<Mon3tr>, self: skills.Skill<object, Meltdown>) {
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
    battle = skills.modify(battle, host, -self.sp!.value, true).state;
    const unit = host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (!saved.resume) {
        battle = effects.install(battle, host, undead, {
            source: host,
            scopes: [],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + TICKS_PER_SECOND },
        }).state;
    }

    const current = host.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const hp = saved.ratio * resolveMaxHp(current.definition.vitality, current.vitality);
    battle = applyAdjustment(battle, {
        source: host,
        target: host,
        killer: null,
        delta: hp - current.vitality.health.hp,
    }).state;

    if (host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    if (!saved.resume) {
        battle = emitContentEvent(battle, returnedHome, { host });

        return checkRange(battle, host);
    }

    battle = skills.resume(battle, ref(self), saved.resume).state;
    const restored = host.get(battle);

    return restored?.lifecycle === "ACTIVE" && isAssaulting(restored.skill)
        ? emitContentEvent(battle, assaultResumed, { host })
        : battle;
}
