# full_body.glb — attribution and licence

`full_body.glb` is used to render the built-in exercise demo clips
(`assets/exercise-videos/*-3d.mp4`). It and the clips made from it are shared under
**CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/).

- Geometry: **Z-Anatomy – The libre 3D atlas of anatomy**, Gauthier Kervyn, Marcin Zielinski et al.,
  CC BY-SA 4.0 — https://github.com/Z-Anatomy/Models-of-human-anatomy
- Derived from **BodyParts3D**, © The Database Center for Life Science, CC BY-SA 2.1 JP —
  https://dbarchive.biosciencedbc.jp/en/bodyparts3d/
- Converted to GLB by anatomy-explorer (https://github.com/ArianArsenal/anatomy-explorer).
- Rig, skin weights and shape keys: **Dynamic Human Anatomy Engine** contributors, CC BY-SA 4.0 —
  https://github.com/xbox002000/dynamic-human-anatomy (`apps/web/public/models/full_body.glb`).
  No non-commercial Z-Anatomy parts (inner ear, kidney) are included.

Changes made for Wellth (`render_anatomy.py`): the hands and head are replaced by MPFB/MakeHuman
geometry (CC0), forearm tendons past the wrist and neck muscles under the head are trimmed, shorts
and shoes are added, the figure is posed for each exercise and rendered with its own shading.
