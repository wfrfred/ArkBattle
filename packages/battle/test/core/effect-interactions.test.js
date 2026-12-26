// Contract: [effect](../../../../docs/architecture/effect.md).
import test from "node:test";
import assert from "node:assert/strict";
import { battle } from "../helpers/battle.js";
import * as effects from "../../dist/core/effect/index.js";
import { available } from "../../dist/core/lifetime/index.js";

const initial = {
    source: null, scopes: [], resistable: false, durable: false, enabled: true,
    expiration: { type: "INFINITE" },
};
const finite = (remaining, resistable = false) => ({
    ...initial, resistable, expiration: effects.duration(remaining),
});
const definition = (id, extras = {}) => ({ id, group: null, initialize: () => ({}), ...extras });
const contribution = (id, value, group = null) => ({ id, value, group });

test("admission precedes partition, merge, initialize and install, including with no host members", () => {
    let state = battle([]);
    const trace = [];
    const root = definition("root", {
        group: { id: "extends", type: "EXTEND", partition: () => { trace.push("partition"); return null; } },
        initialize() { trace.push("initialize"); return {}; },
        onInstall(b) { trace.push("install"); return b; },
    });
    const restriction = contribution("deny", { allows(b, context) {
        assert.equal(context.host, null);
        assert.equal(context.source, null);
        assert.equal(context.definition, root);
        assert.equal(context.resistable, true);
        return false;
    } });
    const admitted = effects.install(state, null, root, finite(3, true));
    state = effects.setAdmissionRestriction(admitted.state, null, restriction);
    const denied = effects.install(state, null, root, finite(9, true));
    assert.equal(denied.state, state);
    assert.equal(denied.value, null);
    assert.equal(admitted.value.get(state).expiration.remaining, 3);
    assert.deepEqual(trace, ["partition", "initialize", "install"]);

    const removed = effects.remove(state, admitted.value);
    assert.equal(effects.forHost(removed, null).toArray().length, 0);
    assert.equal(effects.install(removed, null, root, finite(9, true)).state, removed);
    assert.equal(effects.removeAdmissionRestriction(removed, null, "missing"), removed);
    const restored = effects.removeAdmissionRestriction(removed, null, restriction.id);
    assert.ok(effects.install(restored, null, root, finite(9, true)).value);
    assert.equal(effects.install(removed, null, root, finite(9, true)).value, null);
});

test("host rates filter before competing and keep consuming inactive duration without running onTick", () => {
    let state = battle([]);
    const provider = (id, factor, priority, applies = () => true) => contribution(
        id, { applies, factor: () => factor }, { id: "rate", priority },
    );
    state = effects.setRateContribution(state, null, provider("weak", 2, 0));
    state = effects.setRateContribution(state, null, provider("strong", 3, 1, (_, self) => self.resistable));
    state = effects.setRateContribution(state, null, provider("excluded", 4, 2, () => false));
    let ticks = 0;
    const def = definition("timed", { onTick(b) { ticks++; return b; } });
    const controlled = effects.install(state, null, def, finite(10, true));
    state = effects.advance(controlled.state);
    assert.equal(controlled.value.get(state).expiration.remaining, 7);
    state = effects.setEnabled(state, controlled.value, false);
    state = effects.removeRateContribution(state, null, "strong");
    state = effects.advance(state);
    assert.equal(controlled.value.get(state).expiration.remaining, 5);
    assert.equal(ticks, 1);
});

test("resistable and durable policies constrain merges and deadline changes", () => {
    const def = definition("timed", {group:{id:"stack",type:"STACK",maxCount:null,maxEffectiveCount:null,
        merge: (current) => current + 1, refreshAtMax:true,expirationPolicy:"END"}});
    const first = effects.install(battle([]), null, def, { ...finite(3, true), stackCount: 1 });
    assert.throws(() => effects.install(first.state, null, def, { ...finite(8), stackCount: 1 }), /resistable/);
    assert.throws(() => effects.install(first.state, null, def, {...finite(8, true), durable:true, stackCount: 1}), /durable/);
    assert.throws(() => effects.setExpiration(first.state, first.value, {type:"DEADLINE", tick:3}), /deadline/);
});

test("composition grants admission once, applies independent enable restrictions, and keeps component identity", () => {
    const trace = [];
    const part = definition("part", { onEnable(b) { trace.push("part+"); return b; }, onDisable(b) { trace.push("part-"); return b; }});
    const other = definition("other");
    const root = effects.composeEffect(definition("composite", {
        onInstall(b) {trace.push("install");return b;},
        onEnable(b) {trace.push("root+");return b;},
        onDisable(b) {trace.push("root-");return b;},
    }), [part,other]);
    assert.equal(effects.containsDefinition(root, part.id), true);
    assert.equal(effects.containsDefinition(root, root.id), true);
    assert.equal(effects.containsDefinition(part, root.id), false);
    const checks = [];
    let state = effects.setAdmissionRestriction(battle([]), null, contribution("deny-part-only", {
        allows(_, {definition}) { checks.push(definition.id); return definition !== part; },
    }));
    const installed = effects.install(state, null, root, finite(10, true));
    state = installed.state;
    assert.deepEqual(checks, ["composite"]);
    assert.deepEqual(trace, ["install","root+","part+"]);
    const [component, sibling] = effects.componentsOf(state, installed.value).toArray().map(effects.ref);
    assert.equal(component.get(state).componentOf, installed.value);
    assert.equal(component.get(state).resistable, false);
    assert.equal(component.get(state).expiration.type, "INFINITE");
    assert.equal(installed.value.get(state).resistable, true);
    state = effects.setEnableRestriction(state, null, contribution("suppress-part", {
        allows: (_, {self}) => self.definition !== part,
    }));
    assert.equal(installed.value.get(state).lifecycle, "ACTIVE");
    assert.equal(sibling.get(state).lifecycle, "ACTIVE");
    assert.equal(component.get(state).lifecycle, "INACTIVE");
    state = effects.setEnabled(state, installed.value, false);
    state = effects.removeEnableRestriction(state,null,"suppress-part");
    assert.equal(component.get(state).enabled, true);
    assert.equal(component.get(state).lifecycle, "INACTIVE");
    assert.equal(sibling.get(state).lifecycle, "INACTIVE");
    state = effects.setEnabled(state, component, false);
    state = effects.setEnabled(state, installed.value, true);
    assert.equal(component.get(state).lifecycle, "INACTIVE");
    assert.equal(sibling.get(state).lifecycle, "ACTIVE");
    state = effects.setEnabled(state, component, true);
    assert.equal(component.get(state).lifecycle, "ACTIVE");
    state = effects.remove(state, component);
    state = effects.setEnabled(state, installed.value, false);
    state = effects.setEnabled(state, installed.value, true);
    assert.deepEqual(effects.componentsOf(state,installed.value).toArray().map(effects.ref),[sibling]);
    state = effects.remove(state, installed.value);
    assert.equal(sibling.get(state), undefined);
    assert.equal(available(state,sibling), false);
});

test("components participate in global DEFAULT competition only while their parent is structurally active", () => {
    const low = definition("low", {group:{id:"global",type:"DEFAULT",priority:0}});
    const component = definition("component", {group:{id:"global",type:"DEFAULT",priority:1}});
    const root = effects.composeEffect(definition("root"),[component]);
    const standalone = effects.install(battle([]),null,low,initial);
    const first = effects.install(standalone.state,null,root,initial);
    const second = effects.install(first.state,null,root,initial);
    const [a] = effects.componentsOf(second.state,first.value).toArray().map(effects.ref);
    const [b] = effects.componentsOf(second.state,second.value).toArray().map(effects.ref);
    let state = second.state;
    assert.equal(a.get(state).lifecycle,"ACTIVE");
    assert.equal(b.get(state).lifecycle,"INACTIVE");
    assert.equal(standalone.value.get(state).lifecycle,"INACTIVE");
    state = effects.setEnabled(state,first.value,false);
    assert.equal(a.get(state).lifecycle,"INACTIVE");
    assert.equal(b.get(state).lifecycle,"ACTIVE");
    state = effects.setEnabled(state,b,false);
    assert.equal(standalone.value.get(state).lifecycle,"INACTIVE");
    state = effects.setEnabled(state,second.value,false);
    assert.equal(standalone.value.get(state).lifecycle,"ACTIVE");
    state = effects.setEnabled(state,first.value,true);
    assert.equal(a.get(state).lifecycle,"ACTIVE");
    state = effects.remove(state,first.value);
    assert.equal(a.get(state),undefined);
    assert.equal(standalone.value.get(state).lifecycle,"ACTIVE");
});

test("composition rejects nested or merging components and actual root/component DEFAULT collisions", () => {
    const shared = (priority) => ({id:"shared",type:"DEFAULT",priority});
    const component = definition("part",{group:shared(1)});
    const root = effects.composeEffect(definition("root"),[component]);
    assert.throws(() => effects.composeEffect(definition("nested"),[root]), /nested/);
    assert.throws(() => effects.composeEffect(definition("merge"),[definition("part",{group:{id:"shared",type:"UNIQUE"}})]), /DEFAULT/);
    assert.throws(() => effects.install(battle([]),null,{...definition("nested"),components:[root]},initial), /nested/);
    assert.throws(() => effects.install(battle([]),null,{...definition("merge"),components:[definition("part",{group:{id:"shared",type:"UNIQUE"}})]},initial), /DEFAULT/);
    const conflict = effects.composeEffect(definition("root2",{group:shared(0)}),[definition("other")]);
    const same = effects.composeEffect(definition("same",{group:shared(0)}),[component]);
    assert.throws(() => effects.install(battle([]),null,same,initial), /cannot share/);
    const first = effects.install(battle([]),null,root,initial);
    assert.throws(() => effects.install(first.state,null,conflict,initial), /cannot share/);
    const second = effects.install(battle([]),null,conflict,initial);
    assert.throws(() => effects.install(second.state,null,root,initial), /cannot share/);
    const separate = effects.composeEffect(definition("separate",{group:{...shared(0),partition:()=>null}}),[component]);
    assert.ok(effects.install(battle([]),null,separate,initial).value);
});

test("zero or reentrantly ended roots never activate components; a merge retains the original parts", () => {
    let enables = 0;
    const component = definition("part",{onEnable(b){enables++;return b;}});
    const zero = effects.composeEffect(definition("zero"),[component]);
    let state = effects.install(battle([]),null,zero,finite(0)).state;
    assert.equal(effects.forHost(state,null).toArray().length,0);
    const reentrant = effects.composeEffect(definition("ended",{onEnable(b,self){return effects.remove(b,effects.ref(self));}}),[component]);
    state = effects.install(state,null,reentrant,initial).state;
    assert.equal(effects.forHost(state,null).toArray().length,0);
    assert.equal(enables,0);
    const merging = effects.composeEffect(definition("merging",{group:{id:"merge",type:"EXTEND"}}),[component]);
    const one = effects.install(state,null,merging,finite(1));
    const [ref] = effects.componentsOf(one.state,one.value).toArray().map(effects.ref);
    const two = effects.install(one.state,null,merging,finite(3));
    assert.equal(two.value,one.value);
    assert.deepEqual(effects.componentsOf(two.state,two.value).toArray().map(effects.ref),[ref]);
    assert.equal(enables,1);
    state = effects.advance(effects.advance(effects.advance(two.state)));
    assert.equal(ref.get(state),undefined);
});

test("component reconciliation rereads the parent after reentrant component activation", () => {
    const trace = [];
    const first = definition("stops-parent", {
        onEnable(b, self) {
            trace.push("first+");
            return effects.setEnabled(b, self.componentOf, false);
        },
        onDisable(b) {
            trace.push("first-");
            return b;
        },
    });
    const second = definition("second", {
        onEnable(b) {
            trace.push("second+");
            return b;
        },
    });
    const root = effects.composeEffect(definition("root"), [first, second]);
    const installed = effects.install(battle([]), null, root, initial);
    assert.deepEqual(trace, ["first+", "first-"]);
    assert.equal(installed.value.get(installed.state).lifecycle, "INACTIVE");
    assert.ok(effects.componentsOf(installed.state, installed.value).toArray().every(
        self => self.enabled && self.lifecycle === "INACTIVE",
    ));
});
