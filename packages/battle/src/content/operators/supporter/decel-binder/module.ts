import * as targeting from "../../../../core/battle/targeting/index.js";
import { contactAura } from "../../../common/aura.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { hasRange, type Range } from "../../../../core/unit/capability/range/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref } from "../../../../core/common/ref.js";
import { install, setState, type Definition } from "../../../../core/effect/index.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { hasOccupancy, type Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../core/unit/index.js";
import { presentEnemy } from "../../../common/targeting.js";
import { by } from "../../../../core/common/predicate.js";
import { containsTile, fromTiles } from "../../../../core/geometry/range.js";

const recoveryId = "decel-binder/module-recovery";

interface Recovery {
    readonly present: boolean;
}

function recovery(
    speed: number,
    range: readonly TilePosition[],
): Definition<Recovery, units.Unit & skills.SkillCapability> {
    return {
        id: recoveryId,
        group: null,
        initialize: () => ({ present: false }),
        onTick(battle, self) {
            const owner = self.ref.host.get(battle);
            if (
                owner?.lifecycle !== "ACTIVE" ||
                !hasOccupancy(owner) ||
                owner.occupancy.direction === null
            ) {
                return battle;
            }

            const present = units
                .all(battle)
                .filter(presentEnemy)
                .filter(
                    by(
                        (target: units.Unit) => World.toTile(target.position),
                        containsTile(
                            World.toTile(owner.position),
                            range,
                            owner.occupancy.direction,
                        ),
                    ),
                )
                .some(() => true);
            if (present === self.state.present) {
                return battle;
            }

            battle = setState(battle, ref(self), { present });

            return units.update(
                battle,
                self.ref.host,
                present
                    ? skills.setSpContribution("recoverySpeed", {
                          id: recoveryId,
                          group: null,
                          value: [modifier({ addition: speed })],
                      })
                    : skills.removeSpContribution("recoverySpeed", recoveryId),
            );
        },
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { present: false });

            return units.update(
                battle,
                self.ref.host,
                skills.removeSpContribution("recoverySpeed", recoveryId),
            );
        },
    };
}

export function recoverySpeed(speed: number, range: readonly TilePosition[]): Hooks {
    if (speed === 0) {
        return Hooks.empty();
    }

    const module = recovery(speed, range);

    return Hooks.empty().set(units.entered, {
        id: recoveryId,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            const current = host.get(battle);

            return {
                state:
                    current?.lifecycle === "ACTIVE" && skills.hasSkill(current)
                        ? install(battle, ref(current), module, {
                              source: host,
                              scopes: [],
                              enabled: true,
                              resistable: false,
                              durable: false,
                              expiration: { type: "INFINITE" },
                          }).state
                        : battle,
                value: undefined,
            };
        },
    });
}

type ContactSource = units.Unit & Sided & Range & Occupancy;

export function contactRecoverySpeed(speed: number): Hooks {
    if (speed === 0) {
        return Hooks.empty();
    }

    const marker = {
        id: "decel-binder/recovery-contact",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const source = self.source?.get(battle);

            return source !== undefined && skills.hasSkill(source)
                ? units.update(
                      battle,
                      ref(source),
                      skills.setSpContribution("recoverySpeed", {
                          id: `@effect/${self.id}/recovery`,
                          group: { id: recoveryId, priority: speed },
                          value: [modifier({ addition: speed })],
                      }),
                  )
                : battle;
        },
        onDisable(battle, self) {
            const source = self.source?.get(battle);

            return source !== undefined && skills.hasSkill(source)
                ? units.update(
                      battle,
                      ref(source),
                      skills.removeSpContribution("recoverySpeed", `@effect/${self.id}/recovery`),
                  )
                : battle;
        },
    } satisfies Definition<object, units.Unit>;
    const aura = contactAura(
        recoveryId,
        marker,
        (battle, source: ContactSource) =>
            units
                .all(battle)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is units.Unit =>
            targeting.damage(source, () => true)(battle)(target),
    );

    return Hooks.empty().set(units.entered, {
        id: recoveryId,
        priority: 0,
        invoke(battle, self) {
            const owner = ref(self).get(battle);
            if (
                owner?.lifecycle === "ACTIVE" &&
                hasSide(owner) &&
                hasRange(owner) &&
                hasOccupancy(owner) &&
                skills.hasSkill(owner)
            ) {
                battle = install(battle, ref(owner), aura, {
                    source: ref(owner),
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
