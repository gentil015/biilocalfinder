# Trade pictures

Makes the 3D pictures of the mobile app (`apps/mobile/assets/trades` and `rooms`).
Needs Python 3.13 with `bpy` (Blender), `pillow` and `numpy`. From this folder:

    SP=64 python objects.py 560     # one object per trade -> out/
    SP=64 python rooms.py 1 home party work welcome
    python pack.py                  # small WebP files into the app
