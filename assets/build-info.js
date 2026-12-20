// Injected by tools/run-gh-deploy.sh into every deployed index.html: shows a floating banner with the
// branch, build number and deploy date, and reloads the page when a newer build is online.
(function () {
  'use strict';

  const BANNER_ID = 'deploy-build-info';
  const VERSION_PARAMETER = 'v';

  function createBuildInfo(branch, buildNumber, deployedAt) {
    const isValidBranch = typeof branch === 'string' && branch.length > 0;
    if (!isValidBranch) throw new Error('missing branch');
    const isValidBuildNumber = Number.isInteger(buildNumber) && buildNumber >= 1;
    if (!isValidBuildNumber) throw new Error('invalid build number: ' + buildNumber);
    const isValidDate = !Number.isNaN(deployedAt.getTime());
    if (!isValidDate) throw new Error('invalid deploy date');
    return Object.freeze({ branch: branch, buildNumber: buildNumber, deployedAt: deployedAt });
  }

  function readLoadedBuild(scriptElement) {
    const buildNumber = Number(scriptElement.dataset.buildNumber);
    const deployedAt = new Date(scriptElement.dataset.deployedAt);
    return createBuildInfo(scriptElement.dataset.branch, buildNumber, deployedAt);
  }

  function readBuildNumberFromHtml(html) {
    const match = /data-build-number="(\d+)"/.exec(html);
    if (!match) return null;
    return Number(match[1]);
  }

  // The site root is fetched, not the current path: an application route would be a 404 on GitHub Pages.
  async function fetchLatestBuildNumber(sitePath) {
    const response = await fetch(sitePath + '?t=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) return null;
    return readBuildNumberFromHtml(await response.text());
  }

  function formatBanner(buildInfo, message) {
    const deployedAt = buildInfo.deployedAt.toLocaleString();
    const text = buildInfo.branch + ' \u00b7 #' + buildInfo.buildNumber + ' \u00b7 ' + deployedAt;
    if (!message) return text;
    return text + ' \u00b7 ' + message;
  }

  function createBannerElement() {
    const banner = document.createElement('div');
    banner.id = BANNER_ID;
    banner.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483647;' +
      'padding:4px 8px;border-radius:4px;background:rgba(0,0,0,.7);color:#fff;' +
      'font:12px/1.4 system-ui,sans-serif;pointer-events:none;';
    document.body.appendChild(banner);
    return banner;
  }

  function showBanner(buildInfo, message) {
    const banner = document.getElementById(BANNER_ID) || createBannerElement();
    banner.textContent = formatBanner(buildInfo, message);
  }

  function reloadWithVersion(buildNumber) {
    const url = new URL(location.href);
    url.searchParams.set(VERSION_PARAMETER, String(buildNumber));
    location.replace(url.toString());
  }

  // When the URL already asks for the latest build but the CDN still serves the old page,
  // reloading again would loop: the banner tells the user instead.
  async function checkForNewerBuild(loadedBuild, sitePath) {
    const latestBuildNumber = await fetchLatestBuildNumber(sitePath);
    const isUpToDate = latestBuildNumber === null || latestBuildNumber <= loadedBuild.buildNumber;
    if (isUpToDate) return;
    const requestedVersion = new URLSearchParams(location.search).get(VERSION_PARAMETER);
    const wasAlreadyReloaded = requestedVersion === String(latestBuildNumber);
    if (wasAlreadyReloaded) {
      showBanner(loadedBuild, 'build #' + latestBuildNumber + ' propagating');
      return;
    }
    reloadWithVersion(latestBuildNumber);
  }

  function start(scriptElement) {
    const loadedBuild = readLoadedBuild(scriptElement);
    showBanner(loadedBuild);
    checkForNewerBuild(loadedBuild, scriptElement.dataset.sitePath).catch(function () {});
  }

  // With defer, document.currentScript is still set while the script runs; DOMContentLoaded follows.
  const scriptElement = document.currentScript;
  document.addEventListener('DOMContentLoaded', function () { start(scriptElement); });
})();
