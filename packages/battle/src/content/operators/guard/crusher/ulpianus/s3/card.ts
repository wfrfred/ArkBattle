import type { State } from "../../../../../../core/battle/index.js";
import {
    setState,
    type Card,
    type Definition,
} from "../../../../../../core/battle/deployment/deck/card/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import type { ActivationResume } from "../../../../../../core/unit/capability/skill/index.js";

export interface Journey {
    readonly origin: TilePosition;
    readonly marker: Ref<Unit & Occupancy> | null;
}

export interface Voyage {
    readonly journey: Journey | null;
}

interface Transfer {
    readonly destination: TilePosition;
    readonly ratio: number;
    readonly count: number;
    readonly resume: ActivationResume<Voyage> | null;
}

const transferKey = Symbol("ulpianus/transfer");

export interface CardState {
    readonly [transferKey]: Transfer | null;
}

function isJourneyCard(card: Card): card is Card<CardState, "UNIQUE"> {
    return transferKey in card.state;
}

export function journeyCard(battle: State, reference: Ref<Card>) {
    const card = reference.get(battle)!;
    if (!isJourneyCard(card)) {
        throw new TypeError("Ulpianus S3 requires its own deployment card");
    }

    return card;
}

export function record(battle: State, card: Card<CardState, "UNIQUE">, transfer: Transfer | null) {
    return setState(battle, ref(card), { [transferKey]: transfer });
}

export function pending(card: Card<CardState, "UNIQUE">) {
    return card.state[transferKey];
}

export function withReturn(base: Definition<object, "UNIQUE">): Definition<CardState, "UNIQUE"> {
    return {
        ...base,
        initialize: (battle) => ({ state: battle, value: { [transferKey]: null } }),
        acceptsUnitPlacement(battle, request) {
            const saved = pending(journeyCard(battle, request.card));
            if (
                request.quote?.dp === null &&
                saved &&
                Vec2.equal(request.tilePosition, saved.destination) &&
                (!saved.resume || Vec2.equal(saved.resume.state.journey!.origin, saved.destination))
            ) {
                const placement = get(battle.battlefield.map, request.tilePosition)?.state
                    .placement;

                return placement === "MELEE" || placement === "ALL";
            }

            return base.acceptsUnitPlacement(battle, request);
        },
    };
}
