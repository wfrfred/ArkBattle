import type { State } from "../../../../../../core/battle/index.js";
import {
    beforeDeploy,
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
import { normal } from "../../../../../terrain/condition.js";

export interface Journey {
    readonly origin: TilePosition;
    readonly marker: Ref<Unit & Occupancy> | null;
}

export interface Meltdown {
    readonly journey: Journey | null;
    readonly lethalRatio: number | null;
}

interface Transfer {
    readonly destination: TilePosition;
    readonly ratio: number;
    readonly resume: ActivationResume<Meltdown> | null;
}

const key = Symbol("mon3tr/transfer");

export interface CardState {
    readonly [key]: Transfer | null;
}

function paired(card: Card): card is Card<CardState, "UNIQUE"> {
    return key in card.state;
}

export function journeyCard(battle: State, reference: Ref<Card>) {
    const card = reference.get(battle)!;
    if (!paired(card)) {
        throw new TypeError("Mon3tr requires her own S3 card");
    }

    return card;
}

export function pending(card: Card<CardState, "UNIQUE">) {
    return card.state[key];
}

export function record(battle: State, card: Card<CardState, "UNIQUE">, transfer: Transfer | null) {
    return setState(battle, ref(card), { [key]: transfer });
}

export function validTile(battle: State, tile: TilePosition, home: boolean) {
    const state = get(battle.battlefield.map, tile)?.state;

    return (
        state !== undefined &&
        state.placement !== "NONE" &&
        (home
            ? state.placement === "ALL" || state.placement === "RANGED"
            : state.siteCondition === null || state.siteCondition === normal)
    );
}

export function withReturn(base: Definition<object, "UNIQUE">): Definition<CardState, "UNIQUE"> {
    return {
        ...base,
        initialize: (battle) => ({ state: battle, value: { [key]: null } }),
        acceptsUnitPlacement(battle, request) {
            const transfer = pending(journeyCard(battle, request.card));

            return transfer &&
                request.quote?.dp === null &&
                Vec2.equal(transfer.destination, request.tilePosition)
                ? validTile(battle, request.tilePosition, transfer.resume === null)
                : base.acceptsUnitPlacement(battle, request);
        },
        hooks: base.hooks.set(beforeDeploy, {
            id: "mon3tr/assault-placement",
            priority: 0,
            invoke(battle, request, input) {
                const saved = pending(journeyCard(battle, request.card));
                if (
                    !saved?.resume ||
                    request.quote?.dp !== null ||
                    !Vec2.equal(saved.destination, request.tilePosition)
                ) {
                    return { state: battle, value: input };
                }

                const definition = input.definition;

                return {
                    state: battle,
                    value: {
                        ...input,
                        definition: {
                            ...definition,
                            deployable: { ...definition.deployable, placement: "ALL" },
                        },
                    },
                };
            },
        }),
    };
}
