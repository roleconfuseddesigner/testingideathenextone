# Embers

A calm home screen for an LG OLED TV: a fire, lofi, four apps, nothing else. No ads, no tracking, no accounts, no root.

**Status: working prototype, tested in a desktop browser only. Not yet tried on a TV.**

## Try it on a computer

Open `app/index.html` in a browser. Arrow keys move, Enter is OK, Esc is Back.

- **Fire** fills the screen. OK there turns lofi on or off, so both can run together.
- **Lofi** plays a radio stream. If the stream fails, a built-in loop plays instead.
- After 45 seconds the words fade and only the fire is left. This also protects the OLED panel.

Your apps, the radio station and the fade time are in `app/config.js`.

## How it fits together

| Job | Handled by |
|---|---|
| Home screen, fire, lofi | This app |
| Home button opens this app | [Home Helper by TheoGal](https://github.com/TheoGal/lg-homehelper), which works with any app you pick |
| LG promotions, tracking | The TV's own settings, listed below |
| Ad and tracking domains | A DNS filter with the SAFE list from [lg-tv-blocklist](https://github.com/furkan-bayrak/lg-tv-blocklist) |

## Plan

1. **Clean the TV.** Settings only, so it is easy to undo.
2. **Prove Bluetooth.** Pair the speaker, turn it off and on, and see if the TV reconnects by itself.
3. **Install.** Developer Mode, then this app, then Home Helper.
4. **Live with it for a week.** Then change the list to match what gets used.
5. **One-press Bluetooth.** Lofi switches the speaker on start and back on stop. See below.

### 1. Clean the TV

Menu names vary by model and year.

- Turn off Live Plus. This is LG's content recognition: it identifies what is on screen.
- Turn on Limit Ad Tracking.
- Turn off Home Promotion, Content Recommendation and screensaver ads.
- In User Agreements, decline Viewing Information, Voice Information and Interest-Based Advertising.
- Point the TV's DNS at a filter. Start with the SAFE list. STRICT can break the app store, streaming and AirPlay.

This does not remove ads inside apps such as YouTube.

### 3. Install

Needs [Node.js](https://nodejs.org), an LG developer account and LG's Developer Mode app on the TV.

```sh
npm install -g @webos-tools/cli
ares-setup-device                 # add the TV, name it "tv"
ares-novacom --device tv --getkey # asks for the passphrase shown on the TV
ares-package app
ares-install --device tv com.embers.home_0.1.0_all.ipk
ares-launch --device tv com.embers.home
```

Then install Home Helper from its own page and choose Embers as the target. Pressing Home three times quickly gives the button back to LG.

Developer Mode sessions expire. When one ends, the TV removes the apps installed through it, so renew it in time.

### 5. One-press Bluetooth

In the browser, the Speaker row is a preview. On the TV it opens LG's settings, because a web page cannot switch the output itself.

The TV does have a command for it: `audio/changeSoundOutput` with the value `bt_soundbar`. It needs a small helper service, paired once with the TV. Some owners report that the output changes but the speaker does not reconnect, which is why step 2 comes first.

## Known limits

- Lofi stops when another app opens. LG pauses apps in the background.
- The default station address in `config.js` has not been tested.
- The request that holds back LG's screensaver is an undocumented one that other launchers use. It needs checking on the TV.

## Credits

Font: Atkinson Hyperlegible Next, SIL Open Font License (`app/fonts/OFL.txt`).
