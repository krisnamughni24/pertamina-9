# BEYOND THE QUEUE — SPBU crisis simulator

Interactive simulator for ALP Kelompok 9 (P3MD × Pertamina): a fuel-queue crisis at a representative Pertamina station of the **Bali pilot area**, replayed from the October 2026 Bali data and compared with and without the proposed early-warning protocol (seven indicators, SBM verification, action cards, Pemda coordination).

The station is a composite, not a copy of a real one: fictional number `SPBU 00.000.00`, no logo. Balinese architecture follows Perda Provinsi Bali No. 5/2005; pump prices on the pylon are the Bali–NTB–NTT list for October 2026 (Pertalite Rp10.000, Pertamax Rp15.950, Biosolar Rp6.800).

## Run it

The app uses ES modules, so serve the folder over HTTP rather than opening `index.html` from disk:

```bash
python3 -m http.server 8000
# then open http://localhost:8000/
```

Three.js r160 is loaded from a CDN (3D view). `standalone.html` is a single-file offline build of the same app; without network access it runs in the 2D view.

## What is in the app

- **Four modes** (top bar): Replay Bali · Tanpa protokol · Dengan protokol · Bandingkan.
- **Four side-panel tabs in every mode**: Atur (scenario, presets, five key variables, the rest folded; click a variable's name for its explanation; Apply/Reset) · Kerangka (protocol flow, stage ladder, action cards, Pemda, manual SBM/card/Pemda controls) · Indikator (seven indicators, groups A/B/C) · Metrik (live numbers plus five folded sections: Bali data and retrospective test, results with KPI and opportunity loss, assessor what-if questions, advanced analysis, log and BCP).
- **Few controls on screen**: top bar = modes, Demo, Menu; one view selector on the stage; bottom bar = play, speed, the action button (only when a decision waits) and the ⚡ Intervensi menu (disturbances and field responses). Everything else lives in ☰ Menu.
- 3D (toon-shaded, screen-space outlines) and 2D plan views; blocking areas for every asset and vehicle class.
- A 5-minute guided demo, presenter mode, light and dark themes.
- In-app documents (☰ Menu): operator manual, audit/change log, and test report.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, styles (light/dark), import map |
| `app.js` | UI, modes, side panel, scenes, wiring |
| `engine.js` | Discrete-event simulation, Bali data, protocol logic |
| `layout.js` | Site geometry, queue paths, blocking areas, cameras |
| `visstate.js` | Vehicle motion tracker with collision avoidance |
| `view3d.js` | Three.js scene (station, Balinese assets, street, temples) |
| `view2d.js` | Canvas plan view |
| `charts.js` | Time-series charts |
| `docs.js`, `tests.js` | Operator manual, audit log, test report (Indonesian) |
| `standalone.html` | Single-file bundle of all of the above |
