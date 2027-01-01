# Torq engineering notes

[Back to the game](README.md) · [Vehicle specifications](src/fleet.js) · [Trail catalog](src/catalog.js)

## Modes and maps

The [entry screen](src/entry.js) loads before the 3D renderer. [Trails](http://127.0.0.1:43185/?mode=trails) has three short courses. [Offroad](http://127.0.0.1:43185/?mode=offroad) contains the six long routes and three new landscapes. Both share the same [garage](src/picker.js). A direct drive URL skips selection. The HUD checks the projected flag against visible controls.

[Cross sections](src/expedition.js) supply the same surface elevations to the tyre contacts and ground renderer. [Terrain and foliage scans](docs/environment.md) load only on the three new landscapes. [Stream tiles](src/watercourse.js) follow the river bed, with foam near boulders and spray from loaded wheels. Water resistance uses wheel immersion and relative velocity.

The [Thar ROXX cabin](src/roxx-cabin.js) has [live digital instruments and a terrain monitor](src/roxx-instruments.js). The other vehicles use [their supplied cluster surfaces](src/cluster.js). Enter the cabin with V or add `view=cabin` to a drive URL. The seven closed vehicles have [model-specific instruments and controls](docs/instruments.md). Their [trip counters](src/meter-state.js) integrate speed at the physics rate. The displays refresh roughly every 33 ms inside the cabin, with immediate updates on button presses. The [Wrangler centre display](src/wrangler-screen.js) refreshes at about 10 Hz. Reduced-motion users get instant lighting changes.

The ten vehicles with windscreens have [rear-facing cameras](src/mirrors.js) at the mirror mounts. The Polaris has no mirrors, wipers or selectable ranges. In cabin view a single pass updates the oldest visible lens each frame, capped at about 31 Hz per mirror. Side views are 256 pixels wide and centre views are 384 pixels wide. Each mirror reflects the sightline from the current driver position around its calibrated normal. The side glass uses a wider angle and a rain-dependent refraction effect. Accessory mirrors reflect the environment probe outside the cabin.

The [fleet](docs/fleet.md) uses Meshopt-compressed geometry and WebP textures. The [rig](src/imported-rig.js) binds each model’s wheels and available steering and instrument parts at load time. Use `view=front` for orbiting and `view=dash` for instrument inspection. The seven SUV and Trail models have four-way hazard lights. Press J or use the warning triangle to flash the lamps and dashboard arrows in sync.

The [sound engine](src/sound.js) creates its Web Audio graph during startup and fades in at idle on the first drive frame. The [Windows launcher](launch.js) allows autoplay in Torq’s dedicated Chrome profile. If another browser suspends the context, the speaker button offers to start it. Pausing, opening the garage or hiding the tab fades out the mix before suspending the context.

The [winch](src/recovery.js) applies a damped pull at the front bumper in the physics solver. Hold F to reel at up to 1.78 m/s. Tension slows the motor and is capped by vehicle mass and a 34 kN maximum. Release F to brake the drum. The cable can go slack. The rendered rope follows the ground, while force acts along the direct line to the tree. It does not simulate wrapping around obstacles. The amber straps identify usable anchors.

The six long routes span 8.3–9.6 km. The catalog measures distance on the 3D road centerline at quarter-metre intervals. The surface adds local bumps and ruts. A moving ring of 34 terrain meshes covers 680 m. Fixed scenery batches and collision sectors are selected by longitudinal position. Use `practice=halfway` or `practice=final` to inspect later gates.

[Moisture](src/moisture.js) tracks rainfall and ground saturation. Both renderers and the four tire contacts use the same material proportions and retention factors. Fine soil softens more than gravel, sloping ground sheds water and solid rock stays hard. A half-metre grid remembers churn, with up to 6 cm of contact sinkage. The visual impressions use a separate, rolling high-resolution atlas. The model approximates pooling and drainage without simulating water flow or remeshing terrain. [Rain](src/rain.js) renders wind-driven streaks and impact rings. [Wipers](src/windshield.js) and moving water beads share [per-vehicle glass profiles](src/panes.js). Each motor adjusts its cadence to precipitation and vehicle speed. The blades clear droplets along the arc between simulation steps and park after completing a return stroke. Snow uses a lower arrival rate to approximate melting flakes.

[Wet cabin benchmark](docs/review-benchmark.jpg) · [Repeat the run](http://127.0.0.1:43185/?vehicle=roxx&trail=kiln&weather=rain&profile=run&view=cabin)

The snow and ice calculations use the [same terrain features](src/terrain-reaches.js) as the rendered drifts. Snow resists the tyres and compresses under load. The simulation tracks sinkage separately at each contact patch. Ice has less lateral and longitudinal grip.

## Runtime

Torq selects Three.js **0.188.0** WebGPU on supported devices and keeps WebGL 2 as a fallback. WebGPU requires a secure browser context such as HTTPS or loopback. Node.js 24 serves files and runs the tests. The import map resolves the core modules, WebGPU, TSL and addons from the same installation. Three.js is the only npm dependency. Blender **4.5.9 LTS** is used for authoring and export.

The [catalog](src/catalog.js) selects one vehicle and one landscape from URL parameters. Starting another drive reloads the page so the browser can release the previous scene. Only the selected vehicle is loaded. Example configuration for [Pine Divide at night](http://127.0.0.1:43185/?vehicle=hilux&trail=pine&time=night&quality=Auto) follows.

| Parameter | Values | Default |
| --- | --- | --- |
| `vehicle` | Any [garage ID](docs/fleet.md) | `scorpio` for direct links and Trails, `wrangler` in the Offroad picker |
| `mode` | `trails`, `offroad` | Choose a drive |
| `trail` | `mesa`, `pine`, `coast`, `granite`, `ford`, `ravine`, `flint`, `cedar`, `cape`, `kiln`, `summit`, `ebb` | `mesa` |
| `view` | `cabin`, `front`, `dash` | Chase |
| `weather` | `rain` on snow-free trails | Dry |
| `time` | `day`, `night` | `day` |
| `quality` | `Auto`, `Quality`, `Performance` | `Auto` |

## Vehicle dynamics

The [solver](src/dynamics.js) steps at **120 Hz**. Each wheel has its own suspension displacement, vertical speed, rotation, contact load, slip and surface. Braking and steering compete for tire grip. Low range changes the drive ratio and the differential locks couple wheel speeds.

| Vehicle | Sprung mass | Running mass | Engine torque setting | Low range |
| --- | ---: | ---: | ---: | ---: |
| Scorpio-N | 1,850 kg | 2,062 kg | 395 N·m | 2.47× |
| Thar ROXX | 1,830 kg | 2,050 kg | 380 N·m | 2.58× |
| Wrangler | 1,770 kg | 1,998 kg | 361 N·m | 2.72× |

[Handling profiles](src/handling.js) set hub mass, tread width, clearance, loose-ground grip, steering response and low-range gearing. Running mass includes all four hubs. Wheel load and tyre footprint affect sinkage and grip. Water forces use the velocity of each wheel relative to the local current. The values are gameplay tuning parameters. Shell contacts approximate rollover and chassis impact. Extreme travel can cause visual clipping, and individual components do not take damage.

[Route features](src/lines.js) distribute obstacles, steps and washouts along each course. [Hazards](src/hazards.js) use the same positions for geometry and collision. The automated driver follows a reference path around solid obstacles. Manual driving has no steering assistance. On Offroad maps a 12 m radius clears intermediate checkpoints. All finishes and short course checkpoints use 4.6 m.

The river uses a prescribed channel and current field. A travel-time coordinate moves surface detail along bends. Depth and flow vary by location. There is no full fluid simulation. The [windscreen film](src/glass-film.js) projects the remaining water from the curved pane and refracts the rendered scene. WebGL devices without HDR targets use direct highlights on the pane.

The active models use metres, +Y up and −Z forward. Keep the shell and wheel groups (`Shell`, `FL`, `FR`, `RL`, `RR`) and the part indices used by the rig when exporting a model. The [model notes](docs/fleet.md) list the source files and fittings. The Scorpio-N, XUV700, Fortuner, Hilux and Land Cruiser use the separate front suspension model.

## Landscape

[world.js](src/world.js) defines route centre lines and slopes. Station `s` increases along world −Z. [Terrain features](src/terrain-reaches.js) control local width, shoulders and surface relief. [surfaces.js](src/surfaces.js) combines them with the base height field. The terrain shader blends surface weights and the wheels use the dominant material for grip. The track texture records tyre prints. Wet soil and loose snow also change the contact height.

- **Red Mesa** squeezes through sandstone slots and opens onto gravel fans. A recovery tree on the right before the first bend gives the left shoulder a clear pull.
- **Pine Divide** combines fallen trunks, hollows and off-camber cutbanks. [biomes.js](src/biomes.js) groups firs into stands, instances shared meshes and limits detailed shadows to trees near the trail.
- **Basalt Coast** alternates between columns, fractured rock shelves and inlets. The ocean shader reads terrain depth for the foam band and combines scrolling normals with directional highlights. Dropping into deep water triggers recovery.

## Rendering

1. [graphics.js](src/graphics.js) captures the landscape and sky at the starting position before adding the vehicle. Three.js PMREM filters each 256-pixel half-float HDR cube face for different material roughness levels. Day and night have separate fixed probes. Switching time also updates the sky, fog, direct light, exposure, reflectors and vehicle lights.
2. [gpu-terrain.js](src/gpu-terrain.js) follows the eye ray through 4–9 layers of the terrain height field and refines the intersection. The effect fades out by 23 m. Cliff shaders blend world-space texture projections and reorient the relief gradients for each axis. A shared wind clock animates grass, shrubs and firs with a height-weighted bend. The soil shader projects an underframe shadow and four independent contact patches using wheel positions and loads.
3. [gpu-vehicle.js](src/gpu-vehicle.js) shares the tire deflection, painted surface detail, mud accumulation and light states with the simulation. [gpu-weather.js](src/gpu-weather.js) shades the sky, clouds and coastal water. The three PCF shadow cascades split at 14, 46 and 135 m.
4. [gpu.js](src/gpu.js) uses Three.js RenderPipeline. A single scene pass produces HDR color, depth, object velocity and a glow mask. GTAO reconstructs normals from depth. A speed-dependent shutter scales the motion vectors and limits streaks to 2.6% of the image in UV space. Stationary frames and camera cuts use a single tap. The composite adds bloom, applies ACES, transforms to sRGB and runs SMAA before the browser draws the instruments.

| WebGPU preset | Shadow map side | GTAO scale per axis | GTAO sample setting | Motion blur taps |
| --- | ---: | ---: | ---: | ---: |
| Auto | 1536 px | 50% | 9 | 7 |
| Quality | 2048 px | 75% | 16 | 11 |
| Performance | 768 px | 37.5% | 6 | 5 |

Use `?blur=off` to start with motion blur disabled. A reduced-motion preference also disables blur by default. In the pause menu, the WebGPU label identifies the active renderer.

### WebGL 2 fallback

Use `?renderer=webgl` to compare the previous renderer. [post.js](src/post.js) uses SSAO with depth-aware upsampling and an inverse alpha mask for lamp bloom. The WebGL path retains the original terrain relief, static vegetation and shadow footprint.

| Preset | Shadow map side | SSAO scale per axis | Samples | MSAA ceiling |
| --- | ---: | ---: | ---: | ---: |
| Auto | 1536 px | 50% | 12 | 2× |
| Quality | 2048 px | 75% | 20 | 4× |
| Performance | 768 px | 37.5% | 8 | Off |

Auto starts at up to 2,073,600 pixels. During driving it reduces resolution when frame time averages over 17.85 ms, stopping at 70% per axis. Three stable measurement windows allow a step back up. Quality uses up to 3,686,400 pixels. Performance uses 76% of the base width and height and shortens scenery draw distances. Hardware determines the available MSAA levels. Devices without floating-point color attachments skip HDR probes, SSAO and bloom.

## Measurement

Run `npm test` for the simulation and asset checks. [fleet-drive.js](tests/fleet-drive.js) loads each vehicle and generated route in an isolated process, steers toward a point ahead on the trail and checks all gates. `npm run bench` measures CPU simulation cost in Node.js.

For browser rendering, append `?profile=live` for a rolling counter during manual play. Use `?profile=run` for 360 measured frames or `?profile=run&full=1` to drive to the finish. Both automated modes fix the drawing buffer at **1920 × 1080**, disable adaptive scaling, skip 48 warmup frames and simulate 1/60 second per rendered frame. Draw counts include shadows and postprocessing. FPS measures browser frame intervals. CPU submission can include driver stalls.

### WebGPU on the RTX 4050 Laptop GPU

Headless Chrome 159 used the NVIDIA Lovelace adapter on Auto at 1920 × 1080. These samples cover the opening stretch, with 48 warmup frames and 360 measured frames per drive. The times measure browser frame intervals. Background load, refresh rate and power mode affect the results.

| Opening stretch | Average FPS | Median frame time | 95th percentile frame time |
| --- | ---: | ---: | ---: |
| [Scorpio-N · Red Mesa](http://127.0.0.1:43185/?profile=run&vehicle=scorpio&trail=mesa) | 73.1 | 16.1 ms | 25.0 ms |
| [Thar ROXX · Fir Summit](http://127.0.0.1:43185/?profile=run&vehicle=roxx&trail=summit) | 104.6 | 8.3 ms | 8.8 ms |
| [Thar ROXX · Sunken Kiln · rain, cabin](http://127.0.0.1:43185/?profile=run&vehicle=roxx&trail=kiln&weather=rain&view=cabin) | 106.1 | 8.3 ms | 16.7 ms |
