document.getElementById("roleSelect").addEventListener("change", e => {
  const professorFields = document.getElementById("professorFields");
  professorFields.style.display = e.target.value === "professor" ? "block" : "none";
});

document.getElementById("registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;

   const body = {
    code: (form.code.value || "").trim(),
    password: (form.password.value || "").trim(),
    role: form.role.value
  };

  if (body.role === "professor") {
    body.name = (form.name.value || "").trim();
    body.subject = (form.materia.value || "").trim();
    body.token = (form.professorToken.value || "").trim();
  }

  // --- LOG para depurar lo que se va a enviar ---
  console.log("Payload de registro:", body);
try {
        const res = await fetch("/api/register", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body)
        });

        const data = await res.json();
        console.log("Respuesta del servidor:", data);

        if (data.ok) {
            document.getElementById('success').textContent = "Registro exitoso ✅. Ahora puedes iniciar sesión.";
            document.getElementById('error').textContent = "";
            form.reset();

            // Redirigir al login después de 2 segundos
            setTimeout(() => {
                window.location.href = "/index.html";
            }, 1000);

        } else {
            document.getElementById('error').textContent = data.error || "Error al registrar";
            document.getElementById('success').textContent = "";
        }
    }catch (err) {
    console.error("Fetch error:", err);
    document.getElementById("error").textContent = "Error de red o del servidor";
  }
});


