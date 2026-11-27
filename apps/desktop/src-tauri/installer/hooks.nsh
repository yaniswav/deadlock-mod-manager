; Custom-build wording for the welcome and finish pages. The template includes this file
; before it inserts the MUI pages, so MUI_PAGE_WELCOME and MUI_PAGE_FINISH read these defines.
; Passive and silent installs skip both pages (SkipIfPassive), so nothing here can block an
; auto-update. The installer is English only (no `languages` in tauri.conf.json).
!define MUI_WELCOMEPAGE_TITLE "Deadlock Mod Manager (custom build)"
!define MUI_WELCOMEPAGE_TEXT "This is a custom, unofficial build of Deadlock Mod Manager that adds Squads: share and receive hero skins with your friends.$\r$\n$\r$\nIt installs over an existing Deadlock Mod Manager and keeps your mods and settings. Close the app first. Updates come from this fork's own releases.$\r$\n$\r$\nClick Next to continue."
!define MUI_FINISHPAGE_TITLE "Custom build installed"
!define MUI_FINISHPAGE_TEXT "Your mods and settings were kept. Updates for this custom build come from its own GitHub releases, not from the official ones.$\r$\n$\r$\nClick Finish to close Setup."
