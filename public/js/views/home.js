import { chargeEta, rangeOf, readiness } from "../derive.js";
import {
  DASH,
  fmtCurrency,
  fmtDistance,
  fmtDuration,
  fmtEnergy,
  fmtNumber,
  fmtTemp,
  fmtTimeOfDay,
  hourLabel,
} from "../format.js";
import { bindText } from "../ui.js";
import {
  bindChargeLimit,
  bindVehicleImages,
  chargeLimitPanel,
  quickTiles,
  renderActivity,
  renderBars,
  updateChargeLimit,
  updateToggles,
  updateVehicleImages,
} from "./shared.js";

export const home = {
  id: "home",
  title: "Overview",
  mount(root, ctx) {
    root.innerHTML = `
<section class="overview-grid">
  <section class="panel vehicle-hero" aria-label="Your vehicle">
    <div class="vehicle-hero-copy">
      <p class="eyebrow">YOUR EVERYDAY, ELECTRIFIED</p>
      <h2 data-bind="name">Model Y</h2>
      <p class="vehicle-model" data-bind="model"></p>
      <span class="location-chip"><span data-icon="pin"></span><span data-bind="location">${DASH}</span></span>
      <div class="hero-readiness"><span class="readiness-dot" data-ready-dot></span><span data-bind="readyLabel">${DASH}</span></div>
      <p class="hero-detail" data-bind="readySub"></p>
      <a class="hero-garage-link" href="#/garage">Meet your vehicle <span data-icon="arrow"></span></a>
    </div>
    <div class="vehicle-scene"><div class="parking-lines" aria-hidden="true"></div><img class="vehicle-image" data-vehicle-image alt="Your vehicle" width="400" height="600"></div>
    <div class="vehicle-hero-footer"><span><span data-icon="lock"></span><span data-bind="lockLabel">${DASH}</span></span><span><span data-icon="sentry"></span><span data-bind="sentryLabel">${DASH}</span></span><span><span data-icon="fan"></span><span data-bind="cabin">${DASH}</span></span></div>
  </section>
  <section class="panel controls-panel">
    <div class="panel-heading"><div><p class="eyebrow">A TAP AWAY</p><h2>Quick controls</h2></div><span class="heading-icon" data-icon="grid"></span></div>
    <div class="control-grid">${quickTiles()}</div>
    <p class="controls-note"><span data-icon="sentry"></span>Unlocking and opening the frunk ask for confirmation.</p>
  </section>
</section>
<section class="insights-grid">
  <section class="panel home-charge-panel">
    <div class="panel-heading"><div><p class="eyebrow">PLUGGED INTO YOUR DAY</p><h2>Charging session</h2></div><span class="heading-icon" data-icon="plug"></span></div>
    <div class="session-summary"><span class="session-status" data-bind="chargeStatus">${DASH}</span><b data-bind="chargeEta">${DASH}</b></div>
    ${chargeLimitPanel("Battery care")}
    <div class="charge-presets" aria-label="Charge limit presets"><button type="button" data-limit-preset="80">Daily · 80%</button><button type="button" data-limit-preset="100">Trip · 100%</button></div>
    <div class="session-actions"><button class="command-button" type="button" data-toggle="charging"><span data-icon="bolt"></span><span data-toggle-label>Start charging</span></button><a class="icon-button" href="#/charging" aria-label="Charging settings"><span data-icon="arrow"></span></a></div>
  </section>
  <section class="panel energy-panel">
    <div class="panel-heading"><div><p class="eyebrow">THE LAST 24 HOURS</p><h2>Energy, at a glance</h2></div><a class="icon-button" href="#/energy" aria-label="View energy details"><span data-icon="arrow"></span></a></div>
    <div class="energy-overview"><strong data-bind="energyUsed">${DASH}</strong><span data-bind="energyCost"></span></div>
    <div class="bar-chart" data-energy-chart aria-label="Hourly energy use over the last 24 hours" role="img"></div>
    <div class="chart-axis" data-energy-axis></div>
    <p class="chart-note" data-bind="energyNote"></p>
  </section>
  <section class="panel departure-card">
    <span class="departure-icon" data-icon="sun"></span><p class="eyebrow">ONE LESS THING TO THINK ABOUT</p><h2 data-bind="departureTitle">A better start.</h2><p data-bind="departureDescription">Schedule a departure for a charged battery and a comfortable cabin.</p><a href="#/charging" class="departure-link"><span data-bind="departureButton">Plan your departure</span><span data-icon="arrow"></span></a>
  </section>
</section>
<section class="panel activity-panel"><div class="panel-heading"><div><p class="eyebrow">THE LATEST FROM YOUR VEHICLE</p><h2>Recent activity</h2></div><span class="activity-caption">Updates as things happen</span></div><div class="activity-list" data-activity></div></section>`;
    bindChargeLimit(root, ctx.actions);
    bindVehicleImages(root);
    root.addEventListener("click", (event) => {
      const preset = event.target.closest("[data-limit-preset]");
      if (preset && !preset.disabled)
        ctx.actions.setChargeLimit(Number(preset.dataset.limitPreset));
    });
    ctx.actions.loadHistory();
  },
  update(root, ctx) {
    const { v, state, config, now, caps } = ctx;
    const ready = readiness(v);
    const eta = chargeEta(v, config?.vehicle?.batteryCapacityKwh, now);
    const h = state.history;
    const usage = h?.usage24h || [];
    bindText(root, {
      name: config?.vehicle?.name || "Model Y",
      model: config?.vehicle?.model || "",
      location: v?.location || "Location unavailable",
      readyLabel: ready.unknown
        ? "Waiting for vehicle"
        : ready.ok
          ? "Ready for your next drive"
          : "A little attention needed",
      readySub: ready.ok
        ? rangeOf(v) != null
          ? `${fmtDistance(rangeOf(v), v?.distanceUnit)} of possibility ahead.`
          : "Vehicle reports no issues."
        : ready.detail,
      lockLabel:
        v?.locked == null
          ? "Lock unknown"
          : v.locked
            ? "Vehicle locked"
            : "Vehicle unlocked",
      sentryLabel:
        v?.sentry == null
          ? "Sentry unknown"
          : v.sentry
            ? "Sentry active"
            : "Sentry off",
      cabin:
        v?.cabinTemp == null
          ? "Cabin unavailable"
          : `Cabin ${fmtTemp(v.cabinTemp, v.tempUnit)}`,
      chargeStatus: v?.charging
        ? "Charging in progress"
        : v?.chargerConnected
          ? "Cable connected"
          : v?.chargerConnected === false
            ? "Not plugged in"
            : "Status unavailable",
      chargeEta: eta
        ? `${fmtDuration(eta.minutes)} left`
        : v?.charging
          ? ""
          : v?.battery != null &&
              v?.chargeLimit != null &&
              v.battery >= v.chargeLimit
            ? "Limit reached"
            : "",
      energyUsed: h?.available.battery
        ? fmtEnergy(h.totals.usedKwh24h)
        : state.historyError
          ? "Unavailable"
          : DASH,
      energyCost: h?.available.battery
        ? `${fmtCurrency(h.totals.usedCost24h, h.currency)} estimated`
        : "",
      energyNote: state.historyError
        ? "History unavailable. Open Energy to retry."
        : h && !h.available.battery
          ? "Waiting for battery history from Home Assistant."
          : "Estimated from battery-level changes.",
      departureTitle: v?.departureEnabled
        ? `Ready by ${fmtTimeOfDay(v.departureTime)}`
        : "A better start.",
      departureDescription: v?.departureEnabled
        ? "Your departure is scheduled. Review charging and cabin settings before you go."
        : "Schedule a departure for a charged battery and a comfortable cabin.",
      departureButton: v?.departureEnabled
        ? "Manage departure"
        : "Plan your departure",
    });
    root
      .querySelector("[data-ready-dot]")
      .classList.toggle("is-warn", !ready.ok);
    root.querySelectorAll("[data-limit-preset]").forEach((button) => {
      const value = Number(button.dataset.limitPreset);
      button.disabled =
        !caps.chargeLimit ||
        v?.chargeLimit == null ||
        Boolean(state.pending.chargeLimit?.inFlight) ||
        value < (v?.chargeLimitMin ?? 50) ||
        value > (v?.chargeLimitMax ?? 100);
      button.setAttribute("aria-pressed", String(v?.chargeLimit === value));
    });
    renderBars(
      root.querySelector("[data-energy-chart]"),
      usage.map((hour) => hour.kWh),
      {
        titles: usage.map(
          (hour) => `${hourLabel(hour.hour)}: ${fmtNumber(hour.kWh, 1)} kWh`,
        ),
      },
    );
    const axis = root.querySelector("[data-energy-axis]");
    const labels = usage.length
      ? [usage[0], usage[8], usage[16], usage.at(-1)]
          .filter(Boolean)
          .map((h) => hourLabel(h.hour))
      : [];
    if (axis.dataset.labels !== labels.join()) {
      axis.replaceChildren(
        ...labels.map((label) =>
          Object.assign(document.createElement("span"), { textContent: label }),
        ),
      );
      axis.dataset.labels = labels.join();
    }
    updateToggles(root, ctx);
    updateChargeLimit(root, ctx);
    updateVehicleImages(root, state.image);
    renderActivity(root.querySelector("[data-activity]"), state.activity, {
      limit: 4,
      now,
    });
  },
};
