# Trade pictures

Makes the 3D pictures and icons of the mobile app and the website.
Needs Python 3.13 with `bpy` (Blender), `pillow` and `numpy`. From this folder:

    SP=64 python objects.py 560     # one object per trade -> out/
    SP=64 python rooms.py 1 home party work tech studio office welcome
    python pack.py                  # small WebP files into the app and the website
    SP=96 python pin.py 1024        # the logo pin
    python icons.py                 # app icon, opening screen, browser icons
