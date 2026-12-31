# Torq engineering notes

[Back to the game](README.md) · [Vehicle generator](blender/build.py) · [Trail catalog](src/catalog.js)

## Runtime

Torq runs in a WebGL 2 browser. Node.js 24 serves files over loopback and runs the tests. The import map resolves Three.js **0.188.0** and its addons from the same installation. Three.js is the only npm dependency. Blender **4.5.9 LTS** is used for authoring and export.

The [catalog](src/catalog.js) selects one vehicle and one landscape from URL parameters. Starting another drive reloads the page so the browser can release the previous scene. Only the selected GLB and its two lighting probes are needed for a run. Example configuration for [Pine Divide at night](http://127.0.0.1:43184/?vehicle=gannet&trail=pine&time=night&quality=Auto) follows.

| Parameter | Values | Default |
| --- | --- | --- |
| `vehicle` | `kestrel`, `gannet`, `viper` | `kestrel` |
| `trail` | `mesa`, `pine`, `coast` | `mesa` |
| `time` | `day`, `night` | `day` |
| `quality` | `Auto`, `Quality`, `Performance` | `Auto` |

## Vehicle dynamics

The [solver](src/dynamics.js) steps at **120 Hz**. Each wheel has its own suspension displacement, vertical speed, rotation, contact load, slip and surface. Braking and steering compete for tire grip. Low range changes the drive ratio and the differential locks couple wheel speeds.

| Vehicle | Sprung mass | Engine torque setting | Center of gravity setting | Spring multiplier |
| --- | ---: | ---: | ---: | ---: |
| Kestrel | 2,160 kg | 441 N·m | 1.04 m | 1.00 |
| Gannet | 2,030 kg | 490 N·m | 0.97 m | 1.09 |
| Viper | 1,660 kg | 472 N·m | 0.88 m | 0.81 |

All three share the same 3 m wheelbase, four 64 kg unsprung corners and a common set of underbody attachment points. The values are gameplay tuning parameters. Shell contacts approximate rollover and chassis impact. Extreme travel can cause visual clipping, and individual components do not take damage.

Blender uses metres, +Y forward and +Z up. The exported scene uses +Y up with the vehicle facing −Z. Keep the origins and names of Body, FL, FR, RL, RR, Spare, axles, knuckles, dampers, shafts, springs and steering links when editing. [vehicle.js](src/vehicle.js) reads link lengths from glTF extras. The road wheels share rotor geometry, while calipers follow the knuckles. The generator saves the editable scene before batching meshes for the browser.

## Landscape

[world.js](src/world.js) defines the route centerlines and slopes. Station `s` increases along world −Z. [surfaces.js](src/surfaces.js) combines each height field with its terrain details. The terrain shader blends surface weights and the wheels use the dominant material for grip. Tire prints change the rendered surface without altering its height.

- **Red Mesa** uses skewed sandstone steps with rounded lips and different heights across the trail.
- **Pine Divide** adds root bumps, wheel ruts and a raised ledge. [biomes.js](src/biomes.js) groups firs into stands, instances shared meshes and limits detailed shadows to trees near the trail.
- **Basalt Coast** adds rippled rock and uneven sand. The ocean shader reads terrain depth for the foam band and combines scrolling normals with directional highlights. Dropping into the water triggers recovery.

## Rendering

1. [graphics.js](src/graphics.js) captures the landscape and sky at the starting position before adding the vehicle. Three.js PMREM filters each 256-pixel half-float HDR cube face for different material roughness levels. Day and night have separate fixed probes. Switching time also updates the sky, fog, direct light, exposure, reflectors and vehicle lights.
2. [finishes.js](src/finishes.js) maps fine scratches, pits, brushed grain and oxidation in local mesh space. Three PCF shadow cascades split at 14, 46 and 135 m. Contact shading follows the tire loads. The far shadow map omits the vehicle.
3. [post.js](src/post.js) renders linear color and depth once. SSAO reconstructs normals from depth, samples a rotated spiral and upsamples with depth weights. Emissive lenses mark the bloom mask in inverse alpha. Five downsample levels feed four blur scales into the final composite. ACES filmic tone mapping, display conversion and dithering precede the HTML instruments.

| Preset | Shadow map side | SSAO scale per axis | Samples | MSAA ceiling |
| --- | ---: | ---: | ---: | ---: |
| Auto | 1536 px | 50% | 12 | 2× |
| Quality | 2048 px | 75% | 20 | 4× |
| Performance | 768 px | 37.5% | 8 | Off |

Auto starts at up to 2,073,600 pixels. During driving it reduces resolution when frame time averages over 17.85 ms, stopping at 70% per axis. Three stable measurement windows allow a step back up. Quality uses up to 3,686,400 pixels. Performance uses 76% of the base width and height and shortens scenery draw distances. Hardware determines the available MSAA levels. Devices without floating-point color attachments skip HDR probes, SSAO and bloom.

## Measurement

Run `npm test` for the simulation and asset checks. [fleet-drive.js](tests/fleet-drive.js) loads each vehicle and generated route in an isolated process, steers toward a point ahead on the trail and checks all six gates. `npm run bench` measures CPU simulation cost in Node.js.

For browser rendering, append `?profile=live` for a rolling counter during manual play. Use `?profile=run` for 360 measured frames or `?profile=run&full=1` for all six gates. Both automated modes fix the drawing buffer at **1920 × 1080**, disable adaptive scaling, skip 48 warmup frames and simulate 1/60 second per rendered frame. Draw counts include shadows and postprocessing. FPS measures browser frame intervals. CPU submission can include driver stalls.

### RTX 4050 Laptop GPU

Headless Chrome with ANGLE D3D11, Auto graphics, fixed 1080p. The renderer string identified the NVIDIA GPU. The Windows launcher requests the same GPU preference through an isolated Chrome profile. Actual performance depends on power limits, display refresh, browser and the selected GPU.

| 360-frame approach | Day average | Night average |
| --- | ---: | ---: |
| Kestrel · Red Mesa | 117.7 FPS | 120.0 FPS |
| Gannet · Pine Divide | 120.0 FPS | 120.0 FPS |
| Viper · Basalt Coast | 119.0 FPS | 119.3 FPS |

Each full-route run below crossed all six gates. The links run the same drive on a local server.

| Full drive | Measured frames | Average FPS | 95th percentile frame time |
| --- | ---: | ---: | ---: |
| [Kestrel · Red Mesa · day](http://127.0.0.1:43184/?profile=run&full=1&time=day&vehicle=kestrel&trail=mesa) | 3,937 | 119.9 | 8.4 ms |
| [Gannet · Pine Divide · night](http://127.0.0.1:43184/?profile=run&full=1&time=night&vehicle=gannet&trail=pine) | 4,000 | 119.7 | 8.4 ms |
| [Viper · Basalt Coast · day](http://127.0.0.1:43184/?profile=run&full=1&time=day&vehicle=viper&trail=coast) | 3,814 | 119.8 | 8.5 ms |
