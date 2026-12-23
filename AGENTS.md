# Working on CVN-78

- Start from the latest shared revision. Identify the source assets, the base commit and the round ID before editing. Use a feature branch for parallel work and reconcile changes before merging.
- Keep code and technical documentation in English. Keep source asset credits with every derivative.
- Ship work belongs in Models, Source and Web. Aircraft owns the airframes, rigs and placement. Ocean owns the water, weather and base renderer. Simulation owns the independent flight model and sound. The integrated viewer lives in apps/experience with a build entry point in Ocean.
- Consult config/versions.json before changing a dependency. The standalone simulation retains its older model pair. Review rig bindings, placement and animation ownership before promoting a new asset.
- Use metres. Blender uses X forward, Y port, Z up. The web scene uses X forward, Y up, Z starboard. Keep the moving ship transform separate from the model origin offset.
- Test affected standalone viewers and the integrated build. See apps/experience/README.md. Include known limitations and whether tests used a real GPU.
- Read Timelapse/README.md. Save one checkpoint for each completed visual round. Resolve parallel work before assigning the parent. Keep legacy snapshots intact.
