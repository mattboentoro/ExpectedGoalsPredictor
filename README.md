# ShotPulse

A responsive React and TypeScript soccer shot recorder for one live match. Requires Node.js 22.13 or newer and npm.

## Run on a laptop

From the repository root:

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>. For the production build, stop the development server, run `npm run build`, then `npm start`. Set `PORT` to use a different port.

## Deploy to Netlify

1. In Netlify, select **Add new project** > **Import an existing project**. Choose **GitHub** and authorize access to `mattboentoro/ExpectedGoalsPredictor`.
2. Select `main` as the production branch and leave the base directory blank (repository root). `netlify.toml` sets Node.js 24, the build command `npm run build` and the publish directory `dist`. Leave the functions directory at its default, `netlify/functions`. No secrets or extra environment variables are required.
3. Deploy the project. Open the site, start a match and save a shot. Confirm that the pending indicator changes to an xG value. Subsequent pushes to `main` trigger new deploys.

Netlify serves the built app and runs the prediction function separately. Uploading `dist` alone will not include the function. Netlify does not need `npm start` or a running laptop.

## Use a phone on the same Wi-Fi

After `npm ci`, run these commands on the laptop instead of starting the development server:

```sh
npm run build
node server.mjs --host
```

Open `http://<laptop-Wi-Fi-IP>:5173` in the phone browser. Find the Wi-Fi IPv4 address with `ipconfig` on Windows. Use `--host` only on a trusted network; it listens on all interfaces. The laptop must stay awake and the server must keep running.

The current match is stored in **one browser on one origin**, not synced between devices. Use the same browser and address to resume after a reload. Starting a new match after full-time clears the previous match.

## Record a match

1. Name the teams, set kit colors and use **Swap sides** to put each team by the goal it defends. Select **Start match**.
2. Tap or click the shot location to open **Log shot**. The dialog suggests the team attacking that end; change it for a long-range shot if needed. To move the spot without losing your selections, tap the coordinates and pick a new location. With a keyboard, focus the pitch, use the arrow keys (Shift for larger steps) and press Enter.
3. Choose a body part, play type and any applicable technique, chance and build-up options. Select **Goal** or **No goal**, then **Save shot**. A goal counts immediately. Predictions run in the background; missing predictions are flagged and can be retried. Removing a shot reverses its score and xG contribution.
4. **End half** switches sides, rotates both teams' existing shot markers 180 degrees and pauses recording. **Start second half** resumes play with a fresh half clock. New shots appear where you tap. **End match** locks the shot log. You can still review and filter shots, but cannot add, edit or delete them.

Above the pitch, team names and kits sit over the goals they defend. Only the pitch stays pinned as you scroll through the stats and shot log. The **Shots** and **xG** bars show the home team's share on the left and the away team's on the right, with the totals below. An empty bar means both totals are zero. The half clock follows elapsed time from kickoff and resynchronizes when the tab becomes visible again.

Shot times use **H1** for the first half and **H2** for the second. Open **Filter** in the shot log and choose a team to narrow the list without changing the pitch or match totals. Open the filter again and choose **All teams** to reset it. Hover over a row or focus it with Tab to highlight the corresponding marker in the current pitch orientation. Tap a row or press Enter to bring the pitch into view.

To correct a shot during either half or at half-time, select its pencil in the log. The dialog opens with the recorded details. Select the coordinates to reposition it on the current pitch. **Save changes** updates the same entry, preserves its original half and time, and requests a fresh prediction. The old xG contribution is removed while the new one is pending. **Cancel** leaves the shot unchanged.

## Predictor

The local Express server and the Netlify function both handle `POST /predict` on the app's own origin. They forward JSON (up to 4 KiB) to `https://g4n3ok8ir2.execute-api.us-west-2.amazonaws.com/predict` without forwarding browser cookies or authorization headers. This avoids a browser CORS preflight that the gateway does not support. The function allows the full 32-second upstream timeout, unlike a Netlify external proxy redirect, which times out after 26 seconds.

The pitch uses the field lines as its bounds, with `(0, 0)` at the top left and `(100, 100)` at the bottom right. Each shot keeps its original position and half. For leftward attacks only, the request uses `(100 - x, 100 - y)` so the target is always `(100, 50)`. The [model](https://github.com/mattboentoro/ExpectedGoalsPredictor-CDK/blob/main/lambda_src/model.py) handles implied flags and the penalty spot. Only the model's eight input fields are sent, never the score, team names or goal outcome. The scoreboard sums the unrounded `goalProbability` values per team and displays two decimals.

## Tests

Run `npx playwright install chromium` once, then `npm test`. To use an installed Chrome browser instead, set `PW_CHANNEL=chrome` in the environment. The browser and Netlify function tests use stubbed predictions and do not call AWS.
