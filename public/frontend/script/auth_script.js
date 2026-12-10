

// Path from the HTML pages (project root) to the api folder.
// Change to "http://localhost/leda/api" if the HTML is served from elsewhere.
const API_BASE = "http://10.196.0.128:8000/api";

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");

  if (loginForm) loginForm.addEventListener("submit", handleLogin);
  if (registerForm) registerForm.addEventListener("submit", handleRegister);
});

/* ----------------------------- helpers ----------------------------- */

async function apiPost(endpoint, data) {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: "POST",
    credentials: "include",              // keep the PHP session cookie
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(data),
  });

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* non‑JSON body (PHP warning / fatal) – leave payload null */
  }
  return { ok: res.ok, status: res.status, payload };
}

function apiMessage(payload, fallback) {
  if (!payload) return fallback;
  return (
    payload.message ||
    payload.error ||
    (payload.data && payload.data.message) ||
    fallback
  );
}

function showMessage(form, text, type = "error") {
  let box = form.querySelector(".form-message");
  if (!box) {
    box = document.createElement("p");
    box.className = "form-message";
    const btn = form.querySelector('button[type="submit"]');
    form.insertBefore(box, btn);
  }
  box.textContent = text;
  box.style.fontSize = "13px";
  box.style.margin = "8px 0";
  box.style.textAlign = "center";
  box.style.color = type === "success" ? "#1b7f3b" : "#c0392b";
}

function setBusy(form, busy) {
  const btn = form.querySelector('button[type="submit"]');
  if (!btn) return;
  btn.disabled = busy;
  if (busy) {
    btn.dataset.label = btn.textContent;
    btn.textContent = "PLEASE WAIT…";
  } else if (btn.dataset.label) {
    btn.textContent = btn.dataset.label;
  }
}

/* ------------------------------ LOGIN ----------------------------- */

async function handleLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    showMessage(form, "Please enter both email and password.");
    return;
  }

  setBusy(form, true);
  try {
    const { ok, payload } = await apiPost("login.php", { email, password });

    if (!ok) {
      showMessage(
        form,
        apiMessage(payload, "Invalid email or password.")
      );
      return;
    }

    // Save the user object returned by current_user() for use on index.html
    const user = (payload && (payload.user || (payload.data && payload.data.user))) || {
      email,
    };
    localStorage.setItem("loggedInUser", JSON.stringify(user));

    showMessage(form, "Login successful. Redirecting…", "success");
    window.location.href = "index.html";
  } catch (err) {
    showMessage(form, "Cannot reach the server. Please try again.");
    console.error(err);
  } finally {
    setBusy(form, false);
  }
}

/* ---------------------------- REGISTER ---------------------------- */

async function handleRegister(event) {
  event.preventDefault();
  const form = event.currentTarget;

  const fullName = document.getElementById("fullName").value.trim();
  const email = document.getElementById("regEmail").value.trim().toLowerCase();
  const password = document.getElementById("regPassword").value;
  const confirm = document.getElementById("confirmPassword").value;

  // The API needs name + surname separately.
  const parts = fullName.split(/\s+/).filter(Boolean);
  const name = parts.shift() || "";
  const surname = parts.join(" ");

  if (!name || !surname) {
    showMessage(form, "Please enter your full name (name and surname).");
    return;
  }
  if (!email) {
    showMessage(form, "Please enter your email address.");
    return;
  }
  if (password.length < 8) {
    showMessage(form, "Password must be at least 8 characters.");
    return;
  }
  if (password !== confirm) {
    showMessage(form, "Passwords do not match.");
    return;
  }

  // If you add <select id="role"> to register.html it will be used,
  // otherwise we default to "visitor".
  const roleEl = document.getElementById("role");
  const role = roleEl ? roleEl.value : "visitor";

  setBusy(form, true);
  try {
    const { ok, payload } = await apiPost("register.php", {
      name,
      surname,
      email,
      password,
      role,
    });

    if (!ok) {
      showMessage(
        form,
        apiMessage(payload, "Registration failed. Please try again.")
      );
      return;
    }

    // Success: the row exists in `users`, send them to the login page.
    showMessage(form, "Account created. Redirecting to login…", "success");
    form.reset();
    setTimeout(() => {
      window.location.href = "login.html";
    }, 1200);
  } catch (err) {
    showMessage(form, "Cannot reach the server. Please try again.");
    console.error(err);
  } finally {
    setBusy(form, false);
  }
}