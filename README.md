# The Wine Estate — A Place Beyond Time
Independent standalone private vineyard website with a real-time Three.js 3D experience, photo visual references, and optional original instrumental ambience.

## Run
Extract the project, open a terminal in this folder, and run:
  python -m http.server 8000 --directory dist
Open http://localhost:8000 in a WebGL-enabled browser. No npm installation is needed. The website must be served by HTTP; opening index.html directly as a file does not allow ES module loading in many browsers.

## Files
- dist/index.html: standalone estate site
- dist/style.css: responsive visual design
- dist/experience.js: real-time estate (approximately 100-acre conceptual site) and connected walkthrough, including the grape bunches and trellis geometry
- dist/page.js: navigation, gallery, grape tabs, and local enquiry drafting
- dist/assets/: supplied concept imagery, generated illustrative grape imagery, texture maps, and original audio
- dist/vendor/: Three.js r160.1, licensed MIT (license included)
The 100-acre illustrative area is a 636.15 × 636.15 m square; it is not a confirmed site plan. The building model is conceptual and not photorealistic CAD/photogrammetry. The still images and model do not necessarily match exactly. No official location, acreage, approved architecture, confirmed plant varieties, rates or availability have been represented.
PBR surface texture sets: Poly Haven (CC0), White Plaster Rough 01, Oak Veneer 02, Stone Tiles 02, Clay Roof Tiles 02, Marble 01. https://polyhaven.com/license
The enquiry form prepares a draft locally; it does not send it to a server or email.

The 3D tour now starts automatically when its viewport is in view and loops through the vineyard, exterior, entrance and interior. It starts without sound. Use Play/Pause tour, manual room controls, dragging and scroll to take over. Reduced-motion preferences suppress the automatic start, and leaving the viewer pauses the camera timeline.

## Real-time rendering upgrade
- Procedural instancing: rounded vine canopies, individual grape berries, alpha-cutout foliage, woodland clusters, and spatially batched meshes with per-instance color and transform variation. A continuous terrain extends beyond the 100-acre concept parcel.
- PBR: standard and physical materials, scanned Poly Haven base-color/normal/roughness maps; dielectric clearcoat for grape skins, glass, polished stone and water.
- Normal maps: scanned architectural normal maps and a generated tangent-space leaf-vein normal map. Alpha-tested leaf cards have a generated opacity atlas; shadow maps use the same cutout. The directional light uses an adaptive orthographic shadow frustum with PCF soft shadows and throttled updates.
- Image-based lighting: 1K Kloppenheim 06 (Pure Sky) by Poly Haven, CC0 (https://polyhaven.com/a/kloppenheim_06_puresky). The RGBE HDR image is loaded locally and prefiltered with PMREM for physically based diffuse/specular illumination. Hemisphere and directional lights are a fallback.
- Planar reflections: Three.js r160 Reflector with a reflected camera and an oblique clipping plane, offscreen render target, Fresnel/ripple shader, and distance/refresh limits, used on the courtyard fountain. Standard PBR water remains visible outside reflection range.
The bundled RGBELoader and Reflector are Three.js examples from r160, MIT, with local import paths. See dist/vendor/three-LICENSE.txt. The scene remains an illustrative real-time model rather than a photogrammetric reconstruction.

## Drone and all-elevations upgrade
- A higher, wider aerial approach over a continuous undulating landscape, with scanned grass and farm-soil PBR surface maps, irregular vine canopies, more woodland and terrain-following farm tracks. Grass Ground and Farm Soil textures: Poly Haven, CC0 (https://polyhaven.com/a/grass_ground and https://polyhaven.com/a/farm_soil).
- A full 18-second, continuous 360-degree orbit around the residence before approaching the entrance, including new wraparound shutters, stone courses, rear balcony, wing windows and rear terrace. Every view is rendered from the same actual Three.js geometry.
- Adaptive render resolution targets a sharper image on desktop (up to 2× supersampling, capped near 4K pixel count), with lower resolution on slower devices. Actual display resolution and frame rate depend on the device. This is an illustrative modeled estate, not a scanned photoreal reconstruction.

## Cinematic residence explorer and visit prototype
- The vineyard now uses individually oriented, naturally curved parcel rows, elevation-following roads, richer terrain relief, more textured foliage and woodland margins. All motion is real-time perspective geometry; the supplied stills are separate design references.
- The original central residence has a liftable Three.js object group containing its roof, upper-storey facade, balconies and ground-floor ceiling. The actual furnished ground floor remains visible, with projected selectable room markers. The introductory flight pauses at the floor plan so a visitor can choose a space. The roof returns as the camera descends through the central gallery, and a floor-plan control returns from each room. The upper storey and side wings are exterior-only, not complete interior models.
- Added six textured glTF props from Poly Haven (CC0): sofa_02, dining_chair_02, dining_table, modern_arm_chair_01, antique_ceramic_vase_01, throw_pillows_01. These replace procedural placeholders after loading; the geometry/material fallbacks remain if the assets fail. The modeled bed, pleated curtains, folded throw, curved tableware, contact shadows and cabinetry remain original procedural geometry. New surface maps: Leafy Grass and Rough Linen (normal and roughness), Poly Haven CC0. https://polyhaven.com/license
- GLTFLoader and BufferGeometryUtils are Three.js r160.1 examples (MIT, bundled license).
- Visit planner: preferred arrival/departure, guests, experience choice, optional extras, live summary, and copyable enquiry draft. This is a client-side prototype; no availability, confirmed bookings, payment, data transmission or reservation backend.
- Verified code-level automated tour, 360-degree stage, roof lift/return, room and plan transitions, doorway checks, projected mobile plan bounds, local resource integrity and enquiry summary/draft logic. Actual WebGL visual quality and real device frame rate have not been verified here. The custom estate is illustrative, not photographic reconstruction or approved architectural data.
