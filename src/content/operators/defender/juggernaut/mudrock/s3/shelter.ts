import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { diff } from "../../../../../../core/common/collection/diff.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import {
    composeEffect,
    install,
    ref,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../../core/effect/index.js";
import {
    frozenAnti,
    silenceAnti,
    stunAnti,
} from "../../../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../../../core/effects/protection.js";
import * as action from "../../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import * as locomotion from "../../../../../../core/unit/capability/locomotion/index.js";
import { all, compose, update, type Unit } from "../../../../../../core/unit/index.js";
import type { Parameters } from "../parameters.js";
import type { Mudrock } from "../unit.js";

type Target = Unit & locomotion.Locomotion;

type Child = Ref<Effect<object, Target>>;

type S3 = Extract<Parameters["skill"], { type: "S3" }>;

interface ShelterState {
    readonly targets: ReadonlyMap<Ref<Target>, Child>;
}

export function createShelter({ range, moveSpeed }: S3) {
    const slow: Definition<object, Target> = {
        id: "mudrock/s3-slow",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/mudrock-slow`,
                    group: null,
                    value: [modifier({ finalScaler: 1 + moveSpeed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.removeSpeedContribution(`@effect/${self.id}/mudrock-slow`),
            ),
    };

    function refresh(battle: BattleState, self: Effect<ShelterState, Mudrock>): BattleState {
        const host = self.ref.host.get(battle);
        if (host?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const identity = ref(self);
        const wanted = all(battle)
            .filter(targeting.damage(host)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(host.position, fromTiles(range, host.occupancy.direction)))
            .filter(locomotion.hasLocomotion)
            .map(ref);

        const previous = self.state.targets;
        let live: Map<Ref<Target>, Child> | undefined;

        for (const [target, child] of previous) {
            if (child.get(battle) === undefined) {
                live ??= new Map(previous);
                live.delete(target);
            }
        }

        if (live !== undefined) {
            battle = setState(battle, identity, { targets: live });
        }

        const { removed, added } = diff((live ?? previous).keys(), wanted);

        for (const target of removed) {
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const child = current.state.targets.get(target);
            if (child === undefined) {
                continue;
            }

            const remaining = new Map(current.state.targets);
            remaining.delete(target);
            battle = setState(battle, identity, { targets: remaining });
            battle = remove(battle, child);
        }

        for (const target of added) {
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (current.state.targets.has(target)) {
                continue;
            }

            const installed = install(battle, target, slow, {
                source: self.ref.host,
                scopes: [identity],
                resistable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            battle = installed.state;

            if (installed.value !== null) {
                const latest = identity.get(battle);
                if (latest?.lifecycle !== "ACTIVE") {
                    return remove(battle, installed.value);
                }

                battle = setState(battle, identity, {
                    targets: new Map(latest.state.targets).set(target, installed.value),
                });
            }
        }

        return battle;
    }

    const lock: Definition<ShelterState, Mudrock> = {
        id: "mudrock/s3-lock",
        group: null,
        initialize: () => ({ targets: new Map() }),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/mudrock-shelter`;
            const restriction = { id, group: null, value: { allows: () => false } };
            battle = update(
                battle,
                self.ref.host,
                compose(action.setRestriction(restriction), blocker.setRestriction(restriction)),
            );

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = action.cancelForUnit(battle, self.ref.host, "MODE_CHANGED");
            const current = ref(self).get(battle);

            return current?.lifecycle === "ACTIVE" ? refresh(battle, current) : battle;
        },
        onTick: refresh,
        onDisable(battle, self) {
            const id = `@effect/${self.id}/mudrock-shelter`;
            battle = setState(battle, ref(self), { targets: new Map() });
            battle = update(
                battle,
                self.ref.host,
                compose(action.removeRestriction(id), blocker.removeRestriction(id)),
            );

            for (const child of self.state.targets.values()) {
                battle = remove(battle, child);
            }

            return battle;
        },
    };

    const shelter: Definition<object, Mudrock> = {
        id: "mudrock/s3-shelter",
        group: null,
        initialize: () => ({}),
    };

    return composeEffect(shelter, [invincible, stunAnti, frozenAnti, silenceAnti, lock]);
}
