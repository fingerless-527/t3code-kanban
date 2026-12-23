"use strict";

// App Shortcuts are only discovered in the app target itself, so the source is copied there
// instead of living in an Expo module.

const fs = require("node:fs");
const path = require("node:path");
const { IOSConfig, withDangerousMod, withXcodeProject } = require("expo/config-plugins");

const FILE = "KanbanAppIntents.swift";

function withSource(config) {
  return withDangerousMod(config, [
    "ios",
    (cfg) => {
      const { projectRoot, platformProjectRoot, projectName } = cfg.modRequest;
      fs.copyFileSync(
        path.join(projectRoot, "kanban", FILE),
        path.join(platformProjectRoot, projectName, FILE),
      );
      return cfg;
    },
  ]);
}

function withTargetMembership(config) {
  return withXcodeProject(config, (cfg) => {
    const { projectName } = cfg.modRequest;
    const filepath = `${projectName}/${FILE}`;
    if (!cfg.modResults.hasFile(filepath)) {
      cfg.modResults = IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath,
        groupName: projectName,
        project: cfg.modResults,
      });
    }
    return cfg;
  });
}

module.exports = function withKanbanAppIntents(config) {
  return withTargetMembership(withSource(config));
};
