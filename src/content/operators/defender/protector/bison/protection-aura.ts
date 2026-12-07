import { inCategories } from "../../../../../core/battle/targeting/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { diff } from "../../../../../core/common/collection/diff.js";
import type { Ref } from "../../../../../core/common/ref.js";
import {
    install,
    ref as effectRef,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import type { Modifier } from "../../../../../core/common/modifier.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../../core/geometry/range.js";
import {
    hasClassification,
    type Classification,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasDirection, hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, update, type Unit } from "../../../../../core/unit/index.js";

const inDefaultCategory = inCategories(["DEFAULT"]);

type Target = Unit & vitality.Vitality;

interface Aura {
    readonly children: ReadonlyMap<Ref<Target>, Ref<Effect>>;
}

type Parent = Ref<Effect<Aura, Unit>>;

export function protectionAura(
    id: string,
    tiles: readonly TilePosition[],
    modifier: Modifier,
    accepts: (target: Unit & Classification) => boolean,
): Definition<Aura, Unit> {
    function eligible(battle: BattleState, source: Unit, target: Target): boolean {
        if (
            source.lifecycle !== "ACTIVE" ||
            !isPresent(source) ||
            !vitality.living(target) ||
            !isPresent(target) ||
            source.ref === target.ref ||
            !hasClassification(target) ||
            target.definition.classification.side !== "ALLY" ||
            !accepts(target) ||
            !inDefaultCategory(target) ||
            !hasDirection(source)
        ) {
            return false;
        }

        const tile = hasOccupancy(target) ? target.occupancy.tile : World.toTile(target.position);

        return (
            containsTile(source.occupancy.tile, tiles, source.occupancy.direction)(tile) &&
            allowsRestrictions(battle, source)(target)
        );
    }

    const child: Definition<object, Target> = {
        id: `${id}/recipient`,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value(state, target) {
                        const source = self.source?.get(state);

                        return source !== undefined && eligible(state, source, target)
                            ? [modifier]
                            : [];
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };

    function attach(battle: BattleState, identity: Parent, candidate: Ref<Target>): BattleState {
        const self = identity.get(battle);
        if (self?.lifecycle !== "ACTIVE" || !self.enabled) {
            return battle;
        }

        const source = self.ref.host.get(battle);
        const target = candidate.get(battle);
        if (source === undefined || target === undefined || !eligible(battle, source, target)) {
            return battle;
        }

        const installed = self.state.children.get(candidate)?.get(battle);
        if (installed !== undefined && installed.lifecycle !== "ENDING") {
            return battle;
        }

        const result = install(battle, candidate, child, {
            source: self.ref.host,
            scopes: [identity],
            resistable: false,
            expiration: { type: "INFINITE" },
            enabled: true,
        });
        battle = result.state;

        const recipient = result.value;
        if (recipient === null) {
            return battle;
        }

        const attached = recipient.get(battle);
        if (attached === undefined || attached.lifecycle === "ENDING") {
            return battle;
        }

        const current = identity.get(battle);
        const currentSource = current?.ref.host.get(battle);
        const currentTarget = candidate.get(battle);
        if (
            current?.lifecycle !== "ACTIVE" ||
            !current.enabled ||
            currentSource === undefined ||
            currentTarget === undefined ||
            !eligible(battle, currentSource, currentTarget)
        ) {
            return remove(battle, recipient);
        }

        const previous = current.state.children.get(candidate)?.get(battle);
        if (previous !== undefined && previous.lifecycle !== "ENDING") {
            return remove(battle, recipient);
        }

        return setState(battle, identity, {
            children: new Map(current.state.children).set(candidate, recipient),
        });
    }

    function detach(battle: BattleState, identity: Parent, candidate: Ref<Target>): BattleState {
        const self = identity.get(battle);
        if (self?.lifecycle !== "ACTIVE" || !self.enabled) {
            return battle;
        }

        const existing = self.state.children.get(candidate);
        if (existing === undefined) {
            return battle;
        }

        const source = self.ref.host.get(battle);
        const target = candidate.get(battle);
        if (source !== undefined && target !== undefined && eligible(battle, source, target)) {
            return battle;
        }

        const children = new Map(self.state.children);
        children.delete(candidate);
        battle = setState(battle, identity, { children });

        return remove(battle, existing);
    }

    function refreshAll(battle: BattleState, self: Effect<Aura, Unit>): BattleState {
        const identity = effectRef(self);
        const source = self.ref.host.get(battle);
        if (source === undefined) {
            return battle;
        }

        const candidates = all(battle)
            .filter(vitality.hasVitality)
            .filter((target) => eligible(battle, source, target))
            .map(ref);
        const { removed, kept, added } = diff(self.state.children.keys(), candidates);

        for (const candidate of removed) {
            battle = detach(battle, identity, candidate);
        }

        for (const candidate of kept) {
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE" || !current.enabled) {
                return battle;
            }

            const child = current.state.children.get(candidate)?.get(battle);
            if (child === undefined || child.lifecycle === "ENDING") {
                battle = attach(battle, identity, candidate);
            }
        }

        for (const candidate of added) {
            battle = attach(battle, identity, candidate);
        }

        return battle;
    }

    return {
        id,
        group: null,
        initialize: () => ({ children: new Map() }),
        onEnable(battle, self) {
            const identity = effectRef(self);
            battle = observers.setHook(battle, observers.entered, {
                id: `${id}/${self.id}`,
                priority: 0,
                invoke: (state, target) => ({
                    state: vitality.hasVitality(target)
                        ? attach(state, identity, ref(target))
                        : state,
                    value: undefined,
                }),
            });

            return refreshAll(battle, self);
        },
        onTick: refreshAll,
        onDisable(battle, self) {
            battle = observers.removeHook(battle, observers.entered, `${id}/${self.id}`);
            battle = setState(battle, effectRef(self), { children: new Map() });

            for (const child of self.state.children.values()) {
                battle = remove(battle, child);
            }

            return battle;
        },
    };
}
