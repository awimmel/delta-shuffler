const express = require("express");
const blessed = require("blessed");
const fs = require("fs");
const AuthScreen = require("./screens/authScreen.js");
const MainScreen = require("./screens/mainScreen.js");

const routes = require("./server/routes.js");
const getAppDataDir = require("./utilities/getAppDataDir.js");
const path = require("path");
const authHelper = require("./backend/authHelper.js");

process.stdout.write("\x1Bc");

const screen = blessed.screen({
	smartCSR: true,
	title: "Delta Shuffler",
	term: "xterm-256color"
});

const appDataDir = getAppDataDir();

if (!fs.existsSync(getAppDataDir())) {
	fs.mkdirSync(appDataDir, { recursive: true });
}

const dbFiles = [["algorithms"], ["playlists"], ["playlistSongs"], ["settings"], ["songs"]];
for (const dbFile of dbFiles) {
	const outputPath = path.join(appDataDir, `${dbFile}.json`);
	if (!fs.existsSync(outputPath)) {
		const sourcePath = path.join(__dirname, 'database', `${dbFile}.example.json`);
		fs.copyFileSync(sourcePath, outputPath);
	}
}

const settings = JSON.parse(fs.readFileSync(path.join(appDataDir, "settings.json")));

async function start() {
	if (settings.clientId && settings.clientSecret && settings.refreshToken) {
		try {
			await authHelper.getAccessToken();
		} catch (error) {
			if (error.code === "SPOTIFY_REAUTH_REQUIRED") {
				settings.refreshToken = "";
			}
		}
	}
	if (!settings.clientId || !settings.clientSecret || !settings.refreshToken) {
		const app = express();
		app.use(express.json());
		app.use("/", routes);
		app.use(express.static(path.join(__dirname, "/public")));
		const server = app.listen(3438);
		new AuthScreen(screen, server);
	} else {
		new MainScreen(screen);
	}
}

start().catch(() => {
	screen.destroy();
	console.error("Unable to start Delta Shuffler. Check that its settings files are accessible.");
	process.exitCode = 1;
});
