import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { World } from "../../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../../core/unit/capability/classification/index.js";
import * as elemental from "../../../../../../core/unit/capability/elemental/index.js";
import {
    resolveAttack,
    type Offense,
} from "../../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { all, removeHook, setHook, update, type Unit } from "../../../../../../core/unit/index.js";
import { entryAura } from "../../../../../common/aura.js";
import type { Parameters } from "../parameters.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Source = Unit & Sided & Offense;

const mark: effects.Definition<object, Unit> = {
    id: "clementia/erosion-mark",
    group: null,
    initialize: () => ({}),
};
const exclusion: effects.Definition<object, Unit> = {
    id: "clementia/rocket-target",
    group: null,
    initialize: () => ({}),
};
const ground = targeting.inLayers(["GROUND"]);
const category = targeting.inCategories(["DEFAULT"]);

export function listener(markTicks: number) {
    const child = {
        id: "clementia/erosion-listener",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(elemental.burstStarted, {
                    id: `@effect/${self.id}/mark`,
                    priority: 0,
                    invoke(battle, { host, event }) {
                        const target = host.get(battle)!;
                        const source = self.source?.get(battle);
                        if (
                            event.state.type === "EROSION" &&
                            source?.lifecycle === "ACTIVE" &&
                            hasSide(source) &&
                            targeting.damage(source)(battle)(target) &&
                            ground(target) &&
                            category(target)
                        ) {
                            battle = effects.install(battle, host, mark, {
                                source: self.source,
                                scopes: [ref(self)],
                                expiration: effects.duration(markTicks),
                                enabled: true,
                                resistable: false,
                                durable: false,
                            }).state;
                        }

                        return { state: battle, value: undefined };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(elemental.burstStarted, `@effect/${self.id}/mark`),
            ),
    } satisfies effects.Definition<object, Unit & elemental.Elemental>;
    const enemy = side("ENEMY");

    return entryAura(
        "clementia/erosion-aura",
        child,
        (_battle, _source, target): target is Unit & elemental.Elemental =>
            enemy(target) && elemental.hasElemental(target),
    );
}

interface Rocket {
    readonly source: Ref<Source>;
    readonly launched: number;
}

const rocketId = "projectile_chr_clemnt_s3";

function selectTarget(battle: BattleState, source: Source) {
    const occupied = projectiles
        .all(battle)
        .filter((self) => self.lifecycle === "ACTIVE" && self.definition.id === rocketId);
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(ground)
        .filter(category)
        .filter((target) => {
            const marks = effects
                .forHost(battle, ref(target))
                .filter((effect) => effect.lifecycle === "ACTIVE" && effect.source === ref(source));
            if (
                !marks.some((effect) => effect.definition === mark) ||
                marks.some((effect) => effect.definition === exclusion)
            ) {
                return false;
            }

            const tile = World.toTile(target.position);

            return !occupied.some((self) => Vec2.equal(self.position, tile));
        });

    return topK(candidates, 1, targeting.distance(source.position))[0];
}

function bombardment(skill: Skill): projectiles.Definition<Rocket> {
    const cross = fromTiles(skill.cross, "RIGHT");

    return {
        id: rocketId,
        onTick(battle, self) {
            const { source, launched } = self.state;
            const owner = source.get(battle);
            if (owner?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }

            const elapsed = battle.tick - launched;
            if (elapsed >= skill.lifetimeTicks) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (elapsed % TICKS_PER_SECOND !== 0) {
                return battle;
            }

            const targets = all(battle)
                .filter(targeting.damage(owner)(battle))
                .filter(ground)
                .filter(category)
                .filter(targeting.inRange(self.position, cross))
                .map(ref);

            for (const target of targets) {
                for (const type of ["PHYSICAL", "ELEMENTAL"] as const) {
                    const current = source.get(battle);
                    if (
                        current?.lifecycle !== "ACTIVE" ||
                        ref(self).get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        return battle;
                    }

                    const physical = type === "PHYSICAL";
                    battle = damage.deal(
                        battle,
                        damage.createRequest({
                            source,
                            target,
                            attackHit: null,
                            applyWay: physical ? "MELEE" : "NONE",
                            parameters: {
                                type,
                                attack: {
                                    power: resolveAttack(battle, current),
                                    multiplier: physical ? skill.physical : skill.elemental,
                                },
                            },
                        }),
                    ).state;
                }
            }

            return battle;
        },
    };
}

export function createLauncher(skill: Skill) {
    const definition = bombardment(skill);

    return (battle: BattleState, source: Source, active: skills.ActivationRef) => {
        const target = selectTarget(battle, source);
        if (!target) {
            return battle;
        }

        const rocket = projectiles.initialize(battle, {
            definition,
            position: World.toTile(target.position),
            side: source.side.value,
            state: { source: ref(source), launched: battle.tick },
        });
        battle = projectiles.add(rocket.state, rocket.value);
        battle = effects.install(battle, ref(target), exclusion, {
            source: ref(source),
            scopes: [],
            expiration: effects.duration(skill.exclusionTicks),
            enabled: true,
            resistable: false,
            durable: false,
        }).state;

        return skills.check(skills.consume(battle, active, 1).state, active);
    };
}
