import * as THREE from "three";
import type { MarkerView, TileCoord } from "arkbattle-web";

function gate(color: number, exit: boolean) {
    const group = new THREE.Group();
    const face = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
    });
    const bright = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
    });
    const edge = new THREE.BoxGeometry(1, 1, 1);
    group.add(new THREE.Mesh(edge, face));
    function stroke(from: THREE.Vector3, to: THREE.Vector3, width: number) {
        const bar = new THREE.Mesh(edge, bright);
        const vector = to.clone().sub(from);
        bar.position.copy(from).lerp(to, 0.5);
        bar.scale.set(width, width, vector.length() + width / 2);
        bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vector.normalize());
        group.add(bar);
    }
    const edges = new THREE.EdgesGeometry(edge);
    const points = edges.getAttribute("position");
    for (let i = 0; i < points.count; i += 2) {
        stroke(
            new THREE.Vector3().fromBufferAttribute(points, i),
            new THREE.Vector3().fromBufferAttribute(points, i + 1),
            0.022,
        );
    }
    edges.dispose();
    const a = new THREE.Vector3(-0.22, -0.16, 0.51);
    const b = new THREE.Vector3(0, 0.24, 0.51);
    const c = new THREE.Vector3(0.22, -0.16, 0.51);
    stroke(a, b, 0.036);
    stroke(b, c, 0.036);
    stroke(c, a, 0.036);
    if (!exit) {
        stroke(new THREE.Vector3(0, 0.08, 0.51), new THREE.Vector3(0, -0.02, 0.51), 0.036);
        stroke(new THREE.Vector3(0, -0.09, 0.51), new THREE.Vector3(0, -0.1, 0.51), 0.036);
    }
    return {
        group,
        dispose() {
            edge.dispose();
            bright.dispose();
            face.dispose();
        },
    };
}

export class Gates {
    readonly group = new THREE.Group();
    private readonly start = gate(0xff432f, false);
    private readonly end = gate(0x55efff, true);
    private signature = "";

    sync(markers: readonly MarkerView[], entrances: readonly TileCoord[]) {
        const signature =
            markers.map((m) => m.type + m.position.join(",")).join(";") + "|" + entrances.join(";");
        if (signature === this.signature) {
            return;
        }
        this.signature = signature;
        this.group.clear();
        const place = (model: THREE.Group, [x, y]: TileCoord) => {
            const instance = model.clone();
            instance.position.set(x, 0.51, -y);
            this.group.add(instance);
        };
        for (const { type, position } of markers) {
            if (type === "END" || type === "START") {
                place(type === "END" ? this.end.group : this.start.group, position);
            }
        }
        for (const tile of entrances) {
            place(this.start.group, tile);
        }
    }

    dispose() {
        this.group.clear();
        this.start.dispose();
        this.end.dispose();
    }
}
