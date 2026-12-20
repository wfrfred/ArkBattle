import type { State as BattleState } from "../../core/battle/index.js";
import {
    sourceFormula,
    type SourceFormulaHook,
} from "../../core/battle/resource/hp/damage/index.js";
import { get } from "../../core/battlefield/map/map.js";
import type { Ref } from "../../core/common/ref.js";
import * as effects from "../../core/effect/index.js";
import { hasEffectiveEffect } from "../../core/effects/abnormal/rules.js";
import { World, type TilePosition } from "../../core/geometry/coordinate.js";
import { all, ref, removeHook, setHook, update, type Unit } from "../../core/unit/index.js";
import { yinYang, type YinYangParams } from "./definition.js";

function identity(id: string, opposite: string): effects.Definition<object, Unit> {
    return {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({}),
        onInstall: (battle, self) =>
            effects.removeMatching(
                battle,
                self.ref.host,
                (effect) => effect.definition.id === opposite,
                "POLARITY_CHANGED",
            ),
    };
}

export const yin = identity("buff_yin", "buff_yang");

export const yang = identity("buff_yang", "buff_yin");

const initial: effects.Initial = {
    source: null,
    scopes: [],
    expiration: { type: "INFINITE" },
    enabled: true,
    durable: false,
    resistable: false,
};

function polarity(battle: BattleState, host: Ref<Unit>) {
    if (hasEffectiveEffect(battle, host, yin)) {
        return yin;
    }

    return hasEffectiveEffect(battle, host, yang) ? yang : null;
}

export function switchPolarity(battle: BattleState, host: Ref<Unit>) {
    const current = polarity(battle, host);

    return current === null
        ? battle
        : effects.install(battle, host, current === yin ? yang : yin, initial).state;
}

export function polarityDamage(same: number, different: number): SourceFormulaHook {
    return {
        id: "yin-yang/damage",
        priority: 0,
        invoke(battle, { request }, value) {
            const source = request.source && polarity(battle, request.source);
            const target = polarity(battle, request.target);
            if (!source || !target) {
                return { state: battle, value };
            }

            const multiplier = value.attack.multiplier * (source === target ? same : different);

            return { state: battle, value: { ...value, attack: { ...value.attack, multiplier } } };
        },
    };
}

export const switchContact: effects.Definition<object, Unit> = {
    id: "tile_yinyang_switch",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => switchPolarity(battle, self.ref.host),
};

const contactId = "terrain/yin-yang";

const inversions: effects.Definition<ReadonlySet<number>, null> = {
    id: "terrain/yin-yang/inversions",
    group: null,
    initialize: () => new Set<number>(),
};

function flippedTiles(battle: BattleState) {
    const current = effects
        .forHost(battle, null)
        .find((effect) => effect.definition === inversions && effect.lifecycle === "ACTIVE");

    return current && effects.get(battle, ref(current), inversions);
}

function tileIndex(battle: BattleState, [x, y]: TilePosition) {
    return y * battle.battlefield.map.columns + x;
}

function applyColor(
    battle: BattleState,
    host: Ref<Unit>,
    scope: Ref<effects.Effect>,
    position: TilePosition,
    params: YinYangParams,
) {
    const flipped = flippedTiles(battle)?.state.has(tileIndex(battle, position)) ?? false;
    const color = params.yang === flipped ? yin : yang;

    return effects.install(battle, host, color, { ...initial, scopes: [scope] }).state;
}

export function tileContact(params: YinYangParams): effects.Definition<object, Unit> {
    const hook = polarityDamage(params.same, params.different);

    return {
        id: contactId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            const position = World.toTile(host.get(battle)!.position);
            battle = update(battle, host, setHook(sourceFormula, hook));

            return applyColor(battle, host, ref(self), position, params);
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(sourceFormula, hook.id)),
    };
}

export function flip(battle: BattleState, position: TilePosition) {
    const tile = get(battle.battlefield.map, position, yinYang);
    if (tile === undefined) {
        return battle;
    }

    let field = flippedTiles(battle);
    if (!field) {
        const installed = effects.install(battle, null, inversions, initial);
        battle = installed.state;
        field = installed.value ? effects.get(battle, installed.value, inversions) : undefined;

        if (!field) {
            return battle;
        }
    }

    const index = tileIndex(battle, position);
    const indices = new Set(field.state);
    if (!indices.delete(index)) {
        indices.add(index);
    }

    battle =
        indices.size === 0
            ? effects.remove(battle, ref(field))
            : effects.setState(battle, ref(field), indices);

    for (const unit of all(battle)) {
        const [x, y] = World.toTile(unit.position);
        if (x !== position[0] || y !== position[1]) {
            continue;
        }

        const host = ref(unit);
        const contact = effects
            .forHost(battle, host)
            .find((effect) => effect.definition.id === contactId && effect.lifecycle === "ACTIVE");
        if (contact) {
            battle = applyColor(
                battle,
                host,
                ref(contact),
                position,
                tile.definition.terrain.params,
            );
        }
    }

    return battle;
}
