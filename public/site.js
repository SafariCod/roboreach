/* RoboReach Foundation — public site behavior. Admin pages use script.js. */
(function () {
  // Mobile navigation
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("nav-menu");
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      menu.classList.toggle("open", !open);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("open")) {
        menu.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  // Footer year
  document.querySelectorAll("[data-year]").forEach(function (n) { n.textContent = new Date().getFullYear(); });

  // Forms -> Cloudflare Pages Functions (same endpoints as before)
  // On success the visitor is sent to a thank-you page.
  function wire(formId, endpoint, msgId, thanksUrl) {
    var form = document.getElementById(formId);
    if (!form) return;
    var msg = document.getElementById(msgId);
    var btn = form.querySelector("[type=submit]");
    function resetBtn() { if (btn && btn.dataset.label) { btn.disabled = false; btn.textContent = btn.dataset.label; } }
    // Coming back with the Back button can restore the page with the button still "Sending…"
    window.addEventListener("pageshow", function (e) { if (e.persisted) resetBtn(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var payload = {};
      new FormData(form).forEach(function (v, k) { payload[k] = String(v || "").trim(); });
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = "Sending…"; }
      msg.textContent = "";
      msg.className = "status-msg";
      fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        .then(function (r) {
          if (!r.ok) throw new Error("bad");
          form.reset();
          window.location.assign(thanksUrl);
        })
        .catch(function () {
          msg.textContent = "Sorry, that didn't go through. Please try again or email us directly.";
          msg.className = "status-msg err";
          resetBtn();
        });
    });
  }
  wire("contact-form", "/api/contact", "contact-msg", "contact-thanks.html");
  wire("camp-interest-form", "/api/camp-interest", "camp-msg", "camp-thanks.html");

  // Contact topic preselect: contact.html?topic=sponsor
  var topic = document.getElementById("subject");
  if (topic) {
    var q = new URLSearchParams(window.location.search).get("topic");
    var map = { sponsor: "Sponsorship", donate: "Donation", camp: "Camp & programs", space: "Space / in-kind support", volunteer: "Volunteering / mentoring" };
    if (q && map[q]) topic.value = map[q];
  }

  // Givebutter embed fallback
  var gb = document.getElementById("gb-root");
  if (gb) {
    window.setTimeout(function () {
      var loaded = window.customElements && window.customElements.get && window.customElements.get("givebutter-widget");
      if (window.__gbFailed || !loaded) {
        var fb = document.getElementById("gb-fallback");
        if (fb) fb.hidden = false;
      }
    }, 4000);
  }
  // Founding sponsor goal meter: edit data-raised in sponsors.html
  document.querySelectorAll("[data-goal]").forEach(function (g) {
    var goal = Number(g.dataset.goal) || 10000, raised = Number(g.dataset.raised) || 0;
    if (raised <= 0) return;
    var pct = Math.min(100, Math.round(raised / goal * 100));
    g.querySelector(".goal-fill").style.width = pct + "%";
    var bar = g.querySelector("[role=progressbar]"); if (bar) bar.setAttribute("aria-valuenow", String(raised));
    g.querySelector(".goal-text").textContent = "$" + raised.toLocaleString() + " committed (" + pct + "%). Join them.";
  });
  // Donor thank-you page: Givebutter appends gb_amount / gb_frequency to the URL
  var thanksLead = document.getElementById("thanks-lead");
  if (thanksLead) {
    var qs = new URLSearchParams(window.location.search);
    var amt = parseFloat(qs.get("gb_amount"));
    var freq = (qs.get("gb_frequency") || "").toLowerCase();
    if (isFinite(amt) && amt > 0 && amt < 10000000) {
      var money = amt.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: amt % 1 ? 2 : 0 });
      var recurring = freq && freq !== "once" && freq !== "one-time" && freq !== "onetime";
      var per = freq === "monthly" ? " every month" : freq === "quarterly" ? " every quarter" : freq === "yearly" || freq === "annually" ? " every year" : "";
      document.getElementById("thanks-title").textContent = "Thank you for your " + money + (recurring ? " recurring" : "") + " gift!";
      thanksLead.textContent = "Your " + money + per + " helps put real robots in the hands of students who'd otherwise never get the chance. We're grateful you're part of RoboReach from the very start.";
    }
    var shareBtn = document.getElementById("share-btn");
    var shareMsg = document.getElementById("share-msg");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        var data = { title: "RoboReach Foundation", text: "I just supported RoboReach Foundation, bringing VEX IQ robotics to students in Doral, FL. Join me!", url: "https://roboreachfoundation.org/" };
        if (navigator.share) { navigator.share(data).catch(function () {}); return; }
        if (navigator.clipboard) {
          navigator.clipboard.writeText(data.url).then(function () { shareMsg.textContent = "Link copied! Paste it anywhere to share."; });
        } else { shareMsg.textContent = "Share this link: " + data.url; }
      });
    }
  }
  // Sponsorship package preselect: contact.html?topic=sponsor&tier=team
  var msgBox = document.getElementById("message");
  if (msgBox && !msgBox.value) {
    var tiers = {
      community: "the Community sponsorship package ($250)",
      team: "the Team sponsorship package ($500)",
      robot: "the Robot sponsorship package ($1,000)",
      title: "the Founding Title sponsorship package ($2,500)",
      custom: "a custom sponsorship"
    };
    var tier = new URLSearchParams(window.location.search).get("tier");
    if (tier && tiers[tier]) msgBox.value = "Hi! I'm interested in " + tiers[tier] + " for my business. ";
  }

  // Email links: also copy the address, since many computers have no mail app set up
  var toast;
  function showToast(text) {
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toast.classList.remove("show"); }, 3500);
  }
  document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
    var email = a.getAttribute("href").slice(7).split("?")[0];
    a.addEventListener("click", function () {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(email).then(function () {
          showToast("Copied " + email + " to your clipboard");
        }, function () {});
      }
    });
  });
})();
