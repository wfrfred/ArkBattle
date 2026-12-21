import { blocked } from "../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, remove, type Definition, type Effect } from "../../../../../core/effect/index.js";
import { allyUntargetableRestriction } from "../../../../../core/effects/visibility.js";
import { bevelExpand, convexHull } from "../../../../../core/geometry/convex.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import {
    hasProfession,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, optional, update, type Unit } from "../../../../../core/unit/index.js";
import type { GroundArea } from "../../../../common/projectiles/area.js";
import * as pulse from "../../../../common/projectiles/arrival-pulse.js";
import { sample } from "../alchemy-unit.js";
import { flightTicks, link, unlink, type Anchor } from "./anchor.js";
import type { Parameters } from "./parameters.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Target = Unit & vitality.Vitality;

interface State {
    readonly source: Ref<Unit & Sided>;
    readonly selectionSource: Unit & Sided;
    readonly anchor: Ref<Anchor> | null;
    readonly boundary: readonly WorldPosition[];
    readonly attack: number;
    readonly groundArea: GroundArea;
    readonly window: pulse.Window;
    readonly contacts: ReadonlyMap<Ref<Unit>, Ref<Effect>>;
}

function at({ base, step, limit }: Skill["power"], stacks: number) {
    const value = base + stacks * step;

    return step > 0 ? Math.min(limit, value) : Math.max(limit, value);
}

function weaken(skill: Skill, stacks: number): Definition<object, Target> {
    const attack = at(skill.attack, stacks);

    return {
        id: "thorns-the-lodestar/s3-debuff",
        group: { type: "DEFAULT", id: "thorns-the-lodestar/s3-debuff", priority: Math.abs(attack) },
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/debuff`;
            const scale = (amount: number) => ({
                id,
                group: null,
                value: [modifier({ finalScaler: 1 + amount })],
            });

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(offense.hasOffense, offense.setAttackContribution(scale(attack))),
                    vitality.setContribution("defense", scale(at(skill.defense, stacks))),
                    vitality.setContribution("resistance", scale(at(skill.resistance, stacks))),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/debuff`;

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(offense.hasOffense, offense.removeAttackContribution(id)),
                    vitality.removeContribution("defense", id),
                    vitality.removeContribution("resistance", id),
                ),
            );
        },
    };
}

function targets(battle: BattleState, state: State) {
    const source = state.source.get(battle) ?? state.selectionSource;
    const inside = targeting.inConvexRegion(state.boundary);
    const allies = all(battle)
        .filter(vitality.living)
        .filter(isPresent)
        .filter(side(source.side.value))
        .filter(blocker.hasBlocker)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter((target) => !hasProfession(target) || target.definition.profession.base !== "TRAP")
        .filter(
            allowsRestrictions(
                battle,
                source,
                (restriction) => restriction === allyUntargetableRestriction,
            ),
        )
        .filter(inside);
    const held = new Set<Ref<Unit>>(allies.flatMap((ally) => blocked(battle, ref(ally))));

    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(side("ENEMY"))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter((unit) => inside(unit) || held.has(ref(unit)))
        .map(ref)
        .toArray();
}

function advance(battle: BattleState, self: projectiles.Projectile<State>, skill: Skill) {
    const { groundArea, window, attack, source, contacts } = self.state;
    const arrives = groundArea.startsAtTick;
    if (battle.tick < arrives) {
        return battle;
    }

    const region = ref(self);
    const step = pulse.advance(window, battle.tick, skill.intervalTicks);
    if (step.type === "EXPIRED") {
        return projectiles.remove(battle, region, "EXPIRED");
    }

    const selected = targets(battle, self.state);
    const wanted = new Set<Ref<Unit>>(selected);
    const remaining = new Map(contacts);

    for (const [target, child] of contacts) {
        if (!wanted.has(target)) {
            remaining.delete(target);
            battle = remove(battle, child, "CONTACT_ENDED");

            if (region.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }
        }
    }

    const active = region.get(battle)!;
    if (step.type === "WAIT") {
        return contacts.size === remaining.size
            ? battle
            : projectiles.update(battle, region, {
                  state: { ...active.state, contacts: remaining },
              });
    }

    const stacks = Math.min(
        skill.maxStacks,
        Math.floor((battle.tick - arrives) / skill.intervalTicks),
    );
    const debuff = weaken(skill, stacks);
    const power = attack * at(skill.power, stacks);
    battle = projectiles.update(battle, region, {
        state: { ...active.state, window: step.window, contacts: new Map() },
    });

    for (const target of selected) {
        if (region.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!vitality.canReceiveHp(battle, target)) {
            continue;
        }

        const child = install(battle, target, debuff, {
            source,
            scopes: [region],
            resistable: false,
            durable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + skill.intervalTicks },
            enabled: true,
        });
        battle = child.state;
        const current = region.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            break;
        }
        if (child.value !== null) {
            battle = projectiles.update(battle, region, {
                state: {
                    ...current.state,
                    contacts: new Map(current.state.contacts).set(target, child.value),
                },
            });
        }

        const request = damage.createRequest({
            source: null,
            killer: source,
            target,
            attackHit: null,
            attackType: "BUFF",
            applyWay: "NONE",
            parameters: { type: "ARTS", attack: { power } },
        });
        battle = damage.deal(battle, request).state;
    }

    return battle;
}

export function createRegion(skill: Skill, cacheScale: number) {
    const definition: projectiles.Definition<State> = {
        id: "projectile_chr_thorn2_s3_polygon",
        onTick: (battle, self) => advance(battle, self, skill),
        onEnd: (battle, self) =>
            self.state.anchor === null ? battle : unlink(battle, self.state.anchor, ref(self)),
    };

    return (
        battle: BattleState,
        source: Unit & Sided,
        points: readonly WorldPosition[],
        anchor: Anchor | undefined,
        attack: number,
        extensionTicks: number,
    ) => {
        const arrives = battle.tick + flightTicks;
        const cached = sample(attack, skill.durationTicks + extensionTicks, cacheScale);
        const hull = convexHull(
            anchor === undefined ? points : [...points, anchor.state.destination],
        );
        const created = projectiles.initialize<State, object, typeof definition>(battle, {
            definition,
            side: source.side.value,
            position: source.position,
            state: {
                source: ref(source),
                selectionSource: source,
                anchor: anchor === undefined ? null : ref(anchor),
                attack: cached.attack,
                groundArea: { startsAtTick: arrives, origins: points },
                boundary: bevelExpand(hull, 0.325),
                window: pulse.begin(arrives, cached.durationTicks),
                contacts: new Map(),
            },
        });
        battle = projectiles.add(created.state, created.value);

        return anchor === undefined ? battle : link(battle, anchor, ref(created.value));
    };
}
