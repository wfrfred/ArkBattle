import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { Tile, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../core/hook.js";
import { blocker, type Blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import {
    add,
    compose,
    entered,
    initialize,
    ref,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import { activeOwner, inheritOwnership, type Owner } from "../../../../common/summon-owner.js";
import { lowlandSite } from "../../card.js";
import { healFreeHooks, type RallyPoint } from "../../rally-point.js";
import { baseToken } from "../../token.js";
import { blockedTaunt } from "../../trait.js";
import { tokenId, type CarParameters } from "../parameters.js";

const id = "mitm/wreck";
const adjacent: readonly TilePosition[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
];

type Wreck = Unit &
    Blocker &
    vitality.Vitality &
    offense.Offense & {
        readonly definition: ReturnType<typeof baseToken>;
    };

function definition(owner: Owner, parameters: CarParameters): Wreck["definition"] {
    const { wreck } = parameters;
    const bonus = compose(
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: wreck.block }],
        }),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: wreck.hp })],
        }),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: wreck.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: wreck.defense })],
        }),
    );

    return {
        ...baseToken(tokenId, owner, parameters),
        range: { tiles: [] },
        hooks: healFreeHooks.merge(blockedTaunt(parameters.taunt)).set(entered, {
            id,
            priority: 0,
            invoke: (battle, self) => ({
                state:
                    blocker.hasBlocker(self) &&
                    vitality.hasVitality(self) &&
                    offense.hasOffense(self)
                        ? update(battle, ref(self), bonus)
                        : battle,
                value: undefined,
            }),
        }),
    };
}

function spawn(
    battle: BattleState,
    host: Ref<RallyPoint>,
    owner: Owner,
    parameters: CarParameters,
): BattleState {
    const resolveOwner = activeOwner(owner);
    const car = host.get(battle);
    if (car?.lifecycle !== "ACTIVE" || resolveOwner(battle) === undefined) {
        return battle;
    }

    for (const offset of adjacent) {
        if (host.get(battle)?.lifecycle !== "ACTIVE" || resolveOwner(battle) === undefined) {
            break;
        }

        const tile = Vec2.add(car.occupancy.tile, offset);
        if (!lowlandSite(battle, tile) || at(battle.battlefield, tile) !== undefined) {
            continue;
        }

        const created = initialize(battle, {
            definition: definition(owner, parameters),
            hooks: Hooks.empty(),
            position: Tile.center(tile),
            initial: { occupancy: { tile, direction: null }, facing: { direction: "RIGHT" } },
        });
        battle = add(created.state, inheritOwnership(created.value, car));
    }

    return battle;
}

export function scheduleWrecks(owner: Owner, parameters: CarParameters) {
    const pending: effects.Definition<object, RallyPoint> = {
        id: "mitm/pending-wrecks",
        group: null,
        initialize: () => ({}),
        onEnd: (battle, self, reason) =>
            reason === "EXPIRED" ? spawn(battle, self.ref.host, owner, parameters) : battle,
    };

    return (battle: BattleState, host: Ref<RallyPoint>) =>
        effects.install(battle, host, pending, {
            source: host,
            scopes: [],
            expiration: { type: "DEADLINE", tick: battle.tick + 1 },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
}
