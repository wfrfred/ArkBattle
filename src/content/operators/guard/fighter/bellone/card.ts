import type { State } from "../../../../../core/battle/index.js";
import type {
    Card,
    Definition,
    DeployRequest,
} from "../../../../../core/battle/deployment/deck/card/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { ActivationResume } from "../../../../../core/unit/capability/skill/index.js";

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

export interface Transfer {
    readonly from: Ref<Unit>;
    readonly ratio: number;
    readonly destination: TilePosition;
    readonly resume: ActivationResume<Pursuit> | null;
}

const crossing: effects.Definition<{ readonly transfer: Transfer | null }, Card> = {
    id: "bellone/crossing",
    group: { id: "bellone/crossing", type: "UNIQUE" },
    initialize: () => ({ transfer: null }),
};

export function record(battle: State, card: Ref<Card>, transfer: Transfer) {
    const installed = effects.install(battle, card, crossing, {
        source: transfer.from,
        scopes: [],
        enabled: true,
        durable: true,
        resistable: false,
        expiration: { type: "INFINITE" },
    });
    const marker = installed.value && effects.get(installed.state, installed.value, crossing);

    return marker
        ? {
              state: effects.setState(installed.state, ref(marker), { transfer }),
              value: ref(marker),
          }
        : { state: installed.state, value: null };
}

export function pending(battle: State, card: Ref<Card>) {
    const marker = effects
        .forHost(battle, card)
        .find((e) => e.definition === crossing && e.lifecycle === "ACTIVE");

    return marker && effects.get(battle, ref(marker), crossing);
}

export function withReturn(base: Definition<object, "UNIQUE">): Definition<object, "UNIQUE"> {
    return {
        ...base,
        acceptsUnitPlacement(battle: State, request: DeployRequest) {
            const saved = pending(battle, request.card)?.state.transfer;
            if (
                request.quote?.dp === null &&
                saved?.resume === null &&
                Vec2.equal(saved.destination, request.tilePosition)
            ) {
                const placement = get(battle.battlefield.map, request.tilePosition)?.state
                    .placement;

                return placement === "MELEE" || placement === "ALL";
            }

            return base.acceptsUnitPlacement(battle, request);
        },
    };
}
