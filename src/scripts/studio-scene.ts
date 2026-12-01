import * as THREE from 'three';
import { studioProjects, type StudioProject } from '../data/studio-projects';

const canvas = requiredElement<HTMLCanvasElement>('#studio-canvas');
const studio = requiredElement<HTMLElement>('.studio');
const effectsCanvas = requiredElement<HTMLCanvasElement>('#studio-effects');
const effectLabel = requiredElement<HTMLParagraphElement>('#effect-label');
const status = requiredElement<HTMLParagraphElement>('#studio-status');
const hoverLabel = requiredElement<HTMLSpanElement>('#studio-hover');
const projectCard = requiredElement<HTMLElement>('#project-card');
const projectNumber = requiredElement<HTMLElement>('#project-number');
const projectTitle = requiredElement<HTMLHeadingElement>('#project-title');
const projectCategory = requiredElement<HTMLElement>('#project-category');
const projectDescription = requiredElement<HTMLElement>('#project-description');
const projectLink = requiredElement<HTMLAnchorElement>('#project-link');
const closeButton = requiredElement<HTMLButtonElement>('.card-close');

function requiredElement<T extends HTMLElement>(selector: string): T {
	const element = document.querySelector<T>(selector);
	if (!element) {
		throw new Error(`Studio element not found: ${selector}`);
	}
	return element;
}

function get2dContext(
	canvas: HTMLCanvasElement,
	description: string,
	options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
	const context = canvas.getContext('2d', options);
	if (!context) {
		throw new Error(`Impossible de créer le canevas 2D ${description}.`);
	}
	return context;
}

function createRenderer(): THREE.WebGLRenderer | null {
	try {
		THREE.ShaderChunk.project_vertex +=
			'gl_Position.xy=floor(gl_Position.xy/gl_Position.w*vec2(320.,200.)+.5)/vec2(320.,200.)*gl_Position.w;';
		const instance = new THREE.WebGLRenderer({
			canvas,
			antialias: false,
			powerPreference: 'high-performance',
		});
		instance.setPixelRatio(1);
		instance.outputColorSpace = THREE.SRGBColorSpace;
		instance.toneMappingExposure = 1.1;
		return instance;
	} catch (error) {
		status.textContent = 'WebGL est nécessaire pour afficher ce portfolio. Essaie un navigateur compatible.';
		console.error('Impossible de démarrer la scène 3D du portfolio.', error);
		return null;
	}
}

interface Screen {
	mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
	texture: THREE.CanvasTexture;
	context: CanvasRenderingContext2D;
	project: StudioProject;
	index: number;
	width: number;
	height: number;
	worldWidth: number;
	worldHeight: number;
	phase: number;
}

type VideoEffectName =
	| 'negative'
	| 'rgb-glitch'
	| 'vhs-rewind'
	| 'pixel-sort'
	| 'thermal-vision'
	| 'crt-monitor'
	| 'kaleidoscope'
	| 'datamosh'
	| 'solarize'
	| 'motion-echo';

interface VideoEffect {
	name: VideoEffectName;
	label: string;
}

const videoEffects: VideoEffect[] = [
	{ name: 'negative', label: '01 | Negative' },
	{ name: 'rgb-glitch', label: '02 | RGB Glitch' },
	{ name: 'vhs-rewind', label: '03 | VHS Rewind' },
	{ name: 'pixel-sort', label: '04 | Pixel Sort' },
	{ name: 'thermal-vision', label: '05 | Thermal Vision' },
	{ name: 'crt-monitor', label: '06 | CRT Monitor' },
	{ name: 'kaleidoscope', label: '07 | Kaleidoscope' },
	{ name: 'datamosh', label: '08 | Datamosh' },
	{ name: 'solarize', label: '09 | Solarize' },
	{ name: 'motion-echo', label: '10 | Motion Echo' },
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = createRenderer();
if (renderer) {
	startStudio(renderer);
}

interface DustParticle extends THREE.Sprite {
	speed: number;
	phase: number;
}

interface SmokeCloud {
	mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
	origin: THREE.Vector3;
	phase: number;
	speed: number;
	baseOpacity: number;
}

interface SparkParticle extends THREE.Sprite {
	velocity: THREE.Vector3;
	age: number;
	lifetime: number;
	baseOpacity: number;
}

function startStudio(renderer: THREE.WebGLRenderer): void {
	const scene = new THREE.Scene();
	scene.background = new THREE.Color('#000000');
	scene.fog = new THREE.FogExp2('#030405', 0.05);

	const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
	const basePosition = new THREE.Vector3(0, 2.8, 15);
	const baseTarget = new THREE.Vector3(0, 3.9, 0);
	const desiredPosition = basePosition.clone();
	const desiredTarget = baseTarget.clone();
	const currentTarget = baseTarget.clone();
	camera.position.copy(basePosition);

	const screens: Screen[] = [];
	const pickableScreens: THREE.Mesh[] = [];
	const random = (min: number, max: number): number => min + Math.random() * (max - min);

	const standard = (
		color: THREE.ColorRepresentation,
		roughness = 0.65,
		metalness = 0.05,
	): THREE.MeshStandardMaterial =>
		new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });

	function addBox(
		parent: THREE.Object3D,
		width: number,
		height: number,
		depth: number,
		material: THREE.Material,
		position: THREE.Vector3,
	): THREE.Mesh {
		const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
		mesh.position.copy(position);
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		parent.add(mesh);
		return mesh;
	}

	const ambientLight = new THREE.AmbientLight('#2a3244', 2);
	scene.add(ambientLight);

	const spotlight = new THREE.SpotLight('#fff2e0', 650, 45, 0.75, 0.7, 1);
	spotlight.position.set(0, 13, 5);
	spotlight.target.position.set(0, 0, 0);
	scene.add(spotlight, spotlight.target);

	const frontLight = new THREE.PointLight('#dfe8ff', 12, 14);
	frontLight.position.set(0, 1.6, 4.5);
	scene.add(frontLight);

	const accentLights = [
		{ color: '#3aa0ff', x: -6, y: 2 },
		{ color: '#ff3aa8', x: 6.5, y: 2.5 },
		{ color: '#39ff88', x: 0, y: 1.2 },
	].map(({ color, x, y }) => {
		const light = new THREE.PointLight(color, 10, 10);
		light.position.set(x, y, 1.5);
		scene.add(light);
		return light;
	});

	const floor = new THREE.Mesh(
		new THREE.PlaneGeometry(80, 80),
		standard('#6b7886', 0.22, 0.2),
	);
	floor.rotation.x = -Math.PI / 2;
	floor.position.y = -0.035;
	scene.add(floor);

	const backWall = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), standard('#07080d', 0.95));
	backWall.position.set(0, 12, -9);
	scene.add(backWall);

	const darkMaterial = standard('#040405', 0.1, 0.2);
	const plasticMaterial = standard('#1c2428', 0.55);
	const greyMaterial = standard('#58626c', 0.4, 0.4);
	const plinthMaterial = standard('#14161e', 0.2, 0.6);
	const cableMaterials = [
		standard('#1a2028', 0.4),
		standard('#6a8a8c', 0.5),
		standard('#bab2a0', 0.5),
		standard('#2e1a24', 0.3),
	];

	function createScreen(
		project: StudioProject,
		index: number,
		parent: THREE.Group,
		width: number,
		height: number,
		x: number,
		y: number,
		z: number,
	): void {
		const screenCanvas = document.createElement('canvas');
		screenCanvas.width = 256;
		screenCanvas.height = 192;
		const context = get2dContext(screenCanvas, 'des écrans');

		const texture = new THREE.CanvasTexture(screenCanvas);
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.magFilter = THREE.LinearFilter;
		texture.minFilter = THREE.LinearFilter;
		texture.generateMipmaps = false;

		const screenMaterial = new THREE.MeshBasicMaterial({
			map: texture,
			toneMapped: false,
		});
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), screenMaterial);
		mesh.position.set(x, y, z);
		parent.add(mesh);

		const screen: Screen = {
			mesh,
			texture,
			context,
			project,
			index,
			width: screenCanvas.width,
			height: screenCanvas.height,
			worldWidth: width,
			worldHeight: height,
			phase: random(0, Math.PI * 2),
		};
		mesh.userData.screen = screen;
		screens.push(screen);
		pickableScreens.push(mesh);
	}

	function createCrt(
		project: StudioProject,
		index: number,
		x: number,
		y: number,
		z: number,
		rotation: number,
		scale: number,
	): void {
		const group = new THREE.Group();
		addBox(group, 1.6 * scale, 1.3 * scale, 0.4 * scale, standard('#2e2a24', 0.5), new THREE.Vector3(0, 0, 0));
		addBox(group, 1.3 * scale, 1.05 * scale, 0.9 * scale, plasticMaterial, new THREE.Vector3(0, 0, -0.6 * scale));
		addBox(group, 0.8 * scale, 0.65 * scale, 0.6 * scale, plasticMaterial, new THREE.Vector3(0, 0, -1.2 * scale));
		createScreen(project, index, group, 1.28 * scale, 0.98 * scale, 0, 0, 0.23 * scale);
		group.position.set(x, y + 0.65 * scale, z);
		group.rotation.y = rotation;
		scene.add(group);
	}

	function createFlatScreen(
		project: StudioProject | null,
		index: number,
		x: number,
		y: number,
		z: number,
		rotation: number,
		width: number,
		height: number,
		tilt = 0,
		color: THREE.ColorRepresentation = '#1b1b1e',
	): void {
		const group = new THREE.Group();
		const centerY = height / 2 + 0.3;
		addBox(
			group,
			width,
			height,
			0.07,
			standard(color, 0.4, 0.3),
			new THREE.Vector3(0, centerY, 0),
		);

		if (project) {
			createScreen(
				project,
				index,
				group,
				width * 0.93,
				height * 0.9,
				0,
				centerY,
				0.09,
			);
		} else {
			const blankScreen = new THREE.Mesh(
				new THREE.PlaneGeometry(width * 0.93, height * 0.9),
				new THREE.MeshBasicMaterial({ color: '#040405' }),
			);
			blankScreen.position.set(0, centerY, 0.09);
			group.add(blankScreen);
		}

		addBox(group, 0.12, 0.35, 0.1, greyMaterial, new THREE.Vector3(0, 0.17, -0.05));
		addBox(group, width * 0.35, 0.04, 0.4, greyMaterial, new THREE.Vector3(0, 0.02, -0.05));
		group.position.set(x, y, z);
		group.rotation.set(tilt, rotation, 0);
		scene.add(group);
	}

	function createPlinth(x: number, z: number, width: number, height: number, depth: number): void {
		const group = new THREE.Group();
		addBox(group, width, height, depth, plinthMaterial, new THREE.Vector3(0, height / 2, 0));
		addBox(
			group,
			width * 1.12,
			height * 0.35,
			depth * 1.1,
			standard('#0c0c0e', 0.25, 0.6),
			new THREE.Vector3(0, height * 0.17, 0),
		);
		addBox(
			group,
			width * 1.02,
			0.12,
			depth * 1.02,
			plinthMaterial,
			new THREE.Vector3(0, height, 0),
		);
		group.position.set(x, 0, z);
		scene.add(group);
	}

	function createTube(points: THREE.Vector3[], radius: number): void {
		const cable = new THREE.Mesh(
			new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, radius * 1.3, 3),
			cableMaterials[Math.floor(Math.random() * cableMaterials.length)],
		);
		cable.castShadow = true;
		scene.add(cable);
	}

	function hangCables(x: number, z: number, count: number, bottom?: number): void {
		for (let index = 0; index < count; index += 1) {
			const startX = x + random(-0.8, 0.8);
			const startZ = z + random(-0.6, 0.6);
			const endY = bottom || random(0.1, 5);
			createTube(
				[
					new THREE.Vector3(startX, 14, startZ),
					new THREE.Vector3(startX + random(-0.5, 0.5), endY + random(3, 6), startZ + random(-0.4, 0.4)),
					new THREE.Vector3(startX + random(-1, 1), endY + random(0.5, 2), startZ + random(-0.6, 0.6)),
					new THREE.Vector3(startX + random(-1.4, 1.4), endY, startZ + random(-0.8, 0.8)),
				],
				random(0.012, 0.03),
			);
		}
	}

	function createCablePile(centerX: number, centerZ: number, count: number, spread: number): void {
		for (let index = 0; index < count; index += 1) {
			let x = centerX + random(-spread, spread);
			let z = centerZ + random(-spread, spread);
			const points = Array.from({ length: 6 }, () => {
				const point = new THREE.Vector3(x, 0.03 + Math.random() * 0.25, z);
				x += random(-1.4, 1.4);
				z += random(-1.2, 1.2);
				return point;
			});
			createTube(points, random(0.02, 0.05));
		}
	}

	createPlinth(-5.6, -1.8, 2.3, 1.2, 1.8);
	createCrt(studioProjects[0], 0, -5.5, 1.2, -1.6, 0.18, 1.5);
	createFlatScreen(null, -1, -5.9, 3.2, -2.2, 0.1, 1.7, 1.1);
	createFlatScreen(null, -1, -8.2, 1.4, -1.6, 0.5, 1.7, 1.2, 0, '#8a7a62');
	addBox(scene, 1.2, 1.4, 1, plinthMaterial, new THREE.Vector3(-8.2, 0.7, -1.6));
	createPlinth(-2.2, -3, 2.1, 2.6, 1.6);
	createFlatScreen(studioProjects[1], 1, -2.3, 2.6, -3, 0, 1.9, 1.3);
	addBox(
		scene,
		1.5,
		1.5,
		1.3,
		standard('#2a1620', 0.5),
		new THREE.Vector3(1, 0.75, -3.4),
	);
	createFlatScreen(studioProjects[2], 2, 1, 1.5, -3.4, 0, 2, 1.4, 0, '#c8d8d8');
	createFlatScreen(studioProjects[3], 3, -4.7, 0.1, 3, 0.3, 2.6, 1.7, -0.55);
	createFlatScreen(studioProjects[4], 4, -8, 0.05, 2.3, 0.55, 1.8, 2.3, -0.2, '#1a2a3a');

	createPlinth(4.3, -2, 2.5, 1.3, 1.8);
	createCrt(studioProjects[5], 5, 4.3, 1.3, -1.8, -0.15, 1.5);
	createPlinth(7.6, -2.6, 2.2, 3.4, 1.8);
	createCrt(studioProjects[6], 6, 7.6, 3.4, -2.5, -0.3, 1.25);
	addBox(scene, 3.2, 1.4, 2.3, plinthMaterial, new THREE.Vector3(6.2, 0.7, 1.8)).rotation.y = -0.08;
	createFlatScreen(null, -1, 5.2, 0, 4.6, -0.15, 2.2, 1.5, -0.25, '#0c0c0e');
	createFlatScreen(studioProjects[7], 7, 2.6, 0.1, 2.2, -0.4, 1.5, 1, -0.45, '#d8cfb8');

	createTube([
		new THREE.Vector3(-3.3, 14, -2.6),
		new THREE.Vector3(-3.3, 6.6, -2.6),
	], 0.02);

	hangCables(-1, -1, 10, 1.5);
	hangCables(0.5, 0, 12, 3);
	hangCables(4.5, -1, 10, 0.1);
	hangCables(9, 1, 8, 0.1);
	hangCables(-4, -3, 6, 2);
	hangCables(7.2, 0, 10, 0.1);
	hangCables(-9, 0, 6, 0.1);
	hangCables(2.5, -3, 8, 5);
	createCablePile(-6, 3, 12, 2.2);
	createCablePile(6, 3, 14, 2.4);
	createCablePile(0, 1, 10, 2.5);
	createCablePile(-1.5, -1, 8, 2);
	createCablePile(8.5, 0, 8, 1.2);
	createCablePile(3.5, -1, 6, 1.2);

	const chair = new THREE.Group();
	const chairMaterial = standard('#8a9890', 0.35, 0.2);
	const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 7), chairMaterial);
	chairStem.position.set(0, 0.5, 0);
	chair.add(chairStem);
	for (let index = 0; index < 5; index += 1) {
		const angle = (index / 5) * Math.PI * 2;
		const leg = addBox(
			chair,
			0.7,
			0.05,
			0.07,
			chairMaterial,
			new THREE.Vector3(Math.cos(angle) * 0.35, 0.1, Math.sin(angle) * 0.35),
		);
		leg.rotation.y = -angle;
	}
	addBox(chair, 1.1, 0.2, 1, chairMaterial, new THREE.Vector3(0, 0.85, 0));
	addBox(chair, 1, 1.5, 0.2, chairMaterial, new THREE.Vector3(0, 1.7, -0.5)).rotation.x = -0.12;
	addBox(chair, 0.1, 0.5, 0.9, chairMaterial, new THREE.Vector3(-0.6, 1.15, 0));
	addBox(chair, 0.1, 0.5, 0.9, chairMaterial, new THREE.Vector3(0.6, 1.15, 0));
	chair.position.set(1.3, 0, -0.4);
	chair.rotation.y = -0.35;
	scene.add(chair);

	const dishCanvas = document.createElement('canvas');
	dishCanvas.width = 256;
	dishCanvas.height = 256;
	const dishContext = get2dContext(dishCanvas, 'du graffiti');
	dishContext.fillStyle = '#d8d8dc';
	dishContext.fillRect(0, 0, 256, 256);
	dishContext.fillStyle = '#08090b';
	dishContext.font = 'bold 120px Impact, sans-serif';
	dishContext.fillText('OWN', 20, 150);
	dishContext.lineWidth = 14;
	dishContext.lineCap = 'round';
	dishContext.beginPath();
	dishContext.moveTo(30, 200);
	dishContext.lineTo(220, 60);
	dishContext.stroke();
	const dishTexture = new THREE.CanvasTexture(dishCanvas);
	dishTexture.colorSpace = THREE.SRGBColorSpace;
	const dishGroup = new THREE.Group();
	const dish = new THREE.Mesh(
		new THREE.CircleGeometry(1.4, 9),
		new THREE.MeshStandardMaterial({
			map: dishTexture,
			roughness: 0.5,
			side: THREE.DoubleSide,
			flatShading: true,
		}),
	);
	dish.scale.y = 1.2;
	dishGroup.add(dish);
	const dishArm = new THREE.Mesh(
		new THREE.CylinderGeometry(0.04, 0.04, 2.6, 7),
		greyMaterial,
	);
	dishArm.position.set(0.9, -0.7, -0.7);
	dishArm.rotation.set(0.9, 0, -0.9);
	dishGroup.add(dishArm);
	dishGroup.position.set(-8.3, 5.4, -3.4);
	dishGroup.rotation.set(-0.15, 0.55, -0.25);
	scene.add(dishGroup);

	function addSecurityCamera(x: number, y: number, z: number, rotationY: number, rotationZ = 0): void {
		const group = new THREE.Group();
		addBox(group, 0.9, 0.32, 0.32, standard('#a6b4b0', 0.4, 0.15), new THREE.Vector3(0, 0, 0));
		const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 7), darkMaterial);
		lens.position.set(0.55, 0, 0);
		lens.rotation.z = Math.PI / 2;
		group.add(lens);
		addBox(group, 0.08, 0.5, 0.08, greyMaterial, new THREE.Vector3(-0.2, -0.3, 0));
		group.position.set(x, y, z);
		group.rotation.set(0, rotationY, rotationZ);
		scene.add(group);
	}

	addSecurityCamera(5.7, 3.4, -0.9, 0.4, -0.1);
	addSecurityCamera(-6.6, 3.8, -0.4, -0.5, 0.1);
	addSecurityCamera(1.5, 7, -4, 0.2, -0.25);

	function addHeadphones(x: number, y: number, z: number, rotation: number): void {
		const group = new THREE.Group();
		const material = standard('#1c1226', 0.3, 0.25);
		const arch = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 3, 7, Math.PI), material);
		arch.position.y = 0.2;
		group.add(arch);
		for (const side of [-1, 1]) {
			const ear = new THREE.Mesh(
				new THREE.CylinderGeometry(0.14, 0.14, 0.12, 7),
				material,
			);
			ear.position.set(side * 0.3, 0.2, 0);
			ear.rotation.z = Math.PI / 2;
			group.add(ear);
		}
		group.position.set(x, y, z);
		group.rotation.y = rotation;
		scene.add(group);
	}

	addHeadphones(5.5, 1.4, 2.2, 0.5);
	addHeadphones(-3.3, 6.2, -2.6, 0.3);

	const bagCanvas = document.createElement('canvas');
	bagCanvas.width = 128;
	bagCanvas.height = 256;
	const bagContext = get2dContext(bagCanvas, 'du sac en papier');
	bagContext.fillStyle = '#9a7b55';
	bagContext.fillRect(0, 0, 128, 256);
	bagContext.fillStyle = '#4a3520';
	bagContext.font = 'bold 34px Impact, sans-serif';
	bagContext.save();
	bagContext.translate(20, 90);
	bagContext.rotate(-0.12);
	bagContext.fillText('FOUND', 0, 0);
	bagContext.restore();
	const bag = addBox(
		scene,
		1,
		2.6,
		0.8,
		new THREE.MeshStandardMaterial({
			map: new THREE.CanvasTexture(bagCanvas),
			roughness: 0.9,
		}),
		new THREE.Vector3(8.5, 1.3, 1.2),
	);
	bag.rotation.y = -0.35;

	addBox(scene, 1.1, 1.1, 1.1, standard('#3c3226', 0.6), new THREE.Vector3(-2.2, 0.55, 4.1)).rotation.y = 0.5;
	addBox(scene, 0.9, 0.9, 0.9, standard('#1a3034', 0.6), new THREE.Vector3(-0.7, 0.45, 4.7)).rotation.y = -0.2;
	addBox(scene, 1.3, 0.8, 0.9, standard('#2e4038', 0.5), new THREE.Vector3(-9, 0.4, 0.4));
	addBox(scene, 2, 0.9, 1.2, standard('#b4aa90', 0.5, 0.1), new THREE.Vector3(-0.2, 0.45, -1.6)).rotation.y = 0.1;

	const plastic = new THREE.Mesh(
		new THREE.IcosahedronGeometry(0.9, 0),
		new THREE.MeshStandardMaterial({
			color: '#cce2ea',
			roughness: 0.2,
			metalness: 0.3,
			transparent: true,
			opacity: 0.55,
			flatShading: true,
		}),
	);
	plastic.scale.set(1.6, 0.6, 1.2);
	plastic.position.set(-2.8, 0.4, -0.3);
	scene.add(plastic);

	const dustCanvas = document.createElement('canvas');
	dustCanvas.width = 64;
	dustCanvas.height = 64;
	const dustContext = get2dContext(dustCanvas, 'des particules de poussière');
	const dustGlow = dustContext.createRadialGradient(32, 32, 0, 32, 32, 32);
	dustGlow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
	dustGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
	dustContext.fillStyle = dustGlow;
	dustContext.fillRect(0, 0, 64, 64);
	const dustTexture = new THREE.CanvasTexture(dustCanvas);
	dustTexture.colorSpace = THREE.SRGBColorSpace;
	const dust: DustParticle[] = [];
	for (let index = 0; index < 100; index += 1) {
		const sprite = new THREE.Sprite(
			new THREE.SpriteMaterial({
				map: dustTexture,
				color: '#cfd6e2',
				transparent: true,
				opacity: random(0.08, 0.22),
				depthWrite: false,
				fog: false,
			}),
		) as DustParticle;
		const size = random(0.06, 0.14);
		sprite.scale.set(size, size, 1);
		sprite.position.set(random(-10, 10), random(0.2, 8), random(-5, 7));
		sprite.speed = random(0.15, 0.4);
		sprite.phase = random(0, 6);
		scene.add(sprite);
		dust.push(sprite);
	}

	const smokeCanvas = document.createElement('canvas');
	smokeCanvas.width = 256;
	smokeCanvas.height = 128;
	const smokeContext = get2dContext(smokeCanvas, 'de la fumée au sol');
	for (const [x, y, radius] of [
		[72, 68, 64],
		[128, 56, 76],
		[190, 70, 60],
	]) {
		const cloud = smokeContext.createRadialGradient(x, y, 4, x, y, radius);
		cloud.addColorStop(0, 'rgba(165, 178, 186, 0.34)');
		cloud.addColorStop(0.5, 'rgba(132, 149, 160, 0.16)');
		cloud.addColorStop(1, 'rgba(112, 130, 142, 0)');
		smokeContext.fillStyle = cloud;
		smokeContext.fillRect(0, 0, smokeCanvas.width, smokeCanvas.height);
	}
	const smokeTexture = new THREE.CanvasTexture(smokeCanvas);
	smokeTexture.colorSpace = THREE.SRGBColorSpace;
	const smokeGeometry = new THREE.PlaneGeometry(1, 1);
	const smokeClouds: SmokeCloud[] = [];
	for (let index = 0; index < 9; index += 1) {
		const baseOpacity = random(0.4, 0.55);
		const mesh = new THREE.Mesh(
			smokeGeometry,
			new THREE.MeshBasicMaterial({
				map: smokeTexture,
				color: '#aab8c0',
				transparent: true,
				opacity: baseOpacity,
				depthWrite: false,
				side: THREE.DoubleSide,
			}),
		);
		const origin = new THREE.Vector3(random(-10, 10), 0.01, random(-4, 6));
		mesh.rotation.set(-Math.PI / 2, random(-0.2, 0.2), 0);
		mesh.scale.set(random(3.2, 5.8), random(1.5, 2.8), 1);
		mesh.position.copy(origin);
		scene.add(mesh);
		smokeClouds.push({
			mesh,
			origin,
			phase: random(0, Math.PI * 2),
			speed: random(0.15, 0.35),
			baseOpacity,
		});
	}

	const sparkCanvas = document.createElement('canvas');
	sparkCanvas.width = 32;
	sparkCanvas.height = 64;
	const sparkContext = get2dContext(sparkCanvas, 'des étincelles');
	const sparkGlow = sparkContext.createRadialGradient(16, 32, 1, 16, 32, 24);
	sparkGlow.addColorStop(0, 'rgba(255, 238, 181, 1)');
	sparkGlow.addColorStop(0.25, 'rgba(255, 171, 75, 0.75)');
	sparkGlow.addColorStop(1, 'rgba(255, 90, 30, 0)');
	sparkContext.fillStyle = sparkGlow;
	sparkContext.fillRect(0, 0, 32, 64);
	sparkContext.fillStyle = 'rgba(255, 250, 220, 0.9)';
	sparkContext.fillRect(15, 14, 2, 36);
	const sparkTexture = new THREE.CanvasTexture(sparkCanvas);
	sparkTexture.colorSpace = THREE.SRGBColorSpace;
	const sparks: SparkParticle[] = [];
	function resetSpark(particle: SparkParticle, stagger = false): void {
		particle.position.set(random(-9, 9), random(0.08, 0.5), random(-3, 5));
		particle.velocity.set(random(-0.28, 0.28), random(0.55, 1.25), random(-0.2, 0.2));
		particle.lifetime = random(0.65, 1.35);
		particle.age = stagger ? random(0, particle.lifetime) : 0;
		particle.baseOpacity = random(0.55, 0.9);
		particle.scale.set(random(0.05, 0.085), random(0.16, 0.28), 1);
		particle.material.opacity = particle.baseOpacity;
	}
	for (let index = 0; index < 16; index += 1) {
		const spark = new THREE.Sprite(
			new THREE.SpriteMaterial({
				map: sparkTexture,
				color: '#ffd08a',
				transparent: true,
				opacity: 0.8,
				blending: THREE.AdditiveBlending,
				depthWrite: false,
				fog: false,
			}),
		) as SparkParticle;
		spark.velocity = new THREE.Vector3();
		spark.age = 0;
		spark.lifetime = 1;
		spark.baseOpacity = 0.8;
		resetSpark(spark, true);
		scene.add(spark);
		sparks.push(spark);
	}

	const lightCone = new THREE.Mesh(
		new THREE.ConeGeometry(9, 13, 12, 1, true),
		new THREE.MeshBasicMaterial({
			color: '#cfdcff',
			transparent: true,
			opacity: 0.035,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			side: THREE.DoubleSide,
			fog: false,
		}),
	);
	lightCone.position.set(0, 6.5, 3);
	scene.add(lightCone);

	const raycaster = new THREE.Raycaster();
	const pointer = new THREE.Vector2();
	let hoveredScreen: Screen | null = null;
	let activeScreen: Screen | null = null;
	let activeEffect: { definition: VideoEffect; startedAt: number } | null = null;
	let activeVideoEffectIndex = 5;
	let nextVideoEffectIndex = 0;
	let lastEffectFrameAt = 0;

	const effectsContext = get2dContext(effectsCanvas, 'des effets vidéo');
	const effectSourceCanvas = document.createElement('canvas');
	const effectSourceContext = get2dContext(effectSourceCanvas, 'de la source vidéo', {
		willReadFrequently: true,
	});
	const effectHistoryCanvas = document.createElement('canvas');
	const effectHistoryContext = get2dContext(effectHistoryCanvas, 'de l’historique vidéo');

	function drawScreen(screen: Screen, time: number): void {
		const { context, width, height, project, index, phase } = screen;
		const gradient = context.createLinearGradient(0, 0, width, height);
		gradient.addColorStop(0, '#101a1d');
		gradient.addColorStop(1, '#06090c');
		context.fillStyle = gradient;
		context.fillRect(0, 0, width, height);

		context.globalAlpha = 0.72;
		context.fillStyle = project.color;
		context.fillRect(0, 0, width, height);
		context.globalAlpha = 1;
		context.fillStyle = 'rgba(4, 8, 10, 0.42)';
		context.fillRect(0, 0, width, height);

		context.fillStyle = '#ecece8';
		context.fillRect(0, 0, width, 15);
		context.fillStyle = project.color;
		for (let x = 0; x < width; x += 22) {
			context.fillRect(x, 0, 11, 15);
		}

		context.fillStyle = '#080a0b';
		context.font = 'bold 10px monospace';
		context.textAlign = 'left';
		context.fillText(
			`N°${String(index + 1).padStart(2, '0')} · ${project.category.toUpperCase()}`,
			7,
			11,
		);

		const centerX = width / 2;
		const centerY = height * 0.48;
		const rotation = time * 0.8 + phase;
		context.strokeStyle = 'rgba(90, 255, 153, 0.76)';
		context.lineWidth = 1.5;
		context.beginPath();
		context.arc(centerX, centerY, 42, 0, Math.PI * 2);
		context.arc(centerX, centerY, 25, 0, Math.PI * 2);
		context.stroke();
		context.beginPath();
		for (const angle of [rotation, rotation + Math.PI]) {
			context.moveTo(
				centerX + Math.cos(angle) * 18,
				centerY + Math.sin(angle) * 18,
			);
			context.lineTo(
				centerX + Math.cos(angle) * 53,
				centerY + Math.sin(angle) * 53,
			);
		}
		context.stroke();

		let fontSize = 42;
		context.textAlign = 'center';
		while (fontSize > 16) {
			context.font = `bold ${fontSize}px Impact, sans-serif`;
			if (context.measureText(project.title).width < width - 18) break;
			fontSize -= 2;
		}
		context.fillStyle = '#000';
		context.fillText(project.title, centerX + 2, centerY + fontSize * 0.36 + 2);
		context.fillStyle = project.color;
		context.fillText(project.title, centerX, centerY + fontSize * 0.36);

		context.fillStyle = '#f2f2ef';
		context.font = 'bold 11px monospace';
		context.fillText(project.category, centerX, height - 19);
		context.fillStyle = '#39ff88';
		context.fillRect(0, height - 5, ((time * 0.18 + phase) % 1) * width, 3);

		for (let line = 0; line < height; line += 3) {
			context.fillStyle = 'rgba(0, 0, 0, 0.17)';
			context.fillRect(0, line, width, 1);
		}
		context.strokeStyle = '#39ff88';
		context.lineWidth = 2;
		context.strokeRect(2, 17, width - 4, height - 20);
		screen.texture.needsUpdate = true;
	}

	function showProject(screen: Screen | null): void {
		activeScreen = screen;
		projectCard.classList.toggle('is-open', Boolean(screen));
		projectCard.setAttribute('aria-hidden', String(!screen));
		projectCard.inert = !screen;

		if (!screen) {
			return;
		}

		projectNumber.textContent = `N°${String(screen.index + 1).padStart(2, '0')}`;
		projectTitle.textContent = screen.project.title;
		projectCategory.textContent = screen.project.category;
		projectDescription.textContent = screen.project.description;

		if (screen.project.href) {
			projectLink.href = screen.project.href;
			projectLink.textContent = screen.project.href.startsWith('mailto:')
				? 'Écrire un message ↗'
				: 'Découvrir le projet ↗';
			projectLink.tabIndex = 0;
			projectLink.hidden = false;
		} else {
			projectLink.removeAttribute('href');
			projectLink.hidden = true;
			projectLink.tabIndex = -1;
		}
	}

	function pickScreen(clientX: number, clientY: number): Screen | null {
		const bounds = canvas.getBoundingClientRect();
		pointer.x = ((clientX - bounds.left) / bounds.width) * 2 - 1;
		pointer.y = -((clientY - bounds.top) / bounds.height) * 2 + 1;
		raycaster.setFromCamera(pointer, camera);
		const [hit] = raycaster.intersectObjects(pickableScreens, false);
		return (hit?.object.userData.screen as Screen | undefined) ?? null;
	}

	function navigateProject(direction: number): void {
		const currentIndex = screens.indexOf(hoveredScreen ?? activeScreen ?? screens[0]);
		const nextIndex = (currentIndex + direction + screens.length) % screens.length;
		hoveredScreen = screens[nextIndex];
		hoverLabel.textContent = `${hoveredScreen.project.title} — ${hoveredScreen.project.category}`;
		showProject(hoveredScreen);
	}

	canvas.addEventListener('pointermove', (event: PointerEvent) => {
		hoveredScreen = pickScreen(event.clientX, event.clientY);
		canvas.style.cursor = hoveredScreen ? 'pointer' : 'default';
		hoverLabel.textContent = hoveredScreen
			? `${hoveredScreen.project.title} — ${hoveredScreen.project.category}`
			: '';
	});

	canvas.addEventListener('pointerdown', (event: PointerEvent) => {
		hoveredScreen = pickScreen(event.clientX, event.clientY);
		showProject(hoveredScreen === activeScreen ? null : hoveredScreen);
	});

	let wheelLocked = false;
	let wheelUnlockTimeout: number | undefined;
	studio.addEventListener(
		'wheel',
		(event: WheelEvent) => {
			if (event.deltaY === 0) return;
			event.preventDefault();

			if (Math.abs(event.deltaY) >= Math.abs(event.deltaX) && !wheelLocked) {
				wheelLocked = true;
				navigateProject(event.deltaY > 0 ? 1 : -1);
			}

			if (wheelUnlockTimeout !== undefined) {
				window.clearTimeout(wheelUnlockTimeout);
			}
			wheelUnlockTimeout = window.setTimeout(() => {
				wheelLocked = false;
				wheelUnlockTimeout = undefined;
			}, 250);
		},
		{ passive: false },
	);

	canvas.addEventListener('keydown', (event: KeyboardEvent) => {
		if ((event.key === 'Enter' || event.key === ' ') && hoveredScreen) {
			event.preventDefault();
			showProject(hoveredScreen === activeScreen ? null : hoveredScreen);
		}
		if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
			event.preventDefault();
			const direction = event.key === 'ArrowRight' ? 1 : -1;
			startVideoEffect(
				(activeVideoEffectIndex + direction + videoEffects.length) % videoEffects.length,
			);
		}
	});

	closeButton.addEventListener('click', () => showProject(null));

	window.addEventListener('keydown', (event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			showProject(null);
		}
		if ((event.key === 'f' || event.key === 'F') && !reducedMotion) {
			startVideoEffect();
		}
	});

	function startVideoEffect(index = nextVideoEffectIndex): void {
		if (reducedMotion) return;

		const definition = videoEffects[index];
		activeVideoEffectIndex = index;
		nextVideoEffectIndex = (index + 1) % videoEffects.length;

		for (const buffer of [effectsCanvas, effectSourceCanvas, effectHistoryCanvas]) {
			buffer.width = renderer.domElement.width;
			buffer.height = renderer.domElement.height;
		}
		effectContextClear();

		activeEffect = { definition, startedAt: performance.now() };
		lastEffectFrameAt = 0;
		effectLabel.textContent = definition.label;
		effectLabel.classList.add('is-visible');
		effectsCanvas.style.display = 'block';
	}

	function effectContextClear(): void {
		const { width, height } = effectsCanvas;
		effectsContext.clearRect(0, 0, width, height);
		effectSourceContext.clearRect(0, 0, width, height);
		effectHistoryContext.clearRect(0, 0, width, height);
	}

	function drawRgbGlitch(width: number, height: number, elapsed: number): void {
		const source = effectSourceContext.getImageData(0, 0, width, height);
		const result = effectsContext.createImageData(width, height);
		const pixels = source.data;
		const output = result.data;

		for (let y = 0; y < height; y += 1) {
			const redShift = Math.round(Math.sin(y * 0.09 + elapsed * 0.025) * 8);
			const blueShift = -redShift + Math.round(Math.sin(y * 0.03) * 3);
			for (let x = 0; x < width; x += 1) {
				const target = (y * width + x) * 4;
				const redX = THREE.MathUtils.clamp(x - redShift, 0, width - 1);
				const blueX = THREE.MathUtils.clamp(x - blueShift, 0, width - 1);
				output[target] = pixels[(y * width + redX) * 4];
				output[target + 1] = pixels[target + 1];
				output[target + 2] = pixels[(y * width + blueX) * 4 + 2];
				output[target + 3] = pixels[target + 3];
			}
		}
		effectsContext.putImageData(result, 0, 0);
	}

	function drawThermalVision(width: number, height: number): void {
		const palette = [
			[9, 4, 45],
			[18, 30, 170],
			[115, 18, 180],
			[238, 24, 58],
			[255, 142, 20],
			[255, 239, 97],
			[255, 255, 240],
		];
		const source = effectSourceContext.getImageData(0, 0, width, height);
		const result = effectsContext.createImageData(width, height);

		for (let pixel = 0; pixel < source.data.length; pixel += 4) {
			const luminance =
				(source.data[pixel] * 0.2126 +
					source.data[pixel + 1] * 0.7152 +
					source.data[pixel + 2] * 0.0722) /
				255;
			const rampPosition = luminance * (palette.length - 1);
			const lowerIndex = Math.floor(rampPosition);
			const upperIndex = Math.min(lowerIndex + 1, palette.length - 1);
			const mix = rampPosition - lowerIndex;

			for (let channel = 0; channel < 3; channel += 1) {
				result.data[pixel + channel] = Math.round(
					palette[lowerIndex][channel] * (1 - mix) +
						palette[upperIndex][channel] * mix,
				);
			}
			result.data[pixel + 3] = source.data[pixel + 3];
		}
		effectsContext.putImageData(result, 0, 0);
	}

	function drawSolarize(width: number, height: number): void {
		const source = effectSourceContext.getImageData(0, 0, width, height);
		const result = effectsContext.createImageData(width, height);
		for (let pixel = 0; pixel < source.data.length; pixel += 4) {
			for (let channel = 0; channel < 3; channel += 1) {
				const value = source.data[pixel + channel];
				const solarized = value > 128 ? 255 - value : value;
				result.data[pixel + channel] = THREE.MathUtils.clamp(
					(solarized - 128) * 1.8 + 128,
					0,
					255,
				);
			}
			result.data[pixel + 3] = source.data[pixel + 3];
		}
		effectsContext.putImageData(result, 0, 0);
	}

	function drawVideoEffect(time: number): void {
		if (!activeEffect) return;

		const width = effectsCanvas.width;
		const height = effectsCanvas.height;
		if (time - lastEffectFrameAt < 1000 / 30) return;
		lastEffectFrameAt = time;
		const elapsed = time - activeEffect.startedAt;

		effectSourceContext.clearRect(0, 0, width, height);
		effectSourceContext.drawImage(renderer.domElement, 0, 0, width, height);
		effectsContext.clearRect(0, 0, width, height);
		effectsContext.globalAlpha = 1;
		effectsContext.globalCompositeOperation = 'source-over';
		effectsContext.filter = 'none';

		switch (activeEffect.definition.name) {
			case 'negative':
				effectsContext.filter = 'invert(1)';
				effectsContext.drawImage(effectSourceCanvas, 0, 0);
				effectsContext.filter = 'none';
				break;
			case 'rgb-glitch':
				drawRgbGlitch(width, height, elapsed);
				break;
			case 'vhs-rewind': {
				for (let y = 0; y < height; y += 2) {
					const offset = Math.sin(y * 0.06 + elapsed * 0.025) * 5;
					effectsContext.drawImage(
						effectSourceCanvas,
						0,
						y,
						width,
						2,
						offset,
						y,
						width,
						2,
					);
				}
				effectsContext.fillStyle = 'rgba(15, 35, 65, 0.18)';
				effectsContext.fillRect(0, 0, width, height);
				effectsContext.fillStyle = '#fff';
				effectsContext.font = `bold ${Math.max(12, width * 0.025)}px monospace`;
				effectsContext.fillText(
					`◀◀ REW  00:0${Math.floor(elapsed / 250)}:${String(Math.floor(elapsed / 40) % 60).padStart(2, '0')}`,
					width * 0.04,
					height * 0.1,
				);
				break;
			}
			case 'pixel-sort':
				effectsContext.drawImage(effectSourceCanvas, 0, 0);
				for (let index = 0; index < 28; index += 1) {
					if (index % 2 === 0) {
						const y = Math.floor(random(0, height));
						const stripHeight = Math.max(2, Math.floor(random(2, height * 0.025)));
						const shift = random(-width * 0.16, width * 0.16);
						effectsContext.drawImage(
							effectSourceCanvas,
							0,
							y,
							width,
							stripHeight,
							shift,
							y,
							width,
							stripHeight,
						);
					} else {
						const x = Math.floor(random(0, width));
						const stripWidth = Math.max(2, Math.floor(random(2, width * 0.018)));
						const stretch = random(0.5, 2.2);
						effectsContext.drawImage(
							effectSourceCanvas,
							x,
							0,
							stripWidth,
							height,
							x,
							0,
							stripWidth,
							height * stretch,
						);
					}
				}
				break;
			case 'thermal-vision':
				drawThermalVision(width, height);
				break;
			case 'crt-monitor': {
				for (let y = 0; y < height; y += 2) {
					const curve = Math.pow((y / height - 0.5) * 2, 2) * width * 0.025;
					effectsContext.drawImage(
						effectSourceCanvas,
						0,
						y,
						width,
						2,
						curve,
						y,
						width - curve * 2,
						2,
					);
				}
				effectsContext.fillStyle = 'rgba(0, 0, 0, 0.22)';
				for (let y = 0; y < height; y += 3) {
					effectsContext.fillRect(0, y, width, 1);
				}
				const vignette = effectsContext.createRadialGradient(
					width / 2,
					height / 2,
					height * 0.2,
					width / 2,
					height / 2,
					Math.max(width, height) * 0.65,
				);
				vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
				vignette.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
				effectsContext.fillStyle = vignette;
				effectsContext.fillRect(0, 0, width, height);
				break;
			}
			case 'kaleidoscope': {
				const segments = 8;
				const angle = (Math.PI * 2) / segments;
				effectsContext.save();
				effectsContext.translate(width / 2, height / 2);
				for (let index = 0; index < segments; index += 1) {
					effectsContext.save();
					effectsContext.rotate(index * angle);
					if (index % 2 === 1) effectsContext.scale(-1, 1);
					effectsContext.beginPath();
					effectsContext.moveTo(0, 0);
					effectsContext.arc(0, 0, Math.hypot(width, height), -angle / 2, angle / 2);
					effectsContext.closePath();
					effectsContext.clip();
					effectsContext.drawImage(effectSourceCanvas, -width / 2, -height / 2);
					effectsContext.restore();
				}
				effectsContext.restore();
				break;
			}
			case 'datamosh':
				effectsContext.drawImage(effectSourceCanvas, 0, 0);
				for (let index = 0; index < 32; index += 1) {
					const blockWidth = Math.max(8, Math.floor(random(12, width * 0.08)));
					const blockHeight = Math.max(6, Math.floor(random(8, height * 0.08)));
					const x = Math.floor(random(0, Math.max(1, width - blockWidth)));
					const y = Math.floor(random(0, Math.max(1, height - blockHeight)));
					effectsContext.drawImage(
						effectHistoryCanvas,
						x,
						y,
						blockWidth,
						blockHeight,
						x + random(-width * 0.08, width * 0.08),
						y + random(-height * 0.04, height * 0.04),
						blockWidth,
						blockHeight,
					);
				}
				break;
			case 'solarize':
				drawSolarize(width, height);
				break;
			case 'motion-echo':
				effectsContext.globalAlpha = 0.42;
				effectsContext.drawImage(effectHistoryCanvas, -3, 0, width, height);
				effectsContext.globalAlpha = 0.52;
				effectsContext.drawImage(effectSourceCanvas, random(-8, 8), 0);
				effectsContext.globalAlpha = 0.78;
				effectsContext.drawImage(effectSourceCanvas, 0, 0);
				break;
		}

		effectHistoryContext.clearRect(0, 0, width, height);
		if (activeEffect.definition.name === 'motion-echo') {
			effectHistoryContext.drawImage(effectsCanvas, 0, 0);
		} else {
			effectHistoryContext.drawImage(effectSourceCanvas, 0, 0);
		}
	}

	function resize(): void {
		const width = window.innerWidth;
		const height = window.innerHeight;
		renderer.setSize(Math.max(1, Math.floor(width / 2.2)), Math.max(1, Math.floor(height / 2.2)), false);
		camera.aspect = width / height;
		camera.fov = width / height < 1 ? 70 : 46;
		camera.updateProjectionMatrix();
	}

	window.addEventListener('resize', resize);
	resize();
	status.hidden = true;
	startVideoEffect(activeVideoEffectIndex);

	const animationStartedAt = performance.now();
	let previousFrameAt = animationStartedAt;
	let frame = 0;
	function animate(): void {
		const now = performance.now();
		const delta = Math.min((now - previousFrameAt) / 1000, 0.05);
		previousFrameAt = now;
		const time = (now - animationStartedAt) / 1000;
		frame += 1;

		for (const screen of screens) {
			if (frame % 4 === screen.index % 4 || screen === hoveredScreen || screen === activeScreen) {
				drawScreen(screen, time);
			}
		}

		if (activeScreen) {
			activeScreen.mesh.getWorldPosition(desiredTarget);
			const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(
				activeScreen.mesh.getWorldQuaternion(new THREE.Quaternion()),
			);
			const distance =
				Math.max(
					activeScreen.worldHeight / 2,
					activeScreen.worldWidth / (2 * camera.aspect),
				) /
				Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
				1.45;
			desiredPosition.copy(desiredTarget).addScaledVector(normal, distance);
		} else {
			desiredPosition.set(
				pointer.x * 1.2,
				basePosition.y + pointer.y * 0.55,
				basePosition.z - (window.innerWidth / window.innerHeight < 0.8 ? 4 : 0),
			);
			desiredTarget.copy(baseTarget);
		}

		camera.position.lerp(desiredPosition, 0.055);
		currentTarget.lerp(desiredTarget, 0.07);
		camera.lookAt(currentTarget);

		if (!reducedMotion) {
			for (const particle of dust) {
				particle.phase += delta * particle.speed;
				particle.position.x += Math.sin(particle.phase * 3) * delta * 0.025;
				particle.position.y += Math.cos(particle.phase * 2) * delta * 0.012;
			}
			for (const cloud of smokeClouds) {
				cloud.phase += delta * cloud.speed;
				cloud.mesh.position.x = cloud.origin.x + Math.sin(cloud.phase) * 0.28;
				cloud.mesh.position.z = cloud.origin.z + Math.cos(cloud.phase * 0.7) * 0.18;
				cloud.mesh.material.opacity =
					cloud.baseOpacity * (0.82 + Math.sin(cloud.phase * 1.4) * 0.18);
			}
			for (const spark of sparks) {
				spark.age += delta;
				if (spark.age >= spark.lifetime) {
					resetSpark(spark);
					continue;
				}
				const progress = spark.age / spark.lifetime;
				spark.velocity.y -= delta * 1.3;
				spark.position.addScaledVector(spark.velocity, delta);
				spark.material.opacity =
					spark.baseOpacity *
					Math.sin(progress * Math.PI) *
					(0.78 + Math.sin(time * 48 + spark.position.x) * 0.22);
			}
			spotlight.intensity = 650 + (Math.random() > 0.97 ? random(-35, 35) : 0);
			accentLights.forEach((light, index) => {
				light.intensity = 10 + Math.sin(time * 2 + index * 2) * 2;
			});

		}

		renderer.render(scene, camera);
		drawVideoEffect(performance.now());
		window.requestAnimationFrame(animate);
	}

	animate();
}
