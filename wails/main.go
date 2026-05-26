package main

import (
	"context"
	"embed"

	wails "github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/menu/keys"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/mac"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	app := NewApp()
	fields := runtimeProfileFields(app.profile)
	fields["api_port"] = app.apiPort
	fields["api_base"] = app.apiBase
	app.logger.Info("shell", "process.start", fields)
	if app.shellSurface != "pet-companion" {
		if err := app.startCoreService(); err != nil {
			println("Failed to start SPA core:", err.Error())
			app.logger.Error("shell", "process.core_start_failed", err, map[string]interface{}{"api_port": app.apiPort})
		}
	}
	defer app.shutdown(context.Background())

	err := wails.Run(buildAppOptions(app))
	if err != nil {
		println("Error:", err.Error())
		app.logger.Error("shell", "wails.run_failed", err, nil)
	}
}

func buildAppOptions(app *App) *options.App {
	if app.shellSurface == "pet-companion" {
		return buildPetAppOptions(app)
	}

	return &options.App{
		Title:             "SPA",
		Width:             1160,
		Height:            780,
		MinWidth:          980,
		MinHeight:         640,
		BackgroundColour:  options.NewRGB(246, 245, 239),
		HideWindowOnClose: true,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		Mac: &mac.Options{
			TitleBar: mac.TitleBarDefault(),
			Preferences: &mac.Preferences{
				FullscreenEnabled: mac.Enabled,
			},
		},
		Menu:       buildAppMenu(app),
		OnStartup:  app.startup,
		OnShutdown: app.shutdown,
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: "super-personal-assistance-wails",
			OnSecondInstanceLaunch: func(options.SecondInstanceData) {
				app.logger.Info("shell", "second_instance", nil)
				app.FocusCapture()
			},
		},
		Bind: []interface{}{
			app,
		},
	}
}

func buildPetAppOptions(app *App) *options.App {
	return &options.App{
		Title:            "SPA Pet",
		Width:            petWindowWidth,
		Height:           petWindowHeight,
		MinWidth:         280,
		MinHeight:        110,
		MaxWidth:         420,
		MaxHeight:        180,
		DisableResize:    true,
		Frameless:        true,
		AlwaysOnTop:      true,
		BackgroundColour: options.NewRGBA(0, 0, 0, 0),
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		Mac: &mac.Options{
			WebviewIsTransparent: true,
			TitleBar:             mac.TitleBarHidden(),
		},
		OnStartup:  app.startup,
		OnShutdown: app.shutdown,
		Bind: []interface{}{
			app,
		},
	}
}

func buildAppMenu(app *App) *menu.Menu {
	appMenu := menu.NewMenu()
	spaMenu := appMenu.AddSubmenu("SPA")
	spaMenu.AddText("Quick Capture", keys.Combo("space", keys.CmdOrCtrlKey, keys.ShiftKey), func(*menu.CallbackData) {
		app.logger.Info("shell", "menu.quick_capture", nil)
		app.FocusCapture()
	})
	spaMenu.AddText("Open SPA", nil, func(*menu.CallbackData) {
		app.logger.Info("shell", "menu.open_spa", nil)
		app.ShowWindow()
	})
	spaMenu.AddSeparator()
	spaMenu.AddText("Quit SPA", keys.CmdOrCtrl("q"), func(*menu.CallbackData) {
		app.logger.Info("shell", "menu.quit_spa", nil)
		app.Quit()
	})

	appMenu.Append(menu.EditMenu())
	appMenu.Append(menu.WindowMenu())
	return appMenu
}
