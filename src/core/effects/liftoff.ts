import { forHost, type Definition } from "../effect/index.js";
import { compose, update, type Unit } from "../unit/index.js";
import { blocker } from "../unit/capability/blocking/index.js";
import * as targetable from "../unit/capability/targetable/capability.js";
import { motionTargetFreeRestriction } from "./visibility.js";

type Host = Unit & blocker.Blocker & targetable.Targetable;

export const liftoff: Definition<object, Host> = {
    id: "space/liftoff",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        return update(
            battle,
            self.ref.host,
            compose(
                blocker.setRule(blocker.air),
                targetable.setRestriction({
                    id: `@effect/${self.id}/motion-target-free`,
                    group: null,
                    value: motionTargetFreeRestriction,
                }),
            ),
        );
    },
    onDisable(battle, self) {
        const host = self.ref.host;
        const anotherActive = forHost(battle, host).some(
            (effect) => effect.definition === liftoff && effect.lifecycle === "ACTIVE",
        );
        const remove = targetable.removeRestriction(`@effect/${self.id}/motion-target-free`);

        return update(
            battle,
            host,
            anotherActive
                ? remove
                : compose(remove, blocker.setRule(host.get(battle)!.definition.blocker.rule)),
        );
    },
};
