# Layout of the DMG window, for dmgbuild. Run through scripts/build-dmg.sh.
work = defines["work"]  # noqa: F821, dmgbuild provides it
files = ["dist/Tarsomnia.app"]
symlinks = {"Applications": "/Applications"}
icon = "Resources/AppIcon.icns"
background = f"{work}/back.jpg"
format = "UDZO"
window_rect = ((300, 300), (660, 568))
icon_size = 112
text_size = 13
icon_locations = {"Tarsomnia.app": (165, 165), "Applications": (495, 165)}
show_toolbar = show_status_bar = show_pathbar = show_sidebar = show_tab_view = False
