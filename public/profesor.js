async function loadProfessor() {
  const res = await fetch("/api/profesor/me");
  const data = await res.json();

  if (data.error) {
    document.getElementById("profName").textContent = data.error;
    return;
  }

  document.getElementById("profName").textContent = data.name;
  document.getElementById("profSubject").textContent = "Asignatura: " + data.subject;

  // aquí sí cargas el radar chart con sus valores
} loadProfessor()


