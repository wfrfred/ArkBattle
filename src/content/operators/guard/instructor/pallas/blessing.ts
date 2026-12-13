import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import {
    composeEffect,
    install,
    remove,
    type Definition,
    type Group,
} from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { profession, side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasOffense, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";
import { peak } from "./peak.js";

type Recipient = Unit & vitality.Vitality & Offense & Blocker & Occupancy;

const ordinary = profession(
    ["VANGUARD", "GUARD", "DEFENDER", "SNIPER", "CASTER", "MEDIC", "SUPPORTER", "SPECIALIST"],
    false,
);
const group = {
    id: "pallas/blessing",
    type: "DEFAULT",
    priority: 0,
    partition: (battle, source) =>
        source === null ? null : (cardForUnit(battle, source) ?? source),
} satisfies Group;
const stop: Definition<object, Unit> = {
    id: "pallas/blessing-stop",
    group: { ...group, priority: 1 },
    initialize: () => ({}),
};

export function blessing(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    front: Parameters["front"],
) {
    const bonus: Definition<object, Recipient> = {
        id: group.id,
        group,
        initialize: () => ({}),
        onInstall(battle, self) {
            const { host } = self.ref;
            if (host === self.source) {
                return battle;
            }

            const tile = getTile(battle.battlefield.map, host.get(battle)!.occupancy.tile);
            if (tile?.state.elevation !== "LOWLAND") {
                return remove(battle, ref(self));
            }

            return install(battle, self.source!, stop, {
                source: self.source,
                scopes: [ref(self)],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "INFINITE" },
            }).state;
        },
        onEnable(battle, self) {
            const id = `@effect/${self.id}/blessing`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ multiplier: skill.defense })],
                    }),
                    blocker.setCapacityContribution({
                        id,
                        group: null,
                        value: [{ type: "ADD", value: skill.block }],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/blessing`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    blocker.removeCapacityContribution(id),
                ),
            );
        },
    };
    const condition = peak("pallas/blessing-peak", skill.peak);
    const child = composeEffect<object, Recipient, [typeof condition]>(bonus, [condition]);

    return contactAura(
        "pallas/blessing-field",
        child,
        (battle, source: Unit & Occupancy) =>
            all(battle)
                .filter(side("ALLY"))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(front, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Recipient =>
            vitality.living(target) &&
            ordinary(target) &&
            hasOffense(target) &&
            blocker.hasBlocker(target) &&
            hasOccupancy(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}
