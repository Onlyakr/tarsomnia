# Layout of the DMG window, for dmgbuild. Run through scripts/build-dmg.sh.
work = defines["work"]  # noqa: F821, dmgbuild provides it
files = ["dist/Tarsomnia.app"]
symlinks = {"Applications": "/Applications"}
icon = "Resources/AppIcon.icns"
background = f"{work}/back.tiff"
format = "UDZO"
window_rect = ((300, 300), (560, 368))
icon_size = 112
text_size = 13
icon_locations = {"Tarsomnia.app": (140, 160), "Applications": (420, 160)}
show_toolbar = show_status_bar = show_pathbar = show_sidebar = show_tab_view = False
