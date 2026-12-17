# Apex Rush — World Circuit

Race five rivals around Tokyo, Miami, Paris, and Dubai. Pick one of six fictional cars, set the weather, and chase your best lap.

![A sunset race along Miami's Ocean Drive](docs/miami.jpg)

## Play

Open `index.html` in a desktop or mobile browser with WebGL 2. All scripts, fonts, and artwork are local. No package install, backend, or build step is required.

Open **Garage** to compare the six fictional cars. Drag the 3D preview to rotate it. Use **Circuits** to choose a city and **Settings** to adjust the number of laps, opponent difficulty, sound, and weather. Press **Start Race** to line up against five rivals.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W or ↑ | Tall pedal |
| Brake | S or ↓ | Wide pedal |
| Steer | A / D or ← / → | Left / right arrows |
| Nitro | Space or Shift | Lightning bolt |
| Pause or resume | Esc or P | Pause / Resume |

Keep the accelerator held and steer into turns. The chase camera and car follow the direction of the circuit. At speed, cornering pushes the car toward the outside barrier. Brake before sharp bends and use nitro on straights. Release nitro to recharge.

## Weather and graphics

Select **Weather** on the main menu to preview conditions on the chosen circuit. You can also change conditions in Settings or while paused. The browser remembers your choice and best lap times when local storage is available.

| Weather | What changes |
| --- | --- |
| Dynamic | Clouds gather, rain falls, then the road gradually dries out. |
| Clear | Full grip under the city's usual daylight, sunset, or night lighting. |
| Overcast | Softer lighting with dry roads. |
| Fog | Short sight lines and damp asphalt. |
| Rain | Reduced grip and braking, road reflections, and tire spray. |
| Storm | Dense rain, heavier spray, lower visibility, and the least grip. |

The cars have sculpted wheel arches, curved glass, and distinct rooflines. In the garage, drag a car to see the light move across the paint. On the track, a camera above your car captures nearby buildings, trees, lights, and sky for reflections on all six cars.

**Settings → Graphics** defaults to **High**. This enables detailed bodywork, real-time shadows and, on compatible WebGL 2 devices, a second camera for wet-road reflections. **Performance** lowers resolution and geometry detail, skips shadows and wet-road reflections, and updates car reflections less often.

## Circuits

These are original routes with stylized skylines inspired by real cities.

| City | Circuit | Length | Time of day |
| --- | --- | --- | --- |
| Tokyo | Neon Loop | 2.86 km | Night |
| Miami | Ocean Drive | 3.18 km | Sunset |
| Paris | Seine Sprint | 3.09 km | Morning |
| Dubai | Marina Run | 4.22 km | Afternoon |

Miami's revised Ocean Drive links a waterfront straight to sweeping bends and an inland S section. Its lap times are saved separately from the original route.

## Publish with GitHub Pages

1. Create a GitHub repository and commit the **contents** of this folder to the root of the `main` branch. Keep `index.html`, `style.css`, `assets/`, `src/`, and `vendor/` together. If using the standalone version, simply upload that HTML file as `index.html` instead.
2. Open the repository's **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select **main** and **/(root)**, then **Save**. After deployment, open the site link displayed in Pages.

See [GitHub's publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for other layouts. The game uses relative URLs and also works in a subdirectory of a published site.

## Source guide

- `src/data.js` defines car performance, city palettes, and closed spline routes.
- `src/car.js` builds car bodies, wheels, lights, and materials.
- `src/reflections.js` captures the garage and the passing city for reflections on car paint and glass.
- `src/world.js` builds roads, city geometry, landmarks, lighting, and weather.
- `src/surfaces.js` renders textured surfaces, trees, the sky, and reflections.
- `src/game.js` handles racing, rivals, physics, audio, timing, and the HUD.
- `src/ui.js` handles menus, car selection, and input.

After changing the WebP textures, run `node build.mjs` to refresh `assets/maps.js`, the texture bundle for offline play. This optional script also makes a new standalone `Apex-Rush.html` from the source files.

The packaged libraries include Three.js r169 (MIT) and the Barlow and Barlow Condensed fonts (SIL Open Font License). The [asphalt scan](https://polyhaven.com/a/asphalt_02) and panoramic skies and lighting maps come from [Poly Haven](https://polyhaven.com/license). See `vendor/` for credits and license texts. The title, building textures, and foliage were created with the built-in image generator. The prompts are recorded in `assets/artwork.txt`. Weather previews are rendered from the game.
