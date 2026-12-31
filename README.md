<div align="center">

# TORQ

**Four vehicles · Nine trails · Up to 75 checkpoints**

[Play locally](#play-locally) · [Garage](#garage) · [Trails](#trails) · [Controls](#controls) · [Underbody](#underbody) · [Engineering](TECH_STACK.md) · [Graphics comparison](docs/graphics-review.md)

![Viper at the start of Basalt Coast under moonlight](docs/coast-night.jpg)

</div>

Pick a line over sandstone shelves, carry momentum through wet ruts or brake before the gravel drops away into the sea. **Torq** is a single-player off-road time trial built with Three.js and Blender. Each vehicle can tackle every route by day or at night.

## Review build

[**Play Thar 126**](Play%20Thar.cmd) opens Sunken Kiln in the new open-top 4×4. Drag to orbit, press **C** for the dashboard, or press **V** to sit behind the wheel on the right. **W** drives away in chase view from the exterior preview and in cabin view from the dashboard.

[Exterior](docs/review-thar.jpg) · [Dashboard](docs/review-thar-dash.jpg) · [Driver’s view](docs/review-thar-cabin.jpg) · [Live preview](http://127.0.0.1:43185/?vehicle=thar&trail=kiln&view=front)

[Garage](docs/review-selection.jpg) · [Kestrel cabin](docs/review-kestrel.jpg) · [Gannet cabin](docs/review-gannet.jpg) · [Viper cabin](docs/review-viper.jpg) · [Recovery winch](docs/review-winch.jpg)

Use [Play Torq.cmd](Play%20Torq.cmd) in this worktree to launch the review server on port **43185**. The original game can stay open on port 43184. Choose **G → New trials** to try the six additional tracks. The **Originals** tab keeps the six-gate courses.

| Trial | Distance | Gates | Conditions |
| --- | ---: | ---: | --- |
| [Flint Stair](http://127.0.0.1:43185/?trail=flint) | 8.3 km | 65 | Rock shelves, optional rain |
| [Cedar Basin](http://127.0.0.1:43185/?trail=cedar&vehicle=gannet) | 8.8 km | 69 | Thaw, snow and black ice |
| [Needle Cape](http://127.0.0.1:43185/?trail=cape&vehicle=viper) | 9.1 km | 71 | Ridgeline, optional rain |
| [Sunken Kiln](http://127.0.0.1:43185/?trail=kiln&weather=rain) | 8.6 km | 68 | Riverbed, optional rain |
| [Fir Summit](http://127.0.0.1:43185/?trail=summit&vehicle=gannet) | 9.6 km | 75 | Packed snow and ice |
| [Ebb Point](http://127.0.0.1:43185/?trail=ebb&vehicle=viper) | 9.3 km | 73 | Coastal shelves, optional rain |

[Rain preview](docs/review-rain.jpg) · [Snow preview](docs/review-snow.jpg) · [Try the Kestrel wipers](http://127.0.0.1:43185/?trail=kiln&weather=rain&view=cabin)

Use **T** or the pause menu to toggle rain on any snow-free route, including the originals. Starting with rain in the garage gives you a wet track. Turning it on during a drive lets you feel the ground soften. Spinning the tires digs wheel ruts. Mud lingers after rain stops. The Kestrel, Gannet and Thar have automatic wipers. The Viper has an open cockpit.

**L** cycles **4H → 4L → 2H** below 5 km/h. In 2H the rear wheels receive the drive torque and **X** locks the rear axle. The five-speed automatic shifts with road speed, grade and accelerator demand. Choose flags or posts under **Pause → Trail markers**.

The engine idles audibly as soon as the drive loads from either Windows launcher. If a browser tab blocks playback, click **Start sound** or press **M** while parked. Press **M** to mute or restore sound.

All four vehicles can drive any course. **V** enters or leaves the cabin. Drag to look around. Switch lighting with **N** or the sun and moon button. The change takes 2.6 seconds and can reverse mid-transition. Reduced motion makes it instant.

For a recovery test, start [Flint Stair](http://127.0.0.1:43185/?trail=flint) in the Kestrel or Thar. Stop near a tree with an amber strap and press **F** to attach. **B** cycles eligible trees and **E** reels while held. Watch the orange line on the map and the load in kN. Release **E** to let the line go slack, then **F** to disconnect. The front winch selects unobstructed forward anchors within 42 metres. **R** still recovers the vehicle at the last checkpoint.

## Play locally

The following clone instructions refer to the released version. Use the review worktree above for the new trials.

Use **Node.js 24** and a WebGPU-capable browser. Torq falls back to WebGL 2 on unsupported devices. Download the repository or clone it with Git.

```sh
git clone https://github.com/sriram-gt/torq.git
cd torq
```

**Windows** — Double-click **[Play Torq.cmd](Play%20Torq.cmd)**. The launcher installs Three.js on first use, starts a local server and opens a separate Chrome window with the high-performance GPU requested.

**Terminal** — From the project folder, run the following commands and open [Torq on localhost](http://127.0.0.1:43184/).

```sh
npm ci --ignore-scripts
npm start
```

The exported vehicles are included. Once Three.js is installed, you can play offline. Press **G** to choose a vehicle, route and time of day. **Start drive** begins a fresh run. The clock starts when you first drive or reel in the winch.

## Garage

| Kestrel | Gannet | Viper |
| :--- | :--- | :--- |
| ![Yellow Kestrel 4×4](assets/kestrel.jpg) | ![Teal Gannet pickup](assets/gannet.jpg) | ![Red Viper rock racer](assets/viper.jpg) |
| **Expedition 4×4** · The heaviest rig, with a roof rack and rear-mounted spare. Ease it over ledges in low range. | **Trail pickup** · A single cab, open bed and the most engine torque in the lineup. Feed in throttle gently on loose climbs. | **Rock racer** · A low, light tubular cage with exposed suspension. The tightest steering makes quick line changes possible. |

**Thar 126** · This open-top trial truck has a raised winch, blue beadlocks and a right-hand-drive cockpit. The [dashboard view](http://127.0.0.1:43185/?vehicle=thar&trail=kiln&view=dash) shows the instruments, pedals and twin levers.

[View the vehicle and trail selector](docs/review-selection.jpg)

## Trails

| Route | Day | Night |
| :--- | :---: | :---: |
| **Red Mesa**<br>Dry washes, sandstone steps and loose shoulders. | [![Red Mesa by day](docs/mesa.jpg)](docs/mesa.jpg) | [![Red Mesa at night](docs/mesa-night.jpg)](docs/mesa-night.jpg) |
| **Pine Divide**<br>A forest climb through damp ruts and granite outcrops. | [![Pine Divide by day](docs/pine.jpg)](docs/pine.jpg) | [![Pine Divide at night](docs/pine-night.jpg)](docs/pine-night.jpg) |
| **Basalt Coast**<br>Cliffside gravel, washboards and sea stacks above moving water. | [![Basalt Coast by day](docs/coast.jpg)](docs/coast.jpg) | [![Basalt Coast at night](docs/coast-night.jpg)](docs/coast-night.jpg) |

Follow the yellow line on the rotating map. The flag gives the straight-line distance to the next gate. If a ridge hides the trail, switch to the spotter camera. Recovering returns you to the last cleared gate and keeps the clock running.

## Controls

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| **W / S** | Accelerate / brake, hold to reverse | **G** | Choose a vehicle and trail |
| **A / D** | Steer left / right | **N** | Switch day and night mid-drive |
| **Space** | Handbrake | **C** | Cycle views, including the Thar exterior and dashboard |
| **L** | Cycle 4H, 4L and 2H below 5 km/h | **Drag** | Orbit the camera |
| **X** | Toggle differential locks | **U** | Inspect the underbody |
| **R** | Recover to the last gate | **M** | Mute or restore sound |
| **T** | Toggle rain on snow-free routes | **V** | Toggle cabin camera |
| **F / B** | Attach or release winch / cycle anchors | **Hold E** | Reel in winch |
| **Arrow keys** | Drive and steer | **Esc / P** | Pause, restart or change graphics |

## Underbody

![Kestrel chassis in the underbody inspector](docs/underbody.jpg)

Press **U** with a wheel on a rock to freeze the suspension under load. Select either axle, drag to rotate and scroll to zoom. Look for the driveshafts, coil springs, differential housings, skid plates, exhaust and vented brake rotors. Press **U** again to return to the same spot.

## Graphics and performance

**Auto** targets 60 FPS with a 1080p pixel budget and adaptive resolution. Use **Esc → Graphics** to switch to **Quality** for close inspection or **Performance** for a lighter render load. On a laptop with two GPUs, use the Windows launcher to request the discrete GPU.

**WebGPU** uses per-object motion vectors for speed blur and SMAA for smoother silhouettes. Press **Esc → Motion blur** to toggle it. Torq starts with blur off when your device requests reduced motion.

Look closely at the loose stones in the trail and the bedding on vertical rock faces. Parallax mapping gives the ground depth, and triplanar textures wrap around the cliffs. Wind moves the grasses and firs. Tire shadows respond to the weight on each corner.

The renderer pairs physically based paint, rubber and metal finishes with day and night HDR environment captures filtered through PMREM. Three shadow cascades, GTAO, selective lamp bloom and ACES filmic tone mapping complete the frame. WebGL 2 retains the earlier SSAO renderer.

[Live frame counter](http://127.0.0.1:43184/?profile=live) · [Full 1080p drive](http://127.0.0.1:43184/?profile=run&full=1&trail=pine&vehicle=gannet&time=night) · [Benchmark results and render settings](TECH_STACK.md)

## Development

```sh
npm test
npm run bench
```

Tests cover all 36 vehicle and route pairings, sound at idle, vehicle geometry, traction, suspension, controls and recovery. The Node benchmark measures simulation time. Use the browser profile above to measure rendering.

Editable Blender sources are included for [Kestrel](blender/Kestrel.blend), [Gannet](blender/Gannet.blend), [Viper](blender/Viper.blend) and [Thar 126](blender/Thar.blend). To regenerate a model with Blender 4.5 LTS on your PATH, pass `kestrel`, `gannet`, `viper` or `thar` to [build.py](blender/build.py).

```sh
blender -b --factory-startup --python-exit-code 1 -P blender/build.py -- gannet
```

**Regeneration replaces both the selected .blend and .glb files.** Save manual edits separately.
