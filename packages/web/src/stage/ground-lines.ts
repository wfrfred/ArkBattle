import * as THREE from "three";

/** Flat strokes with world-space width, independent of WebGL lineWidth support. */
export class GroundLines {
    private readonly vertices: number[] = [];

    stroke(x: number, z: number, endX: number, endZ: number, width: number, y = 0): void {
        const dx = endX - x;
        const dz = endZ - z;
        const scale = width / (2 * Math.hypot(dx, dz));
        const ox = -dz * scale;
        const oz = dx * scale;
        this.vertices.push(
            x - ox,
            y,
            z - oz,
            x + ox,
            y,
            z + oz,
            endX + ox,
            y,
            endZ + oz,
            x - ox,
            y,
            z - oz,
            endX + ox,
            y,
            endZ + oz,
            endX - ox,
            y,
            endZ - oz,
        );
    }

    frame(radius: number, width: number): void {
        for (const edge of [-radius, radius]) {
            this.stroke(-radius, edge, radius, edge, width);
            this.stroke(edge, -radius, edge, radius, width);
        }
    }

    geometry(): THREE.BufferGeometry {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.vertices, 3));

        return geometry;
    }
}
