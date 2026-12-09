import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    forHost,
    install,
    setEnabled,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { containsTile, fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import {
    hasSide,
    profession,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { presentEnemy } from "../../../../common/targeting.js";
import { eliteEnemy } from "./attack.js";
import type { Parameters } from "./parameters.js";

type Recipient = units.Unit & offense.Offense;

type Host = units.Unit & Sided & Occupancy & Range & Blocker;

function hasHost(unit: units.Unit): unit is Host {
    return hasSide(unit) && hasOccupancy(unit) && hasRange(unit) && blocker.hasBlocker(unit);
}

function hasElite(battle: BattleState, source: Host): boolean {
    const inRange = containsTile(
        source.occupancy.tile,
        source.range.tiles,
        source.occupancy.direction,
    );

    return (
        blockedUnits(battle, ref(source)).some(eliteEnemy) ||
        units
            .all(battle)
            .filter(presentEnemy)
            .filter(eliteEnemy)
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .some((target) => inRange(World.toTile(target.position)))
    );
}

interface Sample {
    readonly nextTick: number;
    readonly attack: number | null;
}

function aura(talent: Parameters["talent"], scale: number, enhanced: boolean) {
    const id = "olga/talent-attack";

    function sample(battle: BattleState, self: Effect<Sample, Recipient>) {
        const source = self.source?.get(battle);
        if (source === undefined || !hasHost(source)) {
            return battle;
        }

        const attack =
            scale * (talent.attack + (hasElite(battle, source) ? talent.eliteAttack : 0));
        battle = setState(battle, ref(self), { nextTick: battle.tick + 3, attack });

        return self.state.attack === attack
            ? battle
            : units.update(
                  battle,
                  self.ref.host,
                  offense.setAttackContribution({
                      id: `@effect/${self.id}/attack`,
                      group: null,
                      value: [modifier({ multiplier: attack })],
                  }),
              );
    }

    const child: Definition<Sample, Recipient> = {
        id,
        group: enhanced
            ? null
            : { id, type: "DEFAULT", priority: 0, partition: (_battle, source) => source },
        initialize: () => ({ nextTick: 0, attack: null }),
        onEnable: sample,
        onTick: (battle, self) =>
            battle.tick >= self.state.nextTick ? sample(battle, self) : battle,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { nextTick: 0, attack: null });

            return units.update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            );
        },
    };

    const ordinaryProfession = profession(
        ["VANGUARD", "GUARD", "DEFENDER", "SNIPER", "CASTER", "MEDIC", "SUPPORTER", "SPECIALIST"],
        false,
    );

    return contactAura(
        "olga/talent-field",
        child,
        (battle, source: Host) =>
            units
                .all(battle)
                .filter(side(source.side.value))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(talent.range, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Recipient =>
            living(target) &&
            ordinaryProfession(target) &&
            offense.hasOffense(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

export function createTalent({ talent, skill }: Parameters) {
    const normal = aura(talent, 1, false);
    const enhanced = skill.type === "S2" ? aura(talent, skill.talentScale, true) : null;
    const hooks = Hooks.empty().set(units.entered, {
        id: "olga/talent",
        priority: 0,
        invoke(battle, unit) {
            if (!hasHost(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);

            for (const definition of [normal, enhanced]) {
                if (definition !== null) {
                    battle = install(battle, host, definition, {
                        source: host,
                        scopes: [],
                        resistable: false,
                        durable: false,
                        expiration: { type: "INFINITE" },
                        enabled: definition === normal,
                    }).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });

    function switchMode(battle: BattleState, host: Ref<Host>, active: boolean) {
        const disable = active ? normal : enhanced;
        const enable = active ? enhanced : normal;

        for (const definition of [disable, enable]) {
            const attached = forHost(battle, host).find(
                (effect) => effect.definition === definition,
            );
            if (attached !== undefined) {
                battle = setEnabled(battle, ref(attached), definition === enable);
            }
        }

        return battle;
    }

    return { hooks, switchMode };
}

export type Talent = ReturnType<typeof createTalent>;
