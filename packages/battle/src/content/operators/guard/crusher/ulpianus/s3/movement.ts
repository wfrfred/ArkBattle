import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import { canRedeploy, redeploy } from "../../../../../../core/battle/deployment/index.js";
import {
    receiving,
    type ReceivingHook,
} from "../../../../../../core/battle/resource/hp/decrease.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import type {
    BeforeRedeployHook,
    PlacementRestriction,
} from "../../../../../../core/unit/capability/deployable/index.js";
import {
    add,
    compose,
    entered,
    type Unit,
    remove,
    removing,
    removeHook,
    setHook,
    update,
} from "../../../../../../core/unit/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import { keepPlatform } from "../../../../../common/effects/platform.js";
import { inheritOwnership, ownerOf } from "../../../../common/summon-owner.js";
import type { S3 } from "../parameters.js";
import { initialize as initializeMarker } from "../summons/direction/unit.js";
import type { Ulpianus } from "../unit.js";
import { returnedHome, voyageResumed } from "./event.js";

export interface Journey {
    readonly origin: TilePosition;
    readonly marker: Ref<Unit & Occupancy> | null;
}

export interface Voyage {
    readonly journey: Journey | null;
}

export type Transit =
    | { readonly type: "RETURN"; readonly journey: Journey; readonly at: number }
    | { readonly type: "BACK" | "BORN"; readonly at: number }
    | null;

export interface Mode {
    readonly transit: Transit;
}

type Voyager = Ulpianus & { readonly skill: skills.Skill<Mode, Voyage> };

function voyageUnit(unit: Unit) {
    return unit as Voyager;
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

export function voyagePlacement(normal: PlacementRestriction): PlacementRestriction {
    return {
        allows(field, context) {
            const {
                destination: { tile },
                redeployment,
            } = context;
            if (redeployment?.kind !== "SELF") {
                return normal.allows(field, context);
            }

            const state = get(field.map, tile)?.state;
            if (
                state?.elevation !== "LOWLAND" ||
                (state.placement !== "MELEE" && state.placement !== "ALL")
            ) {
                return false;
            }

            const { previous } = redeployment;
            const { transit } = voyageUnit(previous).skill.state;

            return transit?.type === "RETURN"
                ? Vec2.equal(tile, transit.journey.origin)
                : Vec2.equal(tile, previous.occupancy.tile) || normal.allows(field, context);
        },
    };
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
        ownerOf(battle, host).reference,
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

function move(battle: State, host: Ref<Ulpianus>, destination: TilePosition) {
    return keepPlatform(
        battle,
        host,
        (battle) => redeploy(battle, host, destination, null, "SELF").state,
    );
}

export function outbound(
    battle: State,
    host: Ref<Ulpianus>,
    activation: skills.ActivationRef,
    landing: TilePosition,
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
    const destination = candidates.find((tile) => canRedeploy(battle, host, tile, null, "SELF"));
    if (!destination) {
        return skills.cancel(battle, activation, "REDEPLOY_FAILED");
    }

    return move(battle, host, destination);
}

export function returnHome(battle: State, host: Ref<Ulpianus>, { origin, marker }: Journey) {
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

    return valid && canRedeploy(battle, host, origin, null, "SELF")
        ? move(battle, host, origin)
        : remove(battle, host, { reason: "DEATH", killer: null });
}

export const arrival = "ulpianus/voyage-arrival";

export function transferVoyage(healing: ReceivingHook): BeforeRedeployHook {
    return {
        id: arrival,
        priority: 0,
        accepts: (_battle, { kind }) => kind === "SELF",
        invoke(battle, { self }, hooks) {
            const { activation, state } = voyageUnit(self).skill;
            let resume: skills.ActivationResume<Voyage> | null = null;
            if (state.transit?.type !== "RETURN") {
                if (
                    activation?.lifecycle !== "ACTIVE" ||
                    activation.duration.type !== "TIME" ||
                    activation.duration.endsAtTick <= battle.tick ||
                    activation.state.journey
                ) {
                    return { state: battle, value: hooks };
                }

                resume = {
                    elapsedTicks: battle.tick - activation.startedAtTick,
                    remainingTicks: activation.duration.endsAtTick - battle.tick,
                    state: { journey: { origin: self.occupancy.tile, marker: null } },
                };
            }

            return {
                state: battle,
                value: hooks.set(entered, {
                    id: arrival,
                    priority: -1,
                    invoke(battle, unit) {
                        return {
                            state: restore(battle, voyageUnit(unit), resume, healing),
                            value: undefined,
                        };
                    },
                }),
            };
        },
    };
}

function restore(
    battle: State,
    unit: Voyager,
    resume: skills.ActivationResume<Voyage> | null,
    healing: ReceivingHook,
) {
    const host = ref(unit);
    const skill = ref(unit.skill);
    battle = skills.setState(battle, skill, {
        transit: resume
            ? { type: "BORN", at: battle.tick + 3 }
            : { type: "BACK", at: battle.tick + 25 },
    });
    battle = update(
        battle,
        host,
        compose(
            removeHook(entered, arrival),
            resume ? hold : compose(hold, removeHook(receiving, healing.id)),
        ),
    );

    if (resume) {
        battle = skills.resume(battle, skill, resume).state;
    }

    const restored = host.get(battle);
    if (restored?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (isBackHome(restored.skill)) {
        return emitContentEvent(battle, returnedHome, { host });
    }

    const active = restored.skill.activation;
    const journey = active?.state.journey;
    if (active?.lifecycle !== "ACTIVE" || !journey) {
        return battle;
    }

    const inPlace = Vec2.equal(journey.origin, restored.occupancy.tile);

    return emitContentEvent(battle, voyageResumed, { host, inPlace });
}
