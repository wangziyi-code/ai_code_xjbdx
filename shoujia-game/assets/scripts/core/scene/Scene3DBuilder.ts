import { _decorator, Component, Node, Vec3, Color, Quat, Camera, DirectionalLight, AmbientInfo, MeshRenderer, BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, PlaneGeometry, Material, Texture2D, gfx, director, Canvas, Layers, UITransform, Widget } from "cc";

const { ccclass, property } = _decorator;

/**
 * 3D场景构建器
 * 负责动态构建3D游戏场景：地形、基地、城墙、出生点、光照、相机
 * 挂载在Game场景的3D根节点上
 */
@ccclass("Scene3DBuilder")
export default class Scene3DBuilder extends Component {
    /** 3D场景根节点 */
    @property(Node)
    public scene3DRoot: Node | null = null;

    /** 3D相机节点 */
    @property(Node)
    public camera3DNode: Node | null = null;

    /** 基地节点（输出） */
    public baseNode: Node | null = null;
    /** 城墙节点（输出） */
    public wallNode: Node | null = null;
    /** 出生点节点（输出） */
    public spawnNode: Node | null = null;
    /** 玩家节点（输出） */
    public playerNode: Node | null = null;

    /** 地面材质 */
    private _groundMaterial: Material | null = null;
    /** 基地材质 */
    private _baseMaterial: Material | null = null;
    /** 城墙材质 */
    private _wallMaterial: Material | null = null;
    /** 出生点材质 */
    private _spawnMaterial: Material | null = null;

    onLoad(): void {
        this._initMaterials();
        this._buildScene();
    }

    // ==================== 材质初始化 ====================

    /**
     * 初始化基础材质
     */
    private _initMaterials(): void {
        // 地面材质 - 废土色
        this._groundMaterial = new Material();
        this._groundMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        this._groundMaterial.setProperty("mainColor", new Color(0x5c, 0x40, 0x33, 0xff));

        // 基地材质 - 暖棕色
        this._baseMaterial = new Material();
        this._baseMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        this._baseMaterial.setProperty("mainColor", new Color(0x8b, 0x5c, 0x38, 0xff));

        // 城墙材质 - 石灰色
        this._wallMaterial = new Material();
        this._wallMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        this._wallMaterial.setProperty("mainColor", new Color(0x88, 0x88, 0x80, 0xff));

        // 出生点材质 - 红色发光
        this._spawnMaterial = new Material();
        this._spawnMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        this._spawnMaterial.setProperty("mainColor", new Color(0xe7, 0x4c, 0x3c, 0xff));
    }

    // ==================== 场景构建 ====================

    /**
     * 构建完整3D场景
     */
    private _buildScene(): void {
        if (!this.scene3DRoot) {
            console.error("[Scene3DBuilder] 3D场景根节点未设置");
            return;
        }

        console.log("[Scene3DBuilder] 开始构建3D场景...");

        // 1. 创建地面
        this._buildGround();

        // 2. 创建基地
        this._buildBase();

        // 3. 创建城墙
        this._buildWall();

        // 4. 创建出生点
        this._buildSpawnPoint();

        // 5. 创建玩家占位
        this._buildPlayerPlaceholder();

        // 6. 设置光照
        this._setupLighting();

        // 7. 设置相机
        this._setupCamera();

        console.log("[Scene3DBuilder] 3D场景构建完成");
    }

    /**
     * 创建地面
     */
    private _buildGround(): void {
        const groundNode = new Node("Ground");
        groundNode.parent = this.scene3DRoot;
        groundNode.position = new Vec3(0, -0.5, 0);

        const meshRenderer = groundNode.addComponent(MeshRenderer);
        const planeGeometry = new PlaneGeometry();
        planeGeometry.reset({
            width: 40,
            length: 40,
            widthSegments: 10,
            lengthSegments: 10,
        });
        meshRenderer.mesh = planeGeometry;

        if (this._groundMaterial) {
            meshRenderer.setMaterial(this._groundMaterial, 0);
        }

        // 添加网格线效果（使用子节点）
        this._buildGridLines();
    }

    /**
     * 创建网格线
     */
    private _buildGridLines(): void {
        const gridNode = new Node("GridLines");
        gridNode.parent = this.scene3DRoot;
        gridNode.position = new Vec3(0, 0.01, 0);

        const gridMaterial = new Material();
        gridMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        gridMaterial.setProperty("mainColor", new Color(0x3d, 0x2b, 0x1f, 0x80));

        // 创建横线
        for (let i = -10; i <= 10; i += 2) {
            const lineNode = new Node(`GridLine_H_${i}`);
            lineNode.parent = gridNode;
            lineNode.position = new Vec3(0, 0, i);

            const meshRenderer = lineNode.addComponent(MeshRenderer);
            const boxGeo = new BoxGeometry();
            boxGeo.reset({ width: 40, height: 0.02, breadth: 0.05 });
            meshRenderer.mesh = boxGeo;
            meshRenderer.setMaterial(gridMaterial, 0);
        }

        // 创建竖线
        for (let i = -10; i <= 10; i += 2) {
            const lineNode = new Node(`GridLine_V_${i}`);
            lineNode.parent = gridNode;
            lineNode.position = new Vec3(i, 0, 0);

            const meshRenderer = lineNode.addComponent(MeshRenderer);
            const boxGeo = new BoxGeometry();
            boxGeo.reset({ width: 0.05, height: 0.02, breadth: 40 });
            meshRenderer.mesh = boxGeo;
            meshRenderer.setMaterial(gridMaterial, 0);
        }
    }

    /**
     * 创建基地（Low Poly堡垒）
     */
    private _buildBase(): void {
        this.baseNode = new Node("Base");
        this.baseNode.parent = this.scene3DRoot;
        this.baseNode.position = new Vec3(0, 0, 8);

        // 主体建筑 - 长方体
        const mainBody = new Node("MainBody");
        mainBody.parent = this.baseNode;
        mainBody.position = new Vec3(0, 0.5, 0);

        const bodyMesh = mainBody.addComponent(MeshRenderer);
        const bodyGeo = new BoxGeometry();
        bodyGeo.reset({ width: 3, height: 1, breadth: 2 });
        bodyMesh.mesh = bodyGeo;
        if (this._baseMaterial) {
            bodyMesh.setMaterial(this._baseMaterial, 0);
        }

        // 屋顶 - 三角锥
        const roof = new Node("Roof");
        roof.parent = this.baseNode;
        roof.position = new Vec3(0, 1.2, 0);

        const roofMesh = roof.addComponent(MeshRenderer);
        const roofGeo = new ConeGeometry();
        roofGeo.reset({ radialSegments: 4, height: 0.8, radius: 2 });
        roofMesh.mesh = roofGeo;
        roof.rotation = new Quat(0, 0.785, 0, 0.785); // 45度旋转

        const roofMaterial = new Material();
        roofMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        roofMaterial.setProperty("mainColor", new Color(0x6b, 0x42, 0x26, 0xff));
        roofMesh.setMaterial(roofMaterial, 0);

        // 门
        const door = new Node("Door");
        door.parent = this.baseNode;
        door.position = new Vec3(0, 0.3, 1.05);

        const doorMesh = door.addComponent(MeshRenderer);
        const doorGeo = new BoxGeometry();
        doorGeo.reset({ width: 0.8, height: 0.6, breadth: 0.1 });
        doorMesh.mesh = doorGeo;

        const doorMaterial = new Material();
        doorMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        doorMaterial.setProperty("mainColor", new Color(0x4a, 0x30, 0x20, 0xff));
        doorMesh.setMaterial(doorMaterial, 0);

        // 基地发光核心
        const core = new Node("Core");
        core.parent = this.baseNode;
        core.position = new Vec3(0, 0.5, 0);

        const coreMesh = core.addComponent(MeshRenderer);
        const coreGeo = new SphereGeometry();
        coreGeo.reset({ radius: 0.3, segments: 8 });
        coreMesh.mesh = coreGeo;

        const coreMaterial = new Material();
        coreMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        coreMaterial.setProperty("mainColor", new Color(0x00, 0xd4, 0xff, 0xff));
        coreMesh.setMaterial(coreMaterial, 0);
    }

    /**
     * 创建城墙
     */
    private _buildWall(): void {
        this.wallNode = new Node("Wall");
        this.wallNode.parent = this.scene3DRoot;
        this.wallNode.position = new Vec3(0, 0.3, 5);

        // 城墙主体
        const wallBody = new Node("WallBody");
        wallBody.parent = this.wallNode;

        const wallMesh = wallBody.addComponent(MeshRenderer);
        const wallGeo = new BoxGeometry();
        wallGeo.reset({ width: 12, height: 0.6, breadth: 0.4 });
        wallMesh.mesh = wallGeo;

        if (this._wallMaterial) {
            wallMesh.setMaterial(this._wallMaterial, 0);
        }

        // 城墙砖块纹理效果（子方块）
        const brickMaterial = new Material();
        brickMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        brickMaterial.setProperty("mainColor", new Color(0x99, 0x99, 0x90, 0xff));

        for (let x = -5; x <= 5; x += 1.2) {
            const brick = new Node(`Brick_${x}`);
            brick.parent = this.wallNode;
            brick.position = new Vec3(x, 0.35, 0);

            const brickMesh = brick.addComponent(MeshRenderer);
            const brickGeo = new BoxGeometry();
            brickGeo.reset({ width: 1, height: 0.1, breadth: 0.42 });
            brickMesh.mesh = brickGeo;
            brickMesh.setMaterial(brickMaterial, 0);
        }
    }

    /**
     * 创建敌人出生点
     */
    private _buildSpawnPoint(): void {
        this.spawnNode = new Node("SpawnPoint");
        this.spawnNode.parent = this.scene3DRoot;
        this.spawnNode.position = new Vec3(0, 0, -8);

        // 传送门圆环
        const ring = new Node("Ring");
        ring.parent = this.spawnNode;

        const ringMesh = ring.addComponent(MeshRenderer);
        const ringGeo = new CylinderGeometry();
        ringGeo.reset({
            radialSegments: 16,
            height: 0.2,
            radiusTop: 1.5,
            radiusBottom: 1.5,
        });
        ringMesh.mesh = ringGeo;

        if (this._spawnMaterial) {
            ringMesh.setMaterial(this._spawnMaterial, 0);
        }

        // 中心核心
        const core = new Node("Core");
        core.parent = this.spawnNode;
        core.position = new Vec3(0, 0.2, 0);

        const coreMesh = core.addComponent(MeshRenderer);
        const coreGeo = new SphereGeometry();
        coreGeo.reset({ radius: 0.5, segments: 8 });
        coreMesh.mesh = coreGeo;

        const coreMaterial = new Material();
        coreMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        coreMaterial.setProperty("mainColor", new Color(0xff, 0x55, 0x55, 0xff));
        coreMesh.setMaterial(coreMaterial, 0);

        // 地面标记
        const groundMark = new Node("GroundMark");
        groundMark.parent = this.spawnNode;
        groundMark.position = new Vec3(0, 0.01, 0);

        const markMesh = groundMark.addComponent(MeshRenderer);
        const markGeo = new CylinderGeometry();
        markGeo.reset({
            radialSegments: 16,
            height: 0.02,
            radiusTop: 2,
            radiusBottom: 2,
        });
        markMesh.mesh = markGeo;

        const markMaterial = new Material();
        markMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        markMaterial.setProperty("mainColor", new Color(0xe7, 0x4c, 0x3c, 0x40));
        markMesh.setMaterial(markMaterial, 0);
    }

    /**
     * 创建玩家占位节点
     */
    private _buildPlayerPlaceholder(): void {
        this.playerNode = new Node("Player");
        this.playerNode.parent = this.scene3DRoot;
        this.playerNode.position = new Vec3(0, 0.5, 6);

        // 玩家身体 - 圆柱体
        const body = new Node("Body");
        body.parent = this.playerNode;

        const bodyMesh = body.addComponent(MeshRenderer);
        const bodyGeo = new CylinderGeometry();
        bodyGeo.reset({
            radialSegments: 8,
            height: 1,
            radiusTop: 0.4,
            radiusBottom: 0.4,
        });
        bodyMesh.mesh = bodyGeo;

        const bodyMaterial = new Material();
        bodyMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        bodyMaterial.setProperty("mainColor", new Color(0x2a, 0x5a, 0x6a, 0xff));
        bodyMesh.setMaterial(bodyMaterial, 0);

        // 玩家头部 - 球体
        const head = new Node("Head");
        head.parent = this.playerNode;
        head.position = new Vec3(0, 0.7, 0);

        const headMesh = head.addComponent(MeshRenderer);
        const headGeo = new SphereGeometry();
        headGeo.reset({ radius: 0.3, segments: 8 });
        headMesh.mesh = headGeo;

        const headMaterial = new Material();
        headMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        headMaterial.setProperty("mainColor", new Color(0x00, 0xd4, 0xff, 0xff));
        headMesh.setMaterial(headMaterial, 0);
    }

    // ==================== 光照设置 ====================

    /**
     * 设置场景光照
     */
    private _setupLighting(): void {
        if (!this.scene3DRoot) return;

        // 方向光（主光源）
        const dirLightNode = new Node("DirectionalLight");
        dirLightNode.parent = this.scene3DRoot;
        dirLightNode.position = new Vec3(10, 20, -10);
        dirLightNode.rotation = new Quat(-0.5, 0.5, 0, 0.707);

        const dirLight = dirLightNode.addComponent(DirectionalLight);
        dirLight.color = new Color(0xff, 0xf0, 0xd8, 0xff);
        dirLight.intensity = 1.2;

        // 环境光
        const scene = director.getScene();
        if (scene) {
            const ambient = scene.globals.ambient;
            ambient.skyColor = new Color(0x1a, 0x15, 0x10, 0xff);
            ambient.skyIllum = 0.8;
            ambient.groundAlbedo = new Color(0x0f, 0x0c, 0x09, 0xff);
        }

        console.log("[Scene3DBuilder] 光照设置完成");
    }

    // ==================== 相机设置 ====================

    /**
     * 设置3D相机
     */
    private _setupCamera(): void {
        if (!this.camera3DNode) {
            console.error("[Scene3DBuilder] 3D相机节点未设置");
            return;
        }

        const camera = this.camera3DNode.getComponent(Camera);
        if (!camera) {
            console.error("[Scene3DBuilder] 3D相机节点上没有Camera组件");
            return;
        }

        // 设置透视投影
        camera.projection = Camera.ProjectionType.PERSPECTIVE;
        camera.fov = 45;
        camera.near = 0.1;
        camera.far = 1000;

        // 设置45°俯视角位置
        this.camera3DNode.position = new Vec3(0, 25, -25);
        this.camera3DNode.lookAt(new Vec3(0, 0, 0));

        // 设置可见层（只渲染3D层）
        camera.visibility = Layers.BitMask.DEFAULT;

        console.log("[Scene3DBuilder] 3D相机设置完成");
    }

    // ==================== 公共方法 ====================

    /**
     * 获取基地世界坐标
     */
    public getBasePosition(): Vec3 {
        return this.baseNode?.worldPosition || new Vec3(0, 0, 8);
    }

    /**
     * 获取城墙世界坐标
     */
    public getWallPosition(): Vec3 {
        return this.wallNode?.worldPosition || new Vec3(0, 0, 5);
    }

    /**
     * 获取出生点世界坐标
     */
    public getSpawnPosition(): Vec3 {
        return this.spawnNode?.worldPosition || new Vec3(0, 0, -8);
    }

    /**
     * 获取玩家世界坐标
     */
    public getPlayerPosition(): Vec3 {
        return this.playerNode?.worldPosition || new Vec3(0, 0.5, 6);
    }

    // ==================== 路径可视化 ====================

    /**
     * 构建敌人路径可视化
     * @param pathPoints 路径点数组
     */
    public buildPathVisualization(pathPoints: Vec3[]): void {
        if (!this.scene3DRoot || pathPoints.length < 2) return;

        const pathNode = new Node("PathVisualization");
        pathNode.parent = this.scene3DRoot;

        // 路径材质
        const pathMaterial = new Material();
        pathMaterial.initialize({
            effectName: "builtin-unlit",
            defines: { USE_COLOR: true },
            technique: 0,
        });
        pathMaterial.setProperty("mainColor", new Color(0xff, 0x88, 0x00, 0x80));

        // 创建路径段
        for (let i = 0; i < pathPoints.length - 1; i++) {
            const start = pathPoints[i];
            const end = pathPoints[i + 1];

            // 计算中点和方向
            const midPoint = new Vec3(
                (start.x + end.x) / 2,
                0.05,
                (start.z + end.z) / 2
            );

            const direction = new Vec3();
            Vec3.subtract(direction, end, start);
            const length = direction.length();

            // 跳过零长度段
            if (length < 0.001) continue;

            direction.normalize();

            // 创建路径段
            const segment = new Node(`PathSegment_${i}`);
            segment.parent = pathNode;
            segment.position = midPoint;

            // 计算旋转（朝向目标）
            const angle = Math.atan2(direction.x, direction.z);
            segment.rotation = new Quat(0, Math.sin(angle / 2), 0, Math.cos(angle / 2));

            const segmentMesh = segment.addComponent(MeshRenderer);
            const segmentGeo = new BoxGeometry();
            segmentGeo.reset({ width: 0.3, height: 0.02, breadth: length });
            segmentMesh.mesh = segmentGeo;
            segmentMesh.setMaterial(pathMaterial, 0);
        }

        // 路径点标记
        for (let i = 0; i < pathPoints.length; i++) {
            const marker = new Node(`PathMarker_${i}`);
            marker.parent = pathNode;
            marker.position = new Vec3(pathPoints[i].x, 0.1, pathPoints[i].z);

            const markerMesh = marker.addComponent(MeshRenderer);
            const markerGeo = new SphereGeometry();
            markerGeo.reset({ radius: 0.15, segments: 8 });
            markerMesh.mesh = markerGeo;

            const markerMat = new Material();
            markerMat.initialize({
                effectName: "builtin-unlit",
                defines: { USE_COLOR: true },
                technique: 0,
            });
            markerMat.setProperty("mainColor", new Color(0xff, 0xaa, 0x00, 0xff));
            markerMesh.setMaterial(markerMat, 0);
        }

        console.log("[Scene3DBuilder] 路径可视化构建完成");
    }

    /**
     * 清除路径可视化
     */
    public clearPathVisualization(): void {
        if (!this.scene3DRoot) return;

        const pathNode = this.scene3DRoot.getChildByName("PathVisualization");
        if (pathNode) {
            pathNode.destroy();
        }
    }
}
