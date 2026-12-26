import * as THREE from "three";
import type { WorldCoord } from "../scene/index.js";
import type { BoardFraming } from "./board-mesh.js";
import { threeToWorld, worldToThree } from "./space.js";

/**
 * Oblique tactical camera: owns frustum framing, screen ray construction,
 * and 3D-to-screen projection. Coordinate transforms live in space.ts.
 */
export class BoardCamera {
    readonly camera: THREE.PerspectiveCamera;
    farTileWidth = Infinity;
    private readonly target = new THREE.Vector3();
    private readonly raycaster = new THREE.Raycaster();

    constructor() {
        this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
    }

    fitMap(
        rows: number,
        columns: number,
        viewportWidth: number,
        viewportHeight: number,
        framing?: BoardFraming,
    ): void {
        const aspect = Math.max(0.5, viewportWidth / Math.max(1, viewportHeight));
        this.camera.aspect = aspect;

        const [x, y] = framing?.center ?? [(columns - 1) / 2, (rows - 1) / 2 - 0.52];
        this.target.set(x, 0.1, -y);

        const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
        const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

        // Stronghold's battle optics: 30° from vertical, or 60° above horizontal.
        const pitchRad = THREE.MathUtils.degToRad(60);
        const spanX = framing?.width ?? (columns + 1.5) * 1.1;
        const spanY = framing?.height ?? (rows + 2.6) * Math.sin(pitchRad) * 1.1;

        const distForWidth = spanX / 2 / Math.tan(hFovRad / 2);
        const distForHeight = spanY / 2 / Math.tan(vFovRad / 2);
        const distance = Math.max(distForWidth, distForHeight);

        const offsetY = distance * Math.sin(pitchRad);
        const offsetZ = distance * Math.cos(pitchRad);

        this.camera.position.set(this.target.x, this.target.y + offsetY, this.target.z + offsetZ);
        this.camera.lookAt(this.target);
        this.camera.updateProjectionMatrix();
        this.camera.updateMatrixWorld();

        const farEdge = (column: number) =>
            this.worldToScreen([column, rows - 1], 0, viewportWidth, viewportHeight).x;
        this.farTileWidth = farEdge(1) - farEdge(0);
    }

    rayFromClient(clientX: number, clientY: number, rect: DOMRect): THREE.Raycaster {
        const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ndcY = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
        this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

        return this.raycaster;
    }

    raycastPlane(raycaster: THREE.Raycaster, planeY = 0): WorldCoord | null {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(plane, hit) === null) {
            return null;
        }

        return threeToWorld(hit);
    }

    worldToScreen(
        world: WorldCoord,
        y: number,
        viewportWidth: number,
        viewportHeight: number,
    ): { readonly x: number; readonly y: number; readonly visible: boolean } {
        return this.projectWorldPoint(worldToThree(world, y), viewportWidth, viewportHeight);
    }

    projectWorldPoint(
        point: THREE.Vector3,
        viewportWidth: number,
        viewportHeight: number,
    ): { readonly x: number; readonly y: number; readonly visible: boolean } {
        const projected = point.clone().project(this.camera);
        const visible = projected.z >= -1 && projected.z <= 1;

        return {
            x: (projected.x * 0.5 + 0.5) * viewportWidth,
            y: (-projected.y * 0.5 + 0.5) * viewportHeight,
            visible,
        };
    }
}
