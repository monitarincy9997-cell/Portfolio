// The portfolio itself. Content is fetched from the protected API, so it only exists
// in the browser after a successful login. Built with textContent (no innerHTML) for safety.
(function () {
  const $ = (id) => document.getElementById(id);

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else el.setAttribute(k, v);
    });
    kids.flat().forEach((k) => k && el.append(k));
    return el;
  }
  const head = (kicker, title, text) =>
    h("div", { class: "head reveal" }, h("div", { class: "kicker", text: kicker }), h("h2", { text: title }), text ? h("p", { text }) : null);
  const section = (id, ...kids) => h("section", { class: "block", id }, h("div", { class: "container" }, kids));

  function render(d) {
    const main = $("main");
    main.replaceChildren();

    // Home
    main.append(
      h("div", { class: "container hero", id: "home" },
        h("div", { class: "reveal" },
          h("div", { class: "kicker", text: "A little introduction" }),
          h("h1", {}, "Thoughtful ideas.", h("br"), h("em", { text: "Meaningful builds." })),
          h("p", { text: d.about[0] }),
          h("div", { class: "actions" },
            h("a", { class: "btn btn-primary", href: "#projects", text: "Explore my work ↗" }),
            h("a", { class: "btn btn-outline", href: "#contact", text: "Let's connect" }))),
        h("div", { class: "orb-wrap reveal" },
          h("div", { class: "orb" }, h("span", { text: "MR" })),
          h("div", { class: "tag" }, h("strong", { text: "Curious by nature." }), "Learning as I build."))
      )
    );

    // About
    main.append(section("about",
      head("A little about me", "Getting to know me", "A student, a curious learner, and someone who enjoys bringing ideas to life."),
      h("div", { class: "about-grid" },
        h("div", { class: "panel reveal" },
          d.about.map((t, i) => h("p", { text: t, class: i ? "mt" : "" })),
          h("div", { class: "chips" }, d.interests.map((i) => h("span", { class: "chip", text: i.title })))),
        h("div", { class: "panel facts reveal" },
          d.facts.map((f) => h("div", { class: "fact" }, h("small", { text: f.label }), h("strong", { text: f.value })))))));

    // Skills
    main.append(section("skills",
      head("Tools in my toolkit", "Technical skills", "Technologies and concepts I'm learning and using along the way."),
      h("div", { class: "grid3" }, d.skills.map((s, i) =>
        h("article", { class: "card reveal tint-" + (i % 3) }, h("h3", { text: s.name }), h("p", { text: s.text }))))));

    // Interests
    main.append(section("interests",
      head("What draws me in", "Interests", "The areas I enjoy exploring beyond the classroom."),
      h("div", { class: "grid3" }, d.interests.map((s, i) =>
        h("article", { class: "card reveal tint-" + ((i + 1) % 4) }, h("h3", { text: s.title }), h("p", { text: s.text }))))));

    // Projects (click a card to reveal its focus areas)
    main.append(section("projects",
      head("Things I've explored", "Selected projects", "Select a project to see what it focuses on."),
      h("div", { class: "grid3" }, d.projects.map((p, i) => {
        const card = h("button", { type: "button", class: "card project reveal tint-" + (i % 3), "aria-expanded": "false" },
          h("small", { text: "PROJECT " + p.number }),
          h("h3", { text: p.title }),
          h("p", { text: p.text }),
          h("div", { class: "more" }, h("ul", {}, p.focus.map((f) => h("li", { text: f })))),
          h("div", { class: "foot" }, h("span", { text: p.tags }), h("span", { text: "Details +" })));
        card.addEventListener("click", () => {
          const open = card.getAttribute("aria-expanded") !== "true";
          card.setAttribute("aria-expanded", String(open));
          card.querySelector(".foot span:last-child").textContent = open ? "Close −" : "Details +";
        });
        return card;
      }))));

    // Strengths
    main.append(section("strengths",
      head("How I work", "Strengths & talents", "The qualities I bring to every team and project."),
      h("div", { class: "grid3" }, d.strengths.map((s, i) =>
        h("article", { class: "card reveal tint-" + ((i + 2) % 4) }, h("h3", { text: s.title }), h("p", { text: s.text }))))));

    // Contact
    main.append(section("contact",
      h("div", { class: "contact reveal" },
        h("div", {},
          h("div", { class: "kicker", text: "Stay in touch" }),
          h("h2", {}, "Have an idea?", h("br"), "Let's connect."),
          h("p", { text: "I'm open to connecting with fellow learners, collaborating on interesting projects, and exploring opportunities to grow." }),
          h("div", { class: "socials" },
            h("a", { href: "mailto:" + d.contact.email, text: "Email ↗" }),
            h("a", { href: d.contact.linkedin, target: "_blank", rel: "noopener noreferrer", text: "LinkedIn ↗" }),
            h("a", { href: d.contact.github, target: "_blank", rel: "noopener noreferrer", text: "GitHub ↗" }))),
        h("a", { class: "btn btn-primary", href: "mailto:" + d.contact.email, text: "Say hello ↗" }))));

    ui.initReveal();
  }

  async function start() {
    const [profile, portfolio] = await Promise.all([window.api("/api/profile"), window.api("/api/portfolio")]);
    if (profile.status === 401 || portfolio.status === 401) { location.replace("login.html?expired=1"); return; }
    if (!portfolio.ok) {
      $("main").replaceChildren(h("div", { class: "loading", text: (portfolio.data.error && portfolio.data.error.message) || "Couldn't load the portfolio. Please refresh." }));
      return;
    }
    if (profile.ok) $("who").textContent = profile.data.profile.fullName;
    render(portfolio.data);
  }

  $("logout").addEventListener("click", async () => {
    await window.api("/api/auth/logout", "POST");
    location.replace("index.html");
  });

  const menuBtn = $("menuBtn"), links = $("links");
  menuBtn.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    menuBtn.textContent = open ? "×" : "☰";
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => { links.classList.remove("open"); menuBtn.textContent = "☰"; }));
  $("year").textContent = new Date().getFullYear();

  start(); // script is loaded with "defer", so the page is ready
})();
