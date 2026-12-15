import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { inCategories, inLayers, inRange } from "../../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import {
    hasProfession,
    side,
} from "../../../../../../core/unit/capability/classification/index.js";
import { resolveRangeTiles } from "../../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, type Unit } from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import { activeOwner, type Owner } from "../../../../common/summon-owner.js";
import {
    createRallyPoint,
    healFreeHooks,
    isRallyPoint,
    type RallyPoint,
} from "../../rally-point.js";
import { baseToken } from "../../token.js";
import { blockedProtection } from "../../trait.js";
import { tokenId, type Parameters } from "../parameters.js";

const markId = "closure/reinforcement";
const ally = side("ALLY");
const ground = inLayers(["GROUND"]);
const ordinary = inCategories(["DEFAULT"]);

export function markFor(battle: BattleState, source: Ref<Unit>, target: Unit) {
    return effects
        .forHost(battle, ref(target))
        .find(
            (effect) =>
                effect.definition.id === markId &&
                effect.source === source &&
                effect.lifecycle === "ACTIVE",
        );
}

export function isFriend(battle: BattleState, source: Ref<Unit>, target: Unit) {
    return markFor(battle, source, target) !== undefined;
}

export function coverage(center: RallyPoint) {
    return inRange(center.position, fromTiles(resolveRangeTiles(center), "RIGHT"));
}

function eligible(battle: BattleState, center: RallyPoint, target: Unit): boolean {
    return (
        ordinary(target) &&
        ally(target) &&
        hasProfession(target) &&
        target.definition.profession.base !== "TRAP" &&
        allowsRestrictions(battle, center)(target)
    );
}

export type OnMark = (
    battle: BattleState,
    target: Ref<Unit & Vitality>,
    mark: Ref<effects.Effect>,
) => BattleState;

type Center = RallyPoint & { readonly definition: ReturnType<typeof baseToken> };

export function createCenter(
    owner: Owner,
    parameters: Parameters["center"],
    onMark?: OnMark,
): Center["definition"] {
    const resolveOwner = activeOwner(owner);
    const mark: effects.Definition<object, Unit & Vitality> = {
        id: markId,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) => onMark?.(battle, self.ref.host, ref(self)) ?? battle,
    };
    const aura = contactAura(
        "closure/coverage",
        parameters.protection === null
            ? mark
            : effects.composeEffect(mark, [blockedProtection(parameters.protection)]),
        (battle, center: RallyPoint) =>
            all(battle)
                .filter(ground)
                .filter(coverage(center))
                .filter((target) => eligible(battle, center, target)),
        (_battle, _center, target): target is Unit & Vitality => living(target),
    );

    function activate(battle: BattleState, host: Ref<RallyPoint>) {
        const source = resolveOwner(battle);

        return source === undefined
            ? battle
            : effects.install(battle, host, aura, {
                  source,
                  scopes: [source],
                  expiration: { type: "INFINITE" },
                  enabled: true,
                  durable: true,
                  resistable: false,
              }).state;
    }

    const rally = createRallyPoint(
        parameters.refreshTicks,
        0,
        (battle, host) =>
            effects.removeMatching(
                battle,
                host,
                (effect) => effect.definition === aura,
                "RALLY_POINT",
            ),
        activate,
    );
    const base = baseToken(tokenId, owner, parameters);

    return {
        ...base,
        rallyPoint: true,
        deployable: { ...base.deployable, retreat: rally.retreat },
        hooks: healFreeHooks.merge(rally.hooks).set(entered, {
            id: aura.id,
            priority: 0,
            invoke: (battle, self) => ({
                state: isRallyPoint(self) ? activate(battle, ref(self)) : battle,
                value: undefined,
            }),
        }),
    };
}
