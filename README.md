# Arta Razavi · Engineering Physics Portfolio

I’m an Engineering Physics student at UBC. This portfolio lets visitors rotate, zoom and explore exploded views of seven mechanical assemblies, and presents two civil engineering drawings alongside them.

[Explore the interactive portfolio](https://arta-razavi.github.io/)

## How the viewer works

The page preloads the assemblies and drawing sheets and displays the first project beside the introduction. Selecting the viewer expands the same canvas, preserving the current camera and assembly pose. Each project title travels with its model when the next project slides into view.

The automatic showcase holds each assembly for four seconds, shows its exploded view for four seconds, then reassembles it for three seconds before advancing. Interaction pauses the sequence for 30 seconds. Visitors who prefer reduced motion can explore the models manually.

## Making small edits

| What to change | Where to edit |
| --- | --- |
| Introduction, header, contact links and viewer button labels | [index.html](index.html) |
| Project titles, descriptions, display order and starting camera angles | [scripts/projects.js](scripts/projects.js) |
| Showcase hold times, idle timeout and slide duration | The `showcaseTiming` object in [scripts/projects.js](scripts/projects.js), in milliseconds |
| Typography and colours | The variables at the top of [styles/portfolio.css](styles/portfolio.css) |
| Responsive layout, header motion and control placement | The named sections in [styles/portfolio.css](styles/portfolio.css) |
| Click-to-expand transition | [scripts/hero.js](scripts/hero.js) |

To feature the airframe first, move its entire entry to the top of the project list. Its camera, title, description and assembly behavior travel with it.

## Local preview

From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000/). GitHub Pages serves the same HTML, CSS and JavaScript files. There is no build step or package installation.

## Inside the renderer

The [viewer controller](scripts/viewer.js) manages the showcase sequence, project navigation and details dialog. The [mesh reader](scripts/viewer/mesh.js) decompresses the files in [assets](assets/) and decodes their indexed geometry. The [renderer](scripts/viewer/renderer.js) prepares the geometry once and applies the assembly transforms for each frame. It uses WebGL 2 when available and loads a [Canvas 2D renderer](scripts/viewer/software-view.js) as a fallback. Pointer, touch and keyboard camera controls are in [camera.js](scripts/viewer/camera.js).

The gearbox and XP0 use their existing assembly transforms. The [part poses](scripts/viewer/assemblies/poses.js) drive the indexer, watercolor palette, pocket mirror and chopstick jig in the source CAD coordinate system. The [Quadcopter V5 offsets](scripts/viewer/assemblies/quadcopter.js) group the 33 exported CAD bodies and eight illustrative motor and propeller parts by their attachments. Hovering a visible part labels it and pauses the current assembly until the pointer moves away. The civil drawing slide displays both sheets and opens either at full resolution.

The indexer's leaf deflection is a visual approximation sampled from the cam profile. A sampled clearance check found a 0.025 mm interference per side at the keyed carrier fit in the supplied geometry. The palette keeps the CAD seating position of the flask cup and moves each drawer as a rigid part, including its stops.
